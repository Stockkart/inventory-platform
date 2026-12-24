import { useId, useState } from 'react';
import type { ExtraGroup, MenuItem, MenuRate } from '@inventory-platform/product/types';
import type { MenuChoice } from '@inventory-platform/product/types';
import {
  Button,
  Checkbox,
  Inline,
  Modal,
  RadioGroup,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { FoodTypeMark } from './FoodTypeMark';

/** The groups a dish carries, in the dish's own order; an id with no group is skipped. */
export function dishExtraGroups(item: MenuItem, groups: ExtraGroup[]): ExtraGroup[] {
  const byId = new Map(groups.map((group) => [group.id, group] as const));
  return (item.extraGroupIds ?? []).flatMap((id) => byId.get(id) ?? []);
}

function isAvailable(option: ExtraGroup['options'][number]): boolean {
  return option.available !== false;
}

/** At least one pick for a required group, `min` otherwise. */
function needed(group: ExtraGroup): number {
  return group.required ? Math.max(1, group.min) : group.min;
}

/**
 * True when a required group has fewer available options than it needs, so no valid order of the
 * dish exists. Mirrors the API's `ExtraGroups.isSoldOut`, which already hides such a dish from
 * the Sell catalogue; this keeps a catalogue read just before the switch-off from offering it.
 */
export function extrasSoldOut(item: MenuItem, groups: ExtraGroup[]): boolean {
  return dishExtraGroups(item, groups).some(
    (group) => group.required && group.options.filter(isAvailable).length < needed(group),
  );
}

function ruleText(group: ExtraGroup): string {
  if (!group.required) return `Up to ${group.max}`;
  const min = needed(group);
  return min >= group.max ? `Required · pick ${min}` : `Required · pick ${min} to ${group.max}`;
}

function money(n: number): string {
  return `₹${n.toFixed(2)}`;
}

function OptionLabel({ option }: { option: ExtraGroup['options'][number] }) {
  const price = Number(option.price) || 0;
  return (
    <>
      <FoodTypeMark foodType={option.foodType} /> {option.name}
      {price > 0 ? ` +${money(price)}` : ''}
      {isAvailable(option) ? '' : ' · Sold out'}
    </>
  );
}

interface ExtrasDialogProps {
  dish: MenuItem;
  /** The dish's groups, in its own order (see {@link dishExtraGroups}). */
  groups: ExtraGroup[];
  /** The portion chosen before this dialog, shown in the title. */
  portion: MenuRate | null;
  onConfirm: (picks: MenuChoice[]) => void;
  onCancel: () => void;
}

/**
 * The cashier picks a dish's extras: radios for a required pick-one group, checkboxes up to
 * `max` otherwise. Add stays off until every required group is chosen. It shows each option's menu
 * price and no total: the cart line the API returns is the total.
 */
export function ExtrasDialog({ dish, groups, portion, onConfirm, onCancel }: ExtrasDialogProps) {
  const baseId = useId();
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const chosen = (group: ExtraGroup) => picked[group.id ?? ''] ?? [];
  const complete = groups.every((group) => chosen(group).length >= needed(group));

  const set = (group: ExtraGroup, optionIds: string[]) =>
    setPicked((prev) => ({ ...prev, [group.id ?? '']: optionIds }));

  const confirm = () =>
    onConfirm(
      groups.flatMap((group) =>
        group.options
          .filter((option) => option.id && chosen(group).includes(option.id))
          .map((option) => ({ groupId: group.id ?? '', optionId: option.id ?? '' })),
      ),
    );

  return (
    <Modal open onClose={onCancel} size="sm">
      <Modal.Header title={`${dish.name}${portion ? ` (${portion.name})` : ''}`} />
      <Modal.Body>
        <Stack gap="lg">
          {groups.map((group) => {
            const headingId = `${baseId}-${group.id}`;
            const ids = chosen(group);
            const full = group.max > 0 && ids.length >= group.max;
            return (
              <Stack key={group.id} gap="xs">
                <Inline justify="between" align="center" gap="sm">
                  <Text as="h3" id={headingId} weight="semibold">
                    {group.name}
                  </Text>
                  <Text variant="caption">{ruleText(group)}</Text>
                </Inline>
                {/* Radios only where a pick is required: an optional pick must be undoable. */}
                {group.required && group.max === 1 ? (
                  <RadioGroup
                    name={headingId}
                    aria-labelledby={headingId}
                    value={ids[0] ?? ''}
                    onChange={(optionId) => set(group, [optionId])}
                    options={group.options.map((option) => ({
                      value: option.id ?? '',
                      label: <OptionLabel option={option} />,
                      disabled: !isAvailable(option),
                    }))}
                  />
                ) : (
                  <Stack gap="xs" role="group" aria-labelledby={headingId}>
                    {group.options.map((option) => {
                      const optionId = option.id ?? '';
                      const on = ids.includes(optionId);
                      return (
                        <Checkbox
                          key={optionId}
                          id={`${headingId}-${optionId}`}
                          label={<OptionLabel option={option} />}
                          checked={on}
                          disabled={!isAvailable(option) || (!on && full)}
                          onChange={() =>
                            set(
                              group,
                              on ? ids.filter((id) => id !== optionId) : [...ids, optionId],
                            )
                          }
                        />
                      );
                    })}
                  </Stack>
                )}
              </Stack>
            );
          })}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" disabled={!complete} onClick={confirm}>
          Add to order
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

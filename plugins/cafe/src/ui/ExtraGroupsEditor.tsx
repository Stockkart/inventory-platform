import {
  Box,
  Button,
  IconButton,
  Input,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import { FOOD_TYPES } from '../lib/foodTypes';
import type { ExtraGroup, ExtraOption, FoodType } from '../types/menu';

/** A new group: optional, up to one pick. The server gives it an id from its name on save. */
function emptyGroup(): ExtraGroup {
  return { name: '', required: false, min: 0, max: 1, options: [] };
}

export interface ExtraGroupsEditorProps {
  groups: ExtraGroup[];
  onChange: (groups: ExtraGroup[]) => void;
}

/**
 * The menu's shared extras: groups of options ("Choose your crust", "Add toppings") defined once
 * and attached to dishes from each dish's card. Ids are never edited here: a new group or option
 * has none until the server derives it on save, and a rename changes only the name, so no ref on
 * a bill ever breaks. Prices are typed, never added up: the API prices every line.
 */
export function ExtraGroupsEditor({ groups, onChange }: ExtraGroupsEditorProps) {
  const updateGroup = (index: number, patch: Partial<ExtraGroup>) =>
    onChange(groups.map((group, i) => (i === index ? { ...group, ...patch } : group)));

  const updateOption = (groupIndex: number, optionIndex: number, patch: Partial<ExtraOption>) =>
    updateGroup(groupIndex, {
      options: groups[groupIndex].options.map((option, i) =>
        i === optionIndex ? { ...option, ...patch } : option,
      ),
    });

  return (
    <Box as="section" aria-label="Shared extras" className={productChrome.menuAdminSection}>
      <Box className={productChrome.menuAdminSectionHeader}>
        <Text as="h2" weight="semibold">
          Shared extras
        </Text>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...groups, emptyGroup()])}
        >
          Add extra group
        </Button>
      </Box>
      <Box className={productChrome.menuAdminSectionBody}>
        {groups.length === 0 ? (
          <Text as="p" className={productChrome.menuAdminPortionHint}>
            None yet. Add a group such as Choose your crust or Add toppings, save the menu, then
            tick it on each dish that offers it.
          </Text>
        ) : (
          <Text as="p" className={productChrome.menuAdminPortionHint}>
            A group a dish still uses cannot be deleted: untick it on those dishes first. A new
            group can be ticked on a dish once the menu is saved.
          </Text>
        )}
        {groups.map((group, gi) => {
          const label = group.name.trim() || `group ${gi + 1}`;
          return (
            // By position: a new group has no id until it is saved.
            <Stack key={group.id ?? `new-${gi}`} gap="sm" className={productChrome.menuAdminItem}>
              <Box className={productChrome.menuAdminPortionRow}>
                <Input
                  value={group.name}
                  onChange={(e) => updateGroup(gi, { name: e.target.value })}
                  placeholder="e.g. Choose your crust"
                  aria-label={`Name of extra group ${gi + 1}`}
                />
                {group.required ? (
                  <Text as="span" className={productChrome.menuAdminPortionHint}>
                    Pick 1
                  </Text>
                ) : (
                  <Input
                    type="number"
                    min={1}
                    step="1"
                    value={group.max || ''}
                    onChange={(e) =>
                      updateGroup(gi, { max: Math.max(1, Math.trunc(Number(e.target.value)) || 1) })
                    }
                    className={productChrome.menuAdminPortionPrice}
                    aria-label={`Most picks for ${label}`}
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange(groups.filter((_, i) => i !== gi))}
                >
                  Delete group
                </Button>
              </Box>
              <Switch
                label={`Required for ${label}`}
                checked={group.required}
                onChange={() =>
                  updateGroup(
                    gi,
                    // Required is pick exactly one; optional is up to N with none needed.
                    group.required
                      ? { required: false, min: 0, max: Math.max(1, group.max) }
                      : { required: true, min: 1, max: 1 },
                  )
                }
              />
              <Box className={productChrome.menuAdminPortionSection}>
                <Box className={productChrome.menuAdminPortionHead}>
                  <Text as="span" className={productChrome.menuAdminItemPricePrefix}>
                    Options
                  </Text>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateGroup(gi, { options: [...group.options, { name: '', price: 0 }] })
                    }
                  >
                    Add option to {label}
                  </Button>
                </Box>
                {group.options.map((option, oi) => {
                  const optionLabel = option.name.trim() || `option ${oi + 1}`;
                  return (
                    <Stack key={option.id ?? `new-${oi}`} gap="xs">
                      <Box className={productChrome.menuAdminPortionRow}>
                        <Input
                          value={option.name}
                          onChange={(e) => updateOption(gi, oi, { name: e.target.value })}
                          placeholder="e.g. Thin crust"
                          aria-label={`Option ${oi + 1} name in ${label}`}
                        />
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={option.price || ''}
                          onChange={(e) =>
                            updateOption(gi, oi, { price: Number(e.target.value) || 0 })
                          }
                          placeholder="0.00"
                          className={productChrome.menuAdminPortionPrice}
                          aria-label={`Option ${oi + 1} price in ${label}`}
                        />
                        <IconButton
                          size="sm"
                          label={`Remove ${optionLabel} from ${label}`}
                          onClick={() =>
                            updateGroup(gi, { options: group.options.filter((_, i) => i !== oi) })
                          }
                        >
                          ×
                        </IconButton>
                      </Box>
                      <SegmentedControl<FoodType>
                        size="sm"
                        aria-label={`Food type for ${optionLabel}`}
                        value={option.foodType ?? 'NONE'}
                        options={FOOD_TYPES}
                        onChange={(foodType) =>
                          updateOption(gi, oi, {
                            foodType: foodType === 'NONE' ? undefined : foodType,
                          })
                        }
                      />
                      <Switch
                        label={`${optionLabel} available`}
                        checked={option.available !== false}
                        onChange={() =>
                          updateOption(gi, oi, { available: option.available === false })
                        }
                      />
                    </Stack>
                  );
                })}
              </Box>
            </Stack>
          );
        })}
      </Box>
    </Box>
  );
}

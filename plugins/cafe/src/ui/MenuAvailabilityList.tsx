import { useState } from 'react';
import { shopMenuApi } from '@inventory-platform/product/api';
import { useNotify } from '@inventory-platform/session';
import { Alert, Stack, Switch, Text } from '@inventory-platform/ui-kit';
import type { MenuSection } from '../types/menu';

interface MenuAvailabilityListProps {
  sections: MenuSection[];
  onChanged: (itemId: string, available: boolean, revision: number) => void;
}

/**
 * What a cashier sees of the menu: every dish with one switch, available or sold out. Saving the
 * menu (prices, dishes, photos) is for the owner and managers; this goes through its own call,
 * which changes that one flag and nothing else.
 */
export function MenuAvailabilityList({ sections, onChanged }: MenuAvailabilityListProps) {
  const { error: notifyError } = useNotify;
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  const change = async (itemId: string, available: boolean) => {
    setPending((prev) => new Set(prev).add(itemId));
    try {
      const { revision } = await shopMenuApi.setAvailability([{ id: itemId, available }]);
      onChanged(itemId, available, revision);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Could not change the dish');
    } finally {
      setPending((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  return (
    <Stack gap="md">
      <Alert variant="info">
        Only the owner or a manager can change the menu. You can mark a dish sold out or available
        again here.
      </Alert>
      {sections.map((section) => (
        <Stack key={section.id} gap="sm" as="section" aria-label={section.title}>
          <Text as="h2" variant="title">
            {section.title}
          </Text>
          {section.items.map((item) => (
            <Switch
              key={item.id}
              // The switch names itself from its label, so two dishes called Naan need their own id.
              id={`available-${item.id}`}
              label={item.name}
              checked={item.available !== false}
              disabled={pending.has(item.id)}
              onChange={(e) => void change(item.id, e.target.checked)}
            />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

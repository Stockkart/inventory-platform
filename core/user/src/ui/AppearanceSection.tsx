import {
  Badge,
  Box,
  Button,
  Card,
  LinkButton,
  SegmentedControl,
  Stack,
  Text,
  ThemeAccentPicker,
  ThemeModePicker,
  surfaceChrome,
  useTheme,
} from '@inventory-platform/ui-kit';
import { useState } from 'react';

const PREVIEW_TABS = [
  { value: 'sales', label: 'Sales' },
  { value: 'stock', label: 'Stock' },
] as const;

/**
 * "Appearance" tab on the Profile page: the same mode and accent choices as the header theme
 * menu, larger, with a preview built from real components so it shows exactly what the app
 * will look like. Saved in this browser only.
 */
export function AppearanceSection() {
  const { mode, accent, setMode, setAccent } = useTheme();
  const [previewTab, setPreviewTab] = useState<'sales' | 'stock'>('sales');

  return (
    <Box className={surfaceChrome.appearanceSection}>
      <Stack gap="xs">
        <Text variant="heading3" as="h2">
          Appearance
        </Text>
        <Text color="secondary">
          Choose how Stockkart looks for you in this shop. It is saved on this device; your other
          shops and other people keep their own.
        </Text>
      </Stack>

      <Box className={surfaceChrome.appearanceGroup}>
        <Text weight="semibold">Mode</Text>
        <Text variant="caption" color="muted">
          System follows your computer or phone and switches by itself.
        </Text>
        <ThemeModePicker value={mode} onChange={setMode} />
      </Box>

      <Box className={surfaceChrome.appearanceGroup}>
        <Text weight="semibold">Accent colour</Text>
        <Text variant="caption" color="muted">
          Colours buttons, links, selected items and the side menu.
        </Text>
        <ThemeAccentPicker size="lg" value={accent} onChange={setAccent} />
      </Box>

      <Box className={surfaceChrome.appearanceGroup}>
        <Text weight="semibold">Preview</Text>
        <Card className={surfaceChrome.appearancePreview}>
          <SegmentedControl
            aria-label="Preview tabs"
            size="sm"
            value={previewTab}
            options={PREVIEW_TABS}
            onChange={setPreviewTab}
          />
          <Text variant="title">Today&apos;s sales</Text>
          <Text color="secondary">12 bills, ₹ 8,450 collected. 3 products are running low.</Text>
          <Box className={surfaceChrome.appearancePreviewRow}>
            <Badge variant="success">Paid</Badge>
            <Badge variant="warning">Low stock</Badge>
            <Badge variant="info">Owner</Badge>
          </Box>
          <Box className={surfaceChrome.appearancePreviewRow}>
            <Button size="sm">New bill</Button>
            <Button size="sm" variant="outline">
              Export
            </Button>
            <LinkButton type="button">View details</LinkButton>
          </Box>
        </Card>
      </Box>
    </Box>
  );
}

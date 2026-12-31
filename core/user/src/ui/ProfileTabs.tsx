import { useEffect } from 'react';
import { Box, Button, Inline, accountingChrome, cn } from '@inventory-platform/ui-kit';
import { useProfileTabExtensions, type ProfileTabExtension } from './profileTabRegistry';

export const PROFILE_TABS = [
  { id: 'shop', label: 'Shop' },
  { id: 'numbering', label: 'Invoice numbering' },
  { id: 'invoice', label: 'Invoice layout' },
] as const;

export type ProfileTabId = (typeof PROFILE_TABS)[number]['id'];

/** Built-in tab id or the id of a registered `ProfileTabExtension`. */
export type ProfileTabKey = ProfileTabId | (string & {});

interface ProfileTabItem {
  id: ProfileTabKey;
  label: string;
  useVisible?: () => boolean;
}

function toItem(ext: ProfileTabExtension): ProfileTabItem {
  return ext.useVisible
    ? { id: ext.id, label: ext.label, useVisible: ext.useVisible }
    : { id: ext.id, label: ext.label };
}

/**
 * Built-in tabs followed by extensions, each inserted directly after its
 * `after` anchor (preserving registration order among siblings). Extensions
 * without an anchor, or with an unknown one, go at the end. An HR-only shop has the Shop tab and
 * the extensions that ask for it (`hrShops`).
 */
export function orderProfileTabs(
  allExtensions: readonly ProfileTabExtension[],
  hrShop = false,
): ProfileTabItem[] {
  const builtIns = hrShop ? PROFILE_TABS.filter((tab) => tab.id === 'shop') : PROFILE_TABS;
  const extensions = hrShop ? allExtensions.filter((ext) => ext.hrShops) : allExtensions;
  const ordered: ProfileTabItem[] = [];
  const trailing: ProfileTabItem[] = [];
  const builtInIds = new Set<string>(PROFILE_TABS.map((tab) => tab.id));

  for (const tab of builtIns) {
    ordered.push({ id: tab.id, label: tab.label });
    for (const ext of extensions) {
      if (ext.after === tab.id) ordered.push(toItem(ext));
    }
  }
  for (const ext of extensions) {
    if (!ext.after || !builtInIds.has(ext.after)) trailing.push(toItem(ext));
  }
  return [...ordered, ...trailing];
}

interface ProfileTabButtonProps {
  tab: ProfileTabItem;
  active: boolean;
  onTabChange: (id: ProfileTabKey) => void;
}

function ProfileTabButton({ tab, active, onTabChange }: ProfileTabButtonProps) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      role="tab"
      aria-selected={active}
      className={cn(accountingChrome.navTab, active && accountingChrome.navTabActive)}
      onClick={() => onTabChange(tab.id)}
    >
      {tab.label}
    </Button>
  );
}

interface GatedProfileTabButtonProps extends ProfileTabButtonProps {
  useVisible: () => boolean;
}

/** An extension tab that asks its owner whether to show. */
function GatedProfileTabButton({ useVisible, ...props }: GatedProfileTabButtonProps) {
  const visible = useVisible();
  return visible ? <ProfileTabButton {...props} /> : null;
}

interface GatedProfileTabPanelProps {
  extension: ProfileTabExtension;
  useVisible: () => boolean;
  onHidden: () => void;
}

/** A gated extension's content: when its owner hides the tab, the page is told to move off it. */
function GatedProfileTabPanel({ extension, useVisible, onHidden }: GatedProfileTabPanelProps) {
  const visible = useVisible();
  useEffect(() => {
    if (!visible) onHidden();
  }, [visible, onHidden]);
  return visible ? <>{extension.render()}</> : null;
}

export interface ProfileTabPanelProps {
  extension: ProfileTabExtension;
  /** Called when the extension's `useVisible` says the tab is hidden (e.g. `?tab=` deep link). */
  onHidden: () => void;
}

/**
 * The active extension tab's content. A tab hidden by its `useVisible` (rate rules on a cafe)
 * renders nothing and calls `onHidden`, so a deep link to it falls back to another tab.
 */
export function ProfileTabPanel({ extension, onHidden }: ProfileTabPanelProps) {
  return extension.useVisible ? (
    <GatedProfileTabPanel
      extension={extension}
      useVisible={extension.useVisible}
      onHidden={onHidden}
    />
  ) : (
    <>{extension.render()}</>
  );
}

export interface ProfileTabsProps {
  activeTab: ProfileTabKey;
  onTabChange: (id: ProfileTabKey) => void;
  hrShop?: boolean;
}

export function ProfileTabs({ activeTab, onTabChange, hrShop }: ProfileTabsProps) {
  const extensions = useProfileTabExtensions();
  const tabs = orderProfileTabs(extensions, hrShop);

  return (
    <Box
      as="nav"
      aria-label="Profile sections"
      overflow="auto"
      className={accountingChrome.navTabBar}
    >
      <Inline gap="none">
        {tabs.map((tab) =>
          tab.useVisible ? (
            <GatedProfileTabButton
              key={tab.id}
              tab={tab}
              active={activeTab === tab.id}
              onTabChange={onTabChange}
              useVisible={tab.useVisible}
            />
          ) : (
            <ProfileTabButton
              key={tab.id}
              tab={tab}
              active={activeTab === tab.id}
              onTabChange={onTabChange}
            />
          ),
        )}
      </Inline>
    </Box>
  );
}

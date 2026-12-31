import { useIsHrShop } from '@inventory-platform/session';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  Inline,
  KeyChips,
  Label,
  Modal,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  VisuallyHidden,
  shellChrome,
} from '@inventory-platform/ui-kit';
import {
  DASHBOARD_HOTKEY,
  getAltLabel,
  getShortcutHelpRows,
  keyNameToSegments,
} from './dashboardHotkeys';
import { usePageShortcutList } from './pageShortcuts';
import type { DashboardNavRow } from '@inventory-platform/routing';
import type { FavoritePageShortcut } from './favoritePageShortcuts';
import {
  addOrUpdateFavoritePageShortcut,
  favoriteKeyName,
  formatFavoriteShortcutDisplay,
  parseRecordedFavoriteBinding,
  removeFavoritePageShortcut,
} from './favoritePageShortcuts';
import { KEYBOARD_NAV_SKIP } from './formKeyboardNav';

type KeyboardShortcutsModalProps = {
  open: boolean;
  onClose: () => void;
  modLabel: string;
  navRows: DashboardNavRow[];
  favorites: FavoritePageShortcut[];
  onFavoritesChange: (next: FavoritePageShortcut[]) => void;
};

export function KeyboardShortcutsModal({
  open,
  onClose,
  modLabel,
  navRows,
  favorites,
  onFavoritesChange,
}: KeyboardShortcutsModalProps) {
  const hrShop = useIsHrShop();
  const helpRows = useMemo(() => getShortcutHelpRows(modLabel, hrShop), [modLabel, hrShop]);
  // Keys the open page declared (platform/shell pageShortcuts); they win over favourites there.
  const pageShortcuts = usePageShortcutList();
  const altLabel = getAltLabel();
  const pageKeys = new Set(pageShortcuts.map((s) => s.key));

  const sortedNav = useMemo(() => {
    return [...navRows].sort((a, b) =>
      a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }),
    );
  }, [navRows]);

  const [selectedPath, setSelectedPath] = useState('');
  const [recordingPath, setRecordingPath] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setRecordingPath(null);
      setFormError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!sortedNav.some((r) => r.path === selectedPath)) {
      setSelectedPath(sortedNav[0]?.path ?? '');
    }
  }, [sortedNav, selectedPath]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === DASHBOARD_HOTKEY.closeOverlay) {
        e.preventDefault();
        e.stopPropagation();
        if (recordingPath) {
          setRecordingPath(null);
          setFormError(null);
        } else {
          onClose();
        }
        return;
      }

      if (!recordingPath) return;

      e.preventDefault();
      e.stopPropagation();
      const binding = parseRecordedFavoriteBinding(e);
      if (!binding) {
        setFormError(
          `Try a single F1–F12 key, or two keys together such as ${modLabel}+G, Alt+G, ${modLabel}+Shift+S, or ${modLabel}+F5.`,
        );
        return;
      }
      const row = sortedNav.find((r) => r.path === recordingPath);
      if (!row) return;
      const result = addOrUpdateFavoritePageShortcut(favorites, row.path, row.label, binding);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      setFormError(null);
      onFavoritesChange(result.next);
      setRecordingPath(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose, recordingPath, sortedNav, favorites, modLabel, onFavoritesChange]);

  const selectedRow = sortedNav.find((r) => r.path === selectedPath);
  const canAssign = Boolean(selectedPath && selectedRow && sortedNav.length > 0);

  const startRecording = () => {
    if (!canAssign || !selectedRow) return;
    setFormError(null);
    setRecordingPath(selectedRow.path);
  };

  const cancelRecording = () => {
    setRecordingPath(null);
    setFormError(null);
  };

  return (
    <Modal open={open} onClose={onClose} size="lg">
      {/* This wrapper carries the keyboard-nav opt-out, so it sits between the dialog and its
          body and becomes the flex child in its place. Without these it is a plain block that
          grows past the dialog's max height, the body never shrinks enough to scroll, and
          everything below the fold is clipped. */}
      <Box
        display="flex"
        flexDirection="column"
        flex="1"
        style={{ minHeight: 0 }}
        {...{ 'data-keyboard-nav': KEYBOARD_NAV_SKIP }}
      >
        <Modal.Header title="Keyboard shortcuts" onClose={onClose} />
        <Modal.Body>
          <Box mb="md">
            <Text color="secondary" variant="caption">
              Most shortcuts work when focus is not in a field. While{' '}
              <Text as="strong">quick navigation</Text> is open (<Text as="kbd">{modLabel}</Text> +{' '}
              <Text as="kbd">{DASHBOARD_HOTKEY.quickNavToggleModKey.toUpperCase()}</Text> or{' '}
              <Text as="kbd">{DASHBOARD_HOTKEY.quickNavOpenSlash}</Text>), use arrows,{' '}
              <Text as="kbd">Enter</Text>, and <Text as="kbd">Alt</Text> + <Text as="kbd">1</Text>–
              <Text as="kbd">9</Text> there. Close any dialog with <Text as="kbd">Esc</Text> or ×.
            </Text>
          </Box>
          {pageShortcuts.length > 0 ? (
            <>
              <Text variant="heading3" weight="semibold">
                This page
              </Text>
              <Box mt="xs" mb="sm">
                <Text color="secondary" variant="caption">
                  Keys that work on the page you have open. They take priority over the same key
                  bound to a page below.
                </Text>
              </Box>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Action</TableHeaderCell>
                    <TableHeaderCell>Shortcut</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pageShortcuts.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <Text weight="medium">{s.label}</Text>
                      </TableCell>
                      <TableCell>
                        <KeyChips alternatives={[keyNameToSegments(s.key, modLabel, altLabel)]} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Divider />
            </>
          ) : null}
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Action</TableHeaderCell>
                <TableHeaderCell>Shortcut</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {helpRows.map((row) => (
                <TableRow key={row.action}>
                  <TableCell>
                    <Text weight="medium">{row.action}</Text>
                  </TableCell>
                  <TableCell>
                    <KeyChips alternatives={row.alternatives} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Divider />

          <Text variant="heading3" weight="semibold">
            My page shortcuts
          </Text>
          <Box mt="xs" mb="sm">
            <Text color="secondary" variant="caption">
              Jump straight to a screen you use often. Pick a page below, click{' '}
              <Text as="strong">Assign shortcut</Text>, then press one of: a{' '}
              <Text as="strong">function key</Text> alone (<Text as="kbd">F1</Text>–
              <Text as="kbd">F12</Text>), or a <Text as="strong">two-part</Text> shortcut such as{' '}
              <Text as="kbd">{modLabel}</Text> + <Text as="kbd">G</Text>, <Text as="kbd">Alt</Text>{' '}
              + <Text as="kbd">G</Text>, or <Text as="kbd">{modLabel}</Text> +{' '}
              <Text as="kbd">Shift</Text> + <Text as="kbd">S</Text>. Saved on this device only.
            </Text>
          </Box>

          <Inline gap="sm" align="center" flexWrap mb="sm">
            <Label htmlFor="favorite-page-select">
              <VisuallyHidden>Page to assign</VisuallyHidden>
            </Label>
            <Select
              id="favorite-page-select"
              value={selectedPath}
              disabled={sortedNav.length === 0 || Boolean(recordingPath)}
              onChange={(e) => setSelectedPath(e.target.value)}
              className={shellChrome.kbdAssignSelect}
            >
              {sortedNav.map((r) => (
                <option key={r.path} value={r.path}>
                  {r.label}
                </option>
              ))}
            </Select>
            {!recordingPath ? (
              <Button type="button" size="sm" disabled={!canAssign} onClick={startRecording}>
                Assign shortcut
              </Button>
            ) : (
              <Button type="button" size="sm" variant="outline" onClick={cancelRecording}>
                Cancel
              </Button>
            )}
          </Inline>

          {recordingPath ? (
            <Box mb="sm">
              <Alert variant="info" role="status">
                Press your shortcut — e.g. <Text as="kbd">F7</Text>,{' '}
                <Text as="kbd">{modLabel}</Text> + <Text as="kbd">R</Text>, or{' '}
                <Text as="kbd">Alt</Text> + <Text as="kbd">2</Text>.{' '}
                <Text color="secondary" variant="caption">
                  Esc cancels recording.
                </Text>
              </Alert>
            </Box>
          ) : null}
          {formError ? (
            <Box mb="sm">
              <Alert variant="danger">{formError}</Alert>
            </Box>
          ) : null}

          {favorites.length > 0 ? (
            <Box mt="xs">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Page</TableHeaderCell>
                    <TableHeaderCell>Shortcut</TableHeaderCell>
                    <TableHeaderCell className={shellChrome.kbdHeaderCellAction} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {favorites.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell>
                        <Text weight="medium">{f.label}</Text>
                      </TableCell>
                      <TableCell>
                        <KeyChips alternatives={formatFavoriteShortcutDisplay(f, modLabel)} />
                        {pageKeys.has(favoriteKeyName(f)) ? (
                          <Text as="span" variant="caption" color="secondary">
                            {' '}
                            (used by this page)
                          </Text>
                        ) : null}
                      </TableCell>
                      <TableCell className={shellChrome.kbdActionCell}>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            onFavoritesChange(removeFavoritePageShortcut(favorites, f.id))
                          }
                        >
                          Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          ) : (
            !recordingPath && (
              <Box mt="xs">
                <Text color="secondary" variant="caption">
                  No custom shortcuts yet. Assign one using the controls above.
                </Text>
              </Box>
            )
          )}

          <Box mt="md">
            <Text color="secondary" variant="caption">
              Quick navigation: <Text as="kbd">↑</Text> <Text as="kbd">↓</Text> highlight a page,{' '}
              <Text as="kbd">Enter</Text> opens it. Hold <Text as="kbd">Alt</Text> and press{' '}
              <Text as="kbd">1</Text>–<Text as="kbd">9</Text> to jump straight to the matching row
              (shown at the left of each line).
            </Text>
          </Box>
        </Modal.Body>
      </Box>
    </Modal>
  );
}

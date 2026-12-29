import { useEffect, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  Alert,
  Button,
  Card,
  CardBody,
  FormField,
  Inline,
  Input,
  Link,
  SegmentedControl,
  Stack,
  Switch,
  Text,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  ATTENDANCE_APP_PRIVACY_PATH,
  DEFAULT_AWAY_AFTER_MINUTES,
  DEFAULT_RADIUS_METRES,
  MAX_AWAY_AFTER_MINUTES,
  MAX_RADIUS_METRES,
  MIN_AWAY_AFTER_MINUTES,
  MIN_RADIUS_METRES,
  PAIRED_EMPLOYEES_PATH,
  type AttendanceCaptureChange,
  type AwayAlertsChange,
  type HrSettingsResponse,
  type OutsideAction,
} from '@inventory-platform/hr/types';
import { useUpdateHrSettingsMutation } from '../queries/hooks';
import { getCurrentPosition } from './currentPosition';

interface Draft {
  biometricApp: boolean;
  locationCheck: boolean;
  radius: string;
  outsideAction: OutsideAction;
  away: AwayDraft;
}

/** The Away alerts section (away-alerts L2.1, L5.1). */
interface AwayDraft {
  enabled: boolean;
  minutes: string;
  notifyApprovers: boolean;
  notifyWorker: boolean;
  workHoursOnly: boolean;
}

const OUTSIDE_OPTIONS: { value: OutsideAction; label: string }[] = [
  { value: 'BLOCK', label: 'Block' },
  { value: 'FLAG', label: 'Allow and flag' },
];

/** R1.6: shown while the app is on and Location check is off; it never blocks saving. */
export const BIOMETRIC_NO_LOCATION_WARNING =
  'Workers can check in from anywhere. Turn on Location check to limit check-in to the shop.';

function draftFrom(s: HrSettingsResponse): Draft {
  const c = s.attendanceCapture;
  const a = c?.awayAlerts;
  return {
    biometricApp: c?.biometricApp ?? false,
    locationCheck: c?.locationCheck ?? false,
    radius: String(c?.radiusMetres ?? DEFAULT_RADIUS_METRES),
    outsideAction: c?.outsideAction ?? 'BLOCK',
    away: {
      enabled: a?.enabled ?? false,
      minutes: String(a?.awayAfterMinutes ?? DEFAULT_AWAY_AFTER_MINUTES),
      notifyApprovers: a?.notifyApprovers ?? true,
      notifyWorker: a?.notifyWorker ?? true,
      workHoursOnly: a?.workHoursOnly ?? true,
    },
  };
}

/** Whole minutes within the backend limits, else null. */
function awayMinutesOf(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const m = Number(text);
  return m >= MIN_AWAY_AFTER_MINUTES && m <= MAX_AWAY_AFTER_MINUTES ? m : null;
}

function sameAway(a: AwayDraft, b: AwayDraft): boolean {
  return (
    a.enabled === b.enabled &&
    a.minutes.trim() === b.minutes.trim() &&
    a.notifyApprovers === b.notifyApprovers &&
    a.notifyWorker === b.notifyWorker &&
    a.workHoursOnly === b.workHoursOnly
  );
}

/**
 * Why Away alerts cannot be turned on yet (away-alerts L2.1), first missing thing first; null
 * when they can.
 */
export function awayAlertsBlockedReason(
  biometricApp: boolean,
  locationOn: boolean,
  hasShop: boolean,
): string | null {
  if (!biometricApp) return 'Turn on Biometric app check-in first.';
  if (!locationOn) return 'Turn on the location check first.';
  if (!hasShop) return 'Set the shop location first.';
  return null;
}

/** Whole metres within the backend limits, else null. */
function radiusOf(text: string): number | null {
  if (!/^\d{1,4}$/.test(text.trim())) return null;
  const m = Number(text);
  return m >= MIN_RADIUS_METRES && m <= MAX_RADIUS_METRES ? m : null;
}

/** "1 employee has a paired phone" / "N employees have a paired phone" (R1.9). */
function pairedCountText(count: number): string {
  return count === 1 ? '1 employee has a paired phone' : `${count} employees have a paired phone`;
}

export interface AttendanceCaptureCardProps {
  settings: HrSettingsResponse;
  readOnly: boolean;
}

/**
 * "Attendance" card of HR settings (R1, R3; HR-module R1): biometric app check-in, location
 * check, the shop's location and radius, and what happens outside it. Saved on its own, as a
 * partial settings update. Check-in from the browser (My HR) was removed (hr-improvements R4),
 * so its switch is gone and the location check applies to the app only.
 */
export function AttendanceCaptureCard({ settings, readOnly }: AttendanceCaptureCardProps) {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(settings));
  const [locating, setLocating] = useState(false);
  /** Accuracy (m) of the location saved in this visit; the coordinates are not kept. */
  const [savedAccuracy, setSavedAccuracy] = useState<number | null>(null);
  const save = useUpdateHrSettingsMutation();
  const navigate = useNavigate();

  useEffect(() => setDraft(draftFrom(settings)), [settings]);

  // A first save would also store the default working rules, so those come first.
  const disabled = readOnly || !settings.saved || save.isPending || locating;
  const hasShop = settings.attendanceCapture?.shopLat != null;
  // The location check limits app punches, so it is available while the app is on and saved as
  // off when it is not.
  const locationOn = draft.biometricApp && draft.locationCheck;
  const pairedCount = settings.pairedEmployeeCount ?? 0;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setAway = <K extends keyof AwayDraft>(key: K, value: AwayDraft[K]) =>
    setDraft((d) => ({ ...d, away: { ...d.away, [key]: value } }));
  const awayBlocked = awayAlertsBlockedReason(draft.biometricApp, locationOn, hasShop);
  const awayDisabled = disabled || awayBlocked != null;
  /** Turning the app off also clears Location check. */
  const setBiometricApp = (on: boolean) =>
    setDraft((d) => ({ ...d, biometricApp: on, locationCheck: on && d.locationCheck }));

  const submit = (extra: AttendanceCaptureChange, onDone: () => void) => {
    const radiusMetres = radiusOf(draft.radius);
    if (locationOn && radiusMetres == null) {
      useNotify.error(`Radius must be a whole number from ${MIN_RADIUS_METRES} to 1,000 metres`);
      return;
    }
    if (locationOn && !hasShop && extra.shopLat == null) {
      useNotify.error('Set the shop location first: press "Use my current location" in the shop.');
      return;
    }
    // Away alerts are sent only when changed here, as a whole (the server replaces them)
    let awayAlerts: AwayAlertsChange | undefined;
    if (!sameAway(draft.away, draftFrom(settings).away)) {
      const minutes = awayMinutesOf(draft.away.minutes);
      if (minutes == null) {
        useNotify.error(
          `Away time must be a whole number from ${MIN_AWAY_AFTER_MINUTES} to ${MAX_AWAY_AFTER_MINUTES} minutes`,
        );
        return;
      }
      awayAlerts = {
        enabled: draft.away.enabled && awayBlocked == null,
        awayAfterMinutes: minutes,
        notifyApprovers: draft.away.notifyApprovers,
        notifyWorker: draft.away.notifyWorker,
        workHoursOnly: draft.away.workHoursOnly,
      };
    }
    save.mutate(
      {
        attendanceCapture: {
          biometricApp: draft.biometricApp,
          locationCheck: locationOn,
          radiusMetres,
          outsideAction: draft.outsideAction,
          ...(awayAlerts ? { awayAlerts } : {}),
          ...extra,
        },
        revision: settings.revision ?? null,
      },
      { onSuccess: onDone, onError: (err) => useNotify.error(err.message || 'Could not save') },
    );
  };

  const takeShopLocation = async () => {
    setLocating(true);
    const fix = await getCurrentPosition();
    setLocating(false);
    if (!fix.ok) {
      useNotify.error(fix.message);
      return;
    }
    const accuracy = Math.round(fix.accuracy);
    submit({ shopLat: fix.lat, shopLng: fix.lng }, () => {
      setSavedAccuracy(accuracy);
      useNotify.success(`Shop location saved (±${accuracy} m)`);
    });
  };

  /** In-app navigation on a real link, so the address is visible and can be opened in a new tab. */
  const go = (path: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    navigate(path);
  };

  return (
    <Card>
      <CardBody>
        <Stack gap="md">
          <Stack gap="xs">
            <Text variant="heading4" as="h3">
              Attendance
            </Text>
            <Text variant="caption" color="muted">
              Let staff check in and out with the Stockkart Team app. Marking by hand always works.
            </Text>
          </Stack>
          {!settings.saved && !readOnly ? (
            <Text variant="caption" color="secondary">
              Save the working rules first.
            </Text>
          ) : null}

          <Stack gap="xs">
            <Switch
              label="Biometric app check-in"
              id="hr-biometric-app"
              checked={draft.biometricApp}
              disabled={disabled}
              onChange={(e) => setBiometricApp(e.target.checked)}
            />
            <Text variant="caption" color="muted">
              Workers check in on the Attendance app with their phone’s fingerprint or face. Pair
              each phone from the employee’s page.{' '}
              <Link href={ATTENDANCE_APP_PRIVACY_PATH} onClick={go(ATTENDANCE_APP_PRIVACY_PATH)}>
                What the app records
              </Link>
            </Text>
            {draft.biometricApp && !locationOn ? (
              <Alert variant="warning" role="status">
                {BIOMETRIC_NO_LOCATION_WARNING}
              </Alert>
            ) : null}
            <Text variant="caption" color="secondary">
              <Link href={PAIRED_EMPLOYEES_PATH} onClick={go(PAIRED_EMPLOYEES_PATH)}>
                {pairedCountText(pairedCount)}
              </Link>
            </Text>
          </Stack>

          <Switch
            label="Location check (only inside the shop)"
            id="hr-location-check"
            checked={locationOn}
            disabled={disabled || !draft.biometricApp}
            onChange={(e) => set('locationCheck', e.target.checked)}
          />
          {locationOn ? (
            <Stack gap="md">
              <Inline gap="sm" align="center" flexWrap>
                {readOnly ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={locating}
                    disabled={disabled}
                    onClick={() => void takeShopLocation()}
                  >
                    Use my current location
                  </Button>
                )}
                <Text variant="caption" color="secondary" role="status">
                  {locating
                    ? 'Getting your location…'
                    : savedAccuracy != null
                    ? `Shop location saved (±${savedAccuracy} m)`
                    : hasShop
                    ? 'Location set'
                    : 'Shop location not set. Stand in the shop and press the button.'}
                </Text>
              </Inline>
              <FormField
                label="Radius (metres)"
                id="hr-radius"
                hint={`How far from the shop counts as inside, ${MIN_RADIUS_METRES}–1,000 m.`}
              >
                <Input
                  id="hr-radius"
                  type="number"
                  inputMode="numeric"
                  min={MIN_RADIUS_METRES}
                  max={MAX_RADIUS_METRES}
                  value={draft.radius}
                  aria-invalid={radiusOf(draft.radius) == null}
                  disabled={disabled}
                  onChange={(e) => set('radius', e.target.value)}
                />
              </FormField>
              <Stack gap="xs">
                <Text variant="label" as="span">
                  If someone is outside the shop
                </Text>
                <SegmentedControl
                  aria-label="If someone is outside the shop"
                  value={draft.outsideAction}
                  options={OUTSIDE_OPTIONS}
                  disabled={disabled}
                  onChange={(v) => set('outsideAction', v)}
                />
              </Stack>
              <Text variant="caption" color="muted">
                Phone locations can be faked. This stops casual misuse, not a determined cheat.
              </Text>
            </Stack>
          ) : null}

          <Stack gap="sm">
            <Stack gap="xs">
              <Switch
                label="Away alerts"
                id="hr-away-alerts"
                checked={draft.away.enabled && awayBlocked == null}
                disabled={awayDisabled}
                onChange={(e) => setAway('enabled', e.target.checked)}
              />
              <Text variant="caption" color="muted">
                While someone is checked in, their phone tells you when they leave the shop area and
                come back. No pay changes and no automatic check-out.
              </Text>
              {awayBlocked != null ? (
                <Text variant="caption" color="secondary" role="note">
                  {awayBlocked}
                </Text>
              ) : null}
            </Stack>
            {draft.away.enabled && awayBlocked == null ? (
              <Stack gap="sm">
                <FormField
                  label="Count as away after (minutes)"
                  id="hr-away-after"
                  hint={`Outside the shop area this long counts as away, ${MIN_AWAY_AFTER_MINUTES}–${MAX_AWAY_AFTER_MINUTES} minutes.`}
                >
                  <Input
                    id="hr-away-after"
                    type="number"
                    inputMode="numeric"
                    min={MIN_AWAY_AFTER_MINUTES}
                    max={MAX_AWAY_AFTER_MINUTES}
                    value={draft.away.minutes}
                    aria-invalid={awayMinutesOf(draft.away.minutes) == null}
                    disabled={awayDisabled}
                    onChange={(e) => setAway('minutes', e.target.value)}
                  />
                </FormField>
                <Switch
                  label="Alert people who mark attendance"
                  id="hr-away-approvers"
                  checked={draft.away.notifyApprovers}
                  disabled={awayDisabled}
                  onChange={(e) => setAway('notifyApprovers', e.target.checked)}
                />
                <Switch
                  label="Tell the worker"
                  id="hr-away-worker"
                  checked={draft.away.notifyWorker}
                  disabled={awayDisabled}
                  onChange={(e) => setAway('notifyWorker', e.target.checked)}
                />
                <Switch
                  label="Only during work hours"
                  id="hr-away-work-hours"
                  checked={draft.away.workHoursOnly}
                  disabled={awayDisabled}
                  onChange={(e) => setAway('workHoursOnly', e.target.checked)}
                />
                <Text variant="caption" color="muted">
                  Workers need location set to “Allow all the time”. Field or delivery staff can be
                  left out on their employee page.
                </Text>
              </Stack>
            ) : null}
          </Stack>

          {readOnly ? null : (
            <Inline gap="sm" justify="end">
              <Button
                type="button"
                variant="solid"
                loading={save.isPending}
                disabled={disabled}
                onClick={() => submit({}, () => useNotify.success('Attendance settings saved'))}
              >
                Save attendance
              </Button>
            </Inline>
          )}
        </Stack>
      </CardBody>
    </Card>
  );
}

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import {
  Alert,
  Box,
  CenteredLoader,
  Stack,
  Tabs,
  Text,
  hrChrome,
} from '@inventory-platform/ui-kit';
import { HR_PERMISSIONS } from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import { AttendanceCaptureCard } from './AttendanceCaptureCard';
import { useHrSettingsQuery } from '../queries/hooks';
import { HolidaysCard } from './HolidaysCard';
import { HrRolePermissionsCard } from './HrRolePermissionsCard';
import { HrSettingsForm } from './HrSettingsForm';
import { SalaryStructureCard } from './SalaryStructureCard';
import { ShiftsCard } from './ShiftsCard';
import { StatutoryCard } from './StatutoryCard';
import { PayslipTemplateCard } from './PayslipTemplateCard';
import { LeaveTypesCard } from './LeaveTypesCard';
import { usePageGuide } from '@inventory-platform/routing';
import { HR_SETTINGS_GUIDE_ID, HR_SETTINGS_MARKS, hrSettingsGuideSteps } from '../lib/pageGuides';

/** The tabs of HR settings, in order; the URL keeps the open one (`?hrSection=`). */
export const HR_SETTINGS_SECTIONS = ['attendance', 'leave', 'payroll', 'roles'] as const;
export type HrSettingsSectionId = (typeof HR_SETTINGS_SECTIONS)[number];
const SECTION_PARAM = 'hrSection';

/**
 * "HR" tab on the Profile page and HR → Settings (R2, R3, R6.1, R1.3). Everyone with HR access can
 * read the settings, only MANAGE_SETTINGS can change them, and only the owner sees the role grid.
 * Split into tabs so each area is one short page: Attendance (days and hours, shifts, how attendance is
 * captured, holidays), Leave (leave year, leave types), Payroll (pay rules, salary structure, PF /
 * ESI / professional tax, the payslip's look) and, for the owner, Roles.
 *
 * `guide` (HR → Settings only): marks its parts and declares the page tour. The Profile → HR tab
 * renders it without, so the Profile tour stays the only tour there.
 */
export function HrSettingsSection({ guide = false }: { guide?: boolean } = {}) {
  const { can, isOwner, accessLoaded, hrEnabled } = useHrAccess();
  const readOnly = !can('MANAGE_SETTINGS');
  // `hr` is null when the member's HR switch is off: the server answers 403 for every settings
  // call then, so do not ask (self-service is unaffected). Before access loads, try anyway.
  // Self check-in alone opens no HR staff screen (the server answers 403 then too).
  const staff = HR_PERMISSIONS.some((p) => p !== 'SELF_CHECK_IN' && can(p));
  const enabled = !accessLoaded || isOwner || (hrEnabled && staff);
  const settings = useHrSettingsQuery(enabled);
  const [params, setParams] = useSearchParams();
  const asked = params.get(SECTION_PARAM);
  const sections = HR_SETTINGS_SECTIONS.filter((id) => id !== 'roles' || isOwner);
  const section: HrSettingsSectionId = sections.includes(asked as HrSettingsSectionId)
    ? (asked as HrSettingsSectionId)
    : 'attendance';
  const choose = (next: string) =>
    setParams(
      (p) => {
        const out = new URLSearchParams(p);
        out.set(SECTION_PARAM, next);
        return out;
      },
      { replace: true },
    );

  // Tour: opens each tab in turn, then puts back the one the user was on.
  const tabBeforeTour = useRef<HrSettingsSectionId | null>(null);
  // The open tab as of the last render. The tour reads its steps once, so they cannot see
  // `section` change; and setting the same ?hrSection= again is a navigation, after which the
  // router's scroll restoration undoes the tour's scroll to the part.
  const sectionNow = useRef(section);
  useEffect(() => {
    sectionNow.current = section;
  });
  usePageGuide(
    guide && enabled
      ? {
          id: HR_SETTINGS_GUIDE_ID,
          ready: accessLoaded && !settings.isLoading && settings.data != null,
          steps: hrSettingsGuideSteps({
            showTab: (next) => {
              if (tabBeforeTour.current === null) tabBeforeTour.current = sectionNow.current;
              if (next !== sectionNow.current) choose(next);
            },
          }),
          onClose: () => {
            if (tabBeforeTour.current !== null && tabBeforeTour.current !== sectionNow.current) {
              choose(tabBeforeTour.current);
            }
            tabBeforeTour.current = null;
          },
        }
      : null,
  );
  const mark = (name: string) => (guide ? name : undefined);

  return (
    <Box className={hrChrome.hrSettingsSection}>
      <Stack gap="xs">
        <Text variant="heading3" as="h2">
          HR settings
        </Text>
        <Text color="secondary">
          Working rules, holidays and leave types used for attendance, leave and pay.
        </Text>
      </Stack>

      {!enabled ? (
        <Alert variant="info">
          {hrEnabled
            ? 'Your role has no HR settings to see. Ask the owner if you need them.'
            : 'HR is switched off for your login in this shop. Ask the owner to turn it on in Access control.'}
        </Alert>
      ) : (
        <>
          {readOnly ? (
            <Alert variant="info" role="status">
              You can see these settings but not change them. Ask the owner or someone who can
              manage HR settings to make changes.
            </Alert>
          ) : null}

          {settings.isLoading ? <CenteredLoader label="Loading HR settings…" /> : null}
          {settings.error ? <Alert variant="danger">{settings.error.message}</Alert> : null}
          {settings.data ? (
            <>
              {!settings.data.saved && !readOnly ? (
                <Alert variant="info">
                  These are the starting values. Check each tab and save it to begin using HR.
                </Alert>
              ) : null}
              <Box data-guide={mark(HR_SETTINGS_MARKS.tabs)}>
                <Tabs
                  value={section}
                  onChange={choose}
                  items={[
                    {
                      value: 'attendance',
                      label: 'Attendance',
                      panel: (
                        <Stack gap="md">
                          <Box data-guide={mark(HR_SETTINGS_MARKS.hours)}>
                            <HrSettingsForm
                              settings={settings.data}
                              readOnly={readOnly}
                              part="attendance"
                            />
                          </Box>
                          <ShiftsCard settings={settings.data} readOnly={readOnly} />
                          <Box data-guide={mark(HR_SETTINGS_MARKS.capture)}>
                            <AttendanceCaptureCard settings={settings.data} readOnly={readOnly} />
                          </Box>
                          <Box data-guide={mark(HR_SETTINGS_MARKS.holidays)}>
                            <HolidaysCard readOnly={readOnly} />
                          </Box>
                        </Stack>
                      ),
                    },
                    {
                      value: 'leave',
                      label: 'Leave',
                      panel: (
                        <Stack gap="md">
                          <Box data-guide={mark(HR_SETTINGS_MARKS.leaveYear)}>
                            <HrSettingsForm
                              settings={settings.data}
                              readOnly={readOnly}
                              part="leave"
                            />
                          </Box>
                          <Box data-guide={mark(HR_SETTINGS_MARKS.leaveTypes)}>
                            <LeaveTypesCard readOnly={readOnly} />
                          </Box>
                        </Stack>
                      ),
                    },
                    {
                      value: 'payroll',
                      label: 'Payroll',
                      panel: (
                        <Stack gap="md">
                          <Box data-guide={mark(HR_SETTINGS_MARKS.pay)}>
                            <HrSettingsForm
                              settings={settings.data}
                              readOnly={readOnly}
                              part="payroll"
                            />
                          </Box>
                          <Stack gap="md" data-guide={mark(HR_SETTINGS_MARKS.deductions)}>
                            <SalaryStructureCard settings={settings.data} readOnly={readOnly} />
                            <StatutoryCard settings={settings.data} readOnly={readOnly} />
                          </Stack>
                          <PayslipTemplateCard settings={settings.data} readOnly={readOnly} />
                        </Stack>
                      ),
                    },
                    ...(isOwner
                      ? [
                          {
                            value: 'roles',
                            label: 'Roles',
                            panel: (
                              <Box data-guide={mark(HR_SETTINGS_MARKS.roles)}>
                                <HrRolePermissionsCard />
                              </Box>
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              </Box>
            </>
          ) : null}
        </>
      )}
    </Box>
  );
}

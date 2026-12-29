import type { ReactNode } from 'react';
import { Box, Card, CardBody, Link, Stack, Text } from '@inventory-platform/ui-kit';
import {
  AWAY_ALERTS_PRIVACY,
  PHONE_STORED_ITEMS,
  RETENTION_ITEMS,
  SERVER_STORED_PER_PUNCH,
  TEAM_APP_ACCOUNT_ITEMS,
  TEAM_APP_CONTACT_EMAIL,
  TEAM_APP_LAST_UPDATED,
  TEAM_APP_NEVER_ITEMS,
  TEAM_APP_PERMISSIONS,
  TEAM_APP_SHARING_ITEMS,
  UNPAIR_RIGHT,
} from '@inventory-platform/hr/types';

interface SectionProps {
  id?: string;
  title: string;
  items?: readonly string[];
  children?: ReactNode;
}

function Section({ id, title, items, children }: SectionProps) {
  return (
    <Stack as="section" gap="xs" id={id}>
      <Text variant="heading4" as="h2">
        {title}
      </Text>
      {children}
      {items ? (
        <Box as="ul" aria-label={title} pl="lg" margin="none">
          {items.map((item) => (
            <Box as="li" key={item} py="xs">
              <Text as="span">{item}</Text>
            </Box>
          ))}
        </Box>
      ) : null}
    </Stack>
  );
}

const mailto = `mailto:${TEAM_APP_CONTACT_EMAIL}`;

/**
 * Public privacy policy of the Stockkart Team app (Google Play needs a public URL). Served
 * without signing in at /privacy/team-app and fully server-rendered, so it never depends on
 * the API. The phone, per-punch and retention lists are the same ones the HR dashboard's
 * Attendance app note shows (`model/attendance-app-privacy.ts`); account, permission and sharing
 * lists are in `model/team-app-privacy.ts`.
 */
export function TeamAppPrivacyPage() {
  return (
    <Box as="main" py="xl" px="md">
      <Stack gap="lg" style={{ maxWidth: '46rem', margin: '0 auto' }}>
        <Stack gap="xs">
          <Link href="/">StockKart</Link>
          <Text variant="heading2" as="h1">
            Stockkart Team app: privacy policy
          </Text>
          <Text color="secondary">Last updated {TEAM_APP_LAST_UPDATED}</Text>
        </Stack>

        <Card>
          <CardBody>
            <Stack gap="lg">
              <Section title="Who we are">
                <Text>
                  Stockkart Team (Android package in.stockkart.attendance) is the app that workers
                  of shops using StockKart sign in to, to join their shop and record check-ins and
                  check-outs. StockKart runs the app and its server. Questions:{' '}
                  <Link href={mailto}>{TEAM_APP_CONTACT_EMAIL}</Link>.
                </Text>
              </Section>

              <Section title="What we collect about your account" items={TEAM_APP_ACCOUNT_ITEMS} />
              <Section
                title="What the server keeps for each check-in or check-out"
                items={SERVER_STORED_PER_PUNCH}
              />
              <Section title="What the app keeps on your phone" items={PHONE_STORED_ITEMS} />
              <Section title="What we never collect" items={TEAM_APP_NEVER_ITEMS} />
              <Section title="Phone permissions" items={TEAM_APP_PERMISSIONS} />
              <Section title="Away alerts">
                <Text>{AWAY_ALERTS_PRIVACY}</Text>
              </Section>
              <Section title="Who can see it" items={TEAM_APP_SHARING_ITEMS} />
              <Section title="How long it is kept" items={RETENTION_ITEMS} />

              <Section title="Your phone, your choice">
                <Text>{UNPAIR_RIGHT}</Text>
              </Section>

              <Section id="delete-account" title="Deleting your account">
                <Text>
                  E-mail <Link href={mailto}>{TEAM_APP_CONTACT_EMAIL}</Link> from the address of
                  your account with the subject “Delete my Stockkart Team account”. We delete your
                  account, its photo and your phone pairings within 30 days and confirm by e-mail.
                  Attendance records your shop keeps for its payroll stay with the shop under its HR
                  retention rules, as described above.
                </Text>
              </Section>

              <Section title="Security">
                <Text>
                  All traffic between the app and the server is encrypted (HTTPS). Your password is
                  stored only as a one-way hash. Each check-in is signed with a key held in your
                  phone’s secure hardware, so a check-in cannot be made for you from another phone.
                </Text>
              </Section>

              <Section title="Children">
                <Text>The app is for shop workers and is not meant for children under 18.</Text>
              </Section>

              <Section title="Changes to this policy">
                <Text>
                  When this policy changes we update the date at the top. If the change affects what
                  is recorded at check-in, the app asks you to agree to the new text.
                </Text>
              </Section>
            </Stack>
          </CardBody>
        </Card>
      </Stack>
    </Box>
  );
}

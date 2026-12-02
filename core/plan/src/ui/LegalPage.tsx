import { Link as RouterLink } from 'react-router';
import { Box, Card, CardBody, Link, Stack, Text, surfaceChrome } from '@inventory-platform/ui-kit';
import {
  LEGAL_CONTACT_EMAIL,
  LEGAL_CONTACT_PHONES,
  LEGAL_LAST_UPDATED,
  type LegalDocument,
  type LegalSection,
} from '../model/legal';
import { Header } from './Header';
import { Footer } from './Footer';

function Contact() {
  return (
    <Stack gap="xs">
      <Text>
        Email: <Link href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</Link>
      </Text>
      <Text>
        Phone:{' '}
        {LEGAL_CONTACT_PHONES.map((phone, index) => (
          <Text as="span" key={phone}>
            {index > 0 ? ' / ' : null}
            <Link href={`tel:${phone.replace(/-/g, '')}`}>{phone}</Link>
          </Text>
        ))}
      </Text>
    </Stack>
  );
}

function Section({ section }: { section: LegalSection }) {
  return (
    <Stack as="section" gap="xs">
      <Text variant="heading4" as="h2">
        {section.title}
      </Text>
      {section.paragraphs?.map((paragraph) => (
        <Text key={paragraph}>{paragraph}</Text>
      ))}
      {section.items ? (
        <Box as="ul" aria-label={section.title} pl="lg" margin="none">
          {section.items.map((item) => (
            <Box as="li" key={item} py="xs">
              <Text as="span">{item}</Text>
            </Box>
          ))}
        </Box>
      ) : null}
      {section.contact ? <Contact /> : null}
    </Stack>
  );
}

/** One public text page (privacy, terms, security, refunds, about, contact) with the marketing header and footer. */
export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <Box bg="canvas" display="flex" flexDirection="column" minHeight="screen">
      <Header />
      <Box as="main" flex="1" className={surfaceChrome.planPageMain}>
        <Stack gap="lg" maxWidth="lg" mx="auto">
          <RouterLink to="/">
            <Text color="secondary">← Back to home</Text>
          </RouterLink>
          <Stack gap="xs">
            <Text variant="heading2" as="h1">
              {document.title}
            </Text>
            {document.hideLastUpdated ? null : (
              <Text color="secondary">Last updated: {LEGAL_LAST_UPDATED}</Text>
            )}
          </Stack>
          <Card>
            <CardBody>
              <Stack gap="lg">
                <Stack gap="sm">
                  {document.intro.map((paragraph) => (
                    <Text key={paragraph}>{paragraph}</Text>
                  ))}
                </Stack>
                {document.sections.map((section) => (
                  <Section key={section.title} section={section} />
                ))}
              </Stack>
            </CardBody>
          </Card>
        </Stack>
      </Box>
      <Footer />
    </Box>
  );
}

/** Route `meta` for a legal page. */
export function legalMeta(document: LegalDocument) {
  return [
    { title: `${document.title} - StockKart` },
    { name: 'description', content: document.description },
  ];
}

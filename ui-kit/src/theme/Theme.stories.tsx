import type { Meta, StoryObj } from '@storybook/react';
import { ThemeMenu } from './ThemeMenu';
import { Text } from '../layout/Text';
import { Stack, Box, Inline } from '../layout';
import { Alert } from '../feedback';

const meta: Meta = {
  title: 'Theme/Tokens',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Design tokens (`--sk-*`). Prefer the Storybook toolbar Light/Dark control so the canvas background stays in sync.',
      },
    },
  },
};

export default meta;

export const Overview: StoryObj = {
  render: () => (
    <Stack gap="lg" style={{ maxWidth: 560 }}>
      <Alert variant="info">
        Use the toolbar <strong>Theme</strong> and <strong>Accent</strong> controls so the whole
        canvas follows the tokens. The menu below shows the header control (Storybook does not save
        its picks).
      </Alert>
      <Inline gap="md" align="center">
        <Text weight="semibold">Header theme menu</Text>
        <ThemeMenu variant="outline" />
      </Inline>
      <Box
        padding="md"
        rounded="md"
        border
        bg="surface"
        style={{ border: '1px solid var(--sk-color-border-default)' }}
      >
        <Stack gap="sm">
          <Text variant="title">Surface</Text>
          <Text color="secondary">Secondary text — should stay readable in both themes.</Text>
          <Text color="muted">Muted caption</Text>
        </Stack>
      </Box>
      <Inline gap="sm" flexWrap>
        <Box
          padding="sm"
          rounded="md"
          style={{ background: 'var(--sk-color-accent)', color: 'var(--sk-color-on-accent)' }}
        >
          Accent
        </Box>
        <Box
          padding="sm"
          rounded="md"
          style={{
            background: 'var(--sk-color-success-soft)',
            color: 'var(--sk-color-success-text)',
          }}
        >
          Success
        </Box>
        <Box
          padding="sm"
          rounded="md"
          style={{
            background: 'var(--sk-color-danger-soft)',
            color: 'var(--sk-color-danger-text)',
          }}
        >
          Danger
        </Box>
      </Inline>
    </Stack>
  ),
};

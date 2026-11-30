import React, { useEffect } from 'react';
import type { Preview, Decorator } from '@storybook/react';
import { Box } from '../src/layout/Box';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { THEME_ACCENTS } from '../src/theme/accents';
import type { ThemeAccent, ThemeMode } from '../src/theme/types';
import '../src/theme/tokens.css';
import styles from './preview.module.css';

function ThemeSync({ mode, accent }: { mode: 'light' | 'dark'; accent: ThemeAccent }) {
  const { setMode, setAccent } = useTheme();
  useEffect(() => {
    setMode(mode);
  }, [mode, setMode]);
  useEffect(() => {
    setAccent(accent);
  }, [accent, setAccent]);
  return null;
}

const withTheme: Decorator = (Story, context) => {
  const mode = (context.globals.theme as ThemeMode) || 'light';
  const resolved = mode === 'dark' ? 'dark' : 'light';
  const accent = (context.globals.accent as ThemeAccent) || 'navy';

  return (
    <ThemeProvider defaultMode={resolved} defaultAccent={accent}>
      <ThemeSync mode={resolved} accent={accent} />
      <Box padding="lg" minHeight="screen" bg="canvas" className={styles.frame}>
        <Story />
      </Box>
    </ThemeProvider>
  );
};

const preview: Preview = {
  decorators: [withTheme],
  globalTypes: {
    theme: {
      name: 'Theme',
      description: 'Light / dark design tokens',
      defaultValue: 'light',
      toolbar: {
        icon: 'circlehollow',
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
        ],
        dynamicTitle: true,
      },
    },
    accent: {
      name: 'Accent',
      description: 'Accent colour (buttons, links, selection, sidebar tint)',
      defaultValue: 'navy',
      toolbar: {
        icon: 'paintbrush',
        items: THEME_ACCENTS.map((option) => ({ value: option.id, title: option.label })),
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    layout: 'padded',
    backgrounds: { disable: true },
    controls: {
      expanded: true,
      sort: 'requiredFirst',
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    docs: {
      toc: true,
      codePanel: {
        type: 'auto',
      },
    },
    options: {
      storySort: {
        order: [
          'Introduction',
          'Theme',
          'Layout',
          'Forms',
          'Feedback',
          'Overlay',
          'Data display',
          'Patterns',
          'Icons',
        ],
      },
    },
    a11y: {
      test: 'todo',
    },
  },
  tags: ['autodocs'],
};

export default preview;

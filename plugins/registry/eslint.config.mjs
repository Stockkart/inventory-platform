import baseConfig, { domainUiKitHtmlBan } from '../../eslint.config.mjs';

export default [
  // Tooling configs (not source): they import the shared alias helper by relative path.
  { ignores: ['vitest.config.ts', 'vitest.setup.ts'] },
  ...baseConfig,
  domainUiKitHtmlBan,
];

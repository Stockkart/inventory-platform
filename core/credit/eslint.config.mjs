import baseConfig, { domainUiKitHtmlBan } from '../../eslint.config.mjs';

export default [
  // Tooling configs (not source): same exemption as core/user.
  { ignores: ['vitest.config.ts', 'vitest.setup.ts'] },
  ...baseConfig,
  domainUiKitHtmlBan,
];

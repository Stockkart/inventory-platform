// Smoke test of a test shell (desktop-live-screens L-R7): start it under xvfb against a local
// website, let src/main/smoke.ts drive the window, then check what it saw.
//
//   DESKTOP_WEB_ORIGIN=http://localhost:4352 DESKTOP_SMOKE=1 pnpm nx build @inventory-platform/desktop
//   xvfb-run -a node apps/desktop/scripts/smoke.mjs                 # runs `electron .`
//   xvfb-run -a node apps/desktop/scripts/smoke.mjs --packaged      # runs release/linux-unpacked
//
// The shell trusts exactly the origin it was built for (dist/build-info.json). This script listens
// there with a small TCP proxy, so it can take "the website" down and up again, and forwards to:
//   STOCKKART_SMOKE_UPSTREAM  a real website, e.g. the web app's dev server http://127.0.0.1:4351
//                             (checks that the website recognises the desktop shell, L5);
//   otherwise                 a built-in stand-in page (CI: checks the shell's own rules only).
// A second local origin plays "another website".
//
// Writes smoke.json, smoke.png and offline.png to apps/desktop/release/smoke/ (or $STOCKKART_SMOKE).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createTcpServer, connect } from 'node:net';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const require = createRequire(import.meta.url);
const outDir = process.env.STOCKKART_SMOKE || resolve(appDir, 'release', 'smoke');
const pkg = JSON.parse(readFileSync(resolve(appDir, 'package.json'), 'utf8'));
const buildInfo = JSON.parse(readFileSync(resolve(appDir, 'dist', 'build-info.json'), 'utf8'));
const upstreamEnv = process.env.STOCKKART_SMOKE_UPSTREAM;

if (!buildInfo.smoke) {
  console.error('smoke: this shell was built without DESKTOP_SMOKE=1; rebuild it as a test shell');
  process.exit(1);
}
const trusted = new URL(buildInfo.webOrigin);
if (trusted.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(trusted.hostname)) {
  console.error(`smoke: the shell must trust a local origin, not ${buildInfo.webOrigin}`);
  process.exit(1);
}

const listen = (server, port, host = '127.0.0.1') =>
  new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => ok(server.address().port));
  });

// Stand-in website: a sign-in page with a build-sha, /dashboard sends signed-out users there.
const FIXTURE_PAGE = `<!doctype html><html><head><meta charset="utf-8">
<meta name="build-sha" content="smoke-fixture"><title>Sign in - StockKart</title></head>
<body><main><h1>Welcome back</h1><button>Sign In</button></main></body></html>`;
let upstream = upstreamEnv;
const servers = [];
if (!upstream) {
  const fixture = createHttpServer((req, res) => {
    if (req.url === '/dashboard' || req.url === '/') {
      res.writeHead(302, { location: '/login' }).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html' }).end(FIXTURE_PAGE);
  });
  servers.push(fixture);
  upstream = `http://127.0.0.1:${await listen(fixture, 0)}`;
}
const upstreamUrl = new URL(upstream);

// The trusted origin: a TCP proxy that can be switched off (connection refused) and on.
const sockets = new Set();
const proxy = createTcpServer((client) => {
  const server = connect(Number(upstreamUrl.port), upstreamUrl.hostname);
  sockets.add(client);
  sockets.add(server);
  const drop = () => {
    client.destroy();
    server.destroy();
    sockets.delete(client);
    sockets.delete(server);
  };
  client.on('error', drop).on('close', drop);
  server.on('error', drop).on('close', drop);
  client.pipe(server).pipe(client);
});
const proxyPort = Number(trusted.port);
// IPv4 loopback; a browser that tries ::1 first for "localhost" falls back to it.
const proxyUp = () => listen(proxy, proxyPort, '127.0.0.1');
const proxyDown = () =>
  new Promise((ok) => {
    for (const s of sockets) s.destroy();
    sockets.clear();
    if (!proxy.listening) return ok();
    proxy.close(() => ok());
  });
await proxyUp();

// Another website, which also switches the proxy for the offline case.
const foreignServer = createHttpServer(async (req, res) => {
  if (req.url === '/__down') {
    await proxyDown();
    res.end('down');
    return;
  }
  if (req.url === '/__up') {
    if (!proxy.listening) await proxyUp();
    res.end('up');
    return;
  }
  res
    .writeHead(200, { 'content-type': 'text/html' })
    .end(
      '<!doctype html><html><head><title>Other site</title></head><body>Other site</body></html>',
    );
});
servers.push(foreignServer);
const foreign = `http://127.0.0.1:${await listen(foreignServer, 0)}`;

// What a browser gets from the website's server for the sign-in page (Google sign-in included).
const serverOffersGoogle = upstreamEnv
  ? /role="separator"><span>or<\/span>/.test(await (await fetch(`${upstream}/login`)).text())
  : false;

const packaged = process.argv.includes('--packaged');
let command;
let args;
if (packaged) {
  command = resolve(appDir, 'release', 'linux-unpacked', 'stockkart');
  if (!existsSync(command)) {
    console.error(`smoke: ${command} is missing; run electron-builder --linux --dir first`);
    process.exit(1);
  }
  args = ['--no-sandbox', '--disable-gpu'];
} else {
  command = require('electron');
  args = ['.', '--no-sandbox', '--disable-gpu'];
}

const child = spawn(command, args, {
  cwd: appDir,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    STOCKKART_SMOKE: outDir,
    STOCKKART_SMOKE_FOREIGN: foreign,
    ELECTRON_ENABLE_LOGGING: '0',
  },
});
let output = '';
child.stdout.on('data', (d) => (output += d));
child.stderr.on('data', (d) => (output += d));
const killer = setTimeout(() => child.kill('SIGKILL'), 240_000);
const status = await new Promise((ok) => child.on('exit', (code, signal) => ok(code ?? signal)));
clearTimeout(killer);
await proxyDown();
for (const s of servers) s.close();
if (status !== 0) {
  console.error(output);
  console.error(`smoke: the shell exited with ${status}`);
  process.exit(1);
}

const report = JSON.parse(readFileSync(resolve(outDir, 'smoke.json'), 'utf8'));
const origin = buildInfo.webOrigin;
const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};

const expectedBridgeKeys = [
  'checkForUpdates',
  'getInfo',
  'installUpdate',
  'onUpdateStatus',
  'openUpdateDownload',
  // Silent printing is offered on Windows only.
  ...(process.platform === 'win32' ? ['printing'] : []),
];

// 1. start
const { start, navigation, isolation, offline } = report;
check(start.url === `${origin}/login`, `first page is ${start.url}, expected ${origin}/login`);
check(start.windowTitle === 'StockKart', `window title is "${start.windowTitle}"`);
check(typeof start.buildSha === 'string' && start.buildSha.length > 0, 'build-sha meta missing');
check(
  JSON.stringify(start.bridgeKeys) === JSON.stringify(expectedBridgeKeys),
  `bridge exposes ${JSON.stringify(start.bridgeKeys)}, expected ${JSON.stringify(
    expectedBridgeKeys,
  )}`,
);
check(
  start.bridgeInfo?.version === pkg.version,
  `bridge getInfo answered ${JSON.stringify(start.bridgeInfo)}`,
);
check(start.hasNodeAccess === false, 'the page can reach Node (require/process)');
if (upstreamEnv) {
  // The website saw the bridge: getDevice() is the desktop one, so Google sign-in is not offered,
  // although the server rendered the browser version of the page (L5).
  check(serverOffersGoogle, 'the website server render has no Google sign-in to compare with');
  check(start.googleSignIn === false, 'the login page in the shell still offers Google sign-in');
}

// 2. navigation
check(
  navigation.afterForeign.startsWith(origin + '/'),
  `navigated to another origin: ${navigation.afterForeign}`,
);
check(
  navigation.afterHttps.startsWith(origin + '/'),
  `navigated to an https site in the window: ${navigation.afterHttps}`,
);
check(navigation.windowOpenReturnedNull, 'window.open returned a window');
check(navigation.windowsAfter === navigation.windowsBefore, 'a new window appeared');
check(
  JSON.stringify(navigation.external) ===
    JSON.stringify(['https://example.com/smoke-link', 'https://example.com/smoke-popup']),
  `opened in the default browser: ${JSON.stringify(
    navigation.external,
  )} (expected the two https links, not the http one)`,
);

// 3. bridge isolation
check(
  isolation.subframeBridge.startsWith('undefined/undefined/'),
  `foreign subframe sees ${isolation.subframeBridge}`,
);
check(
  isolation.foreignTop.url.startsWith(foreign),
  `foreign page did not load: ${isolation.foreignTop.url}`,
);
check(isolation.foreignTop.bridgeKeys.length === 0, 'a foreign page got the bridge');

// 4. offline
check(offline.shown.offlinePage, 'offline page did not show with the website down');
check(offline.shown.bodyText.includes("Can't reach StockKart"), 'offline page text missing');
check(offline.shown.bridgeKeys.length === 0, 'the offline page got the bridge');
check(offline.autoBackOk, 'the app did not come back by itself when the website returned');
check(offline.againShown, 'offline page did not show the second time');
check(
  offline.retryButtonOk && offline.retryButtonMs < 2500,
  `Retry did not bring the website back at once (${offline.retryButtonMs} ms)`,
);

console.log(
  `smoke: ${packaged ? 'packaged' : 'electron .'} shell trusting ${origin}, website ${
    upstreamEnv ? upstream : 'stand-in'
  }`,
);
console.log(
  `smoke: first screen ${start.url} in ${start.loadMs} ms: ${JSON.stringify(
    start.bodyText.slice(0, 120),
  )}`,
);
console.log(
  `smoke: bridge ${JSON.stringify(start.bridgeKeys)}, getInfo ${JSON.stringify(start.bridgeInfo)}`,
);
console.log(
  `smoke: external ${JSON.stringify(navigation.external)}; subframe ${isolation.subframeBridge}`,
);
console.log(
  `smoke: offline after ${offline.shownMs} ms, back by itself after ${offline.autoBackMs} ms, Retry ${offline.retryButtonMs} ms`,
);
if (failures.length) {
  for (const f of failures) console.error(`smoke: FAIL ${f}`);
  process.exit(1);
}
console.log(`smoke: ok (${outDir})`);

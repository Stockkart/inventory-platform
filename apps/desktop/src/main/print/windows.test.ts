import { spawn } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { createAsker, queryPrinters, queryPrinterState } from './windows';

/** A stand-in for PowerShell: echoes each line as JSON; "die" exits, "hang" never answers. */
const ECHO = `require('readline').createInterface({ input: process.stdin }).on('line', (l) => {
  if (l === 'die') process.exit(1);
  if (l === 'bad') console.log('');
  else if (l !== 'hang') console.log(JSON.stringify({ line: l }));
});`;
const start = () =>
  vi.fn(() => spawn(process.execPath, ['-e', ECHO], { stdio: ['pipe', 'pipe', 'ignore'] }));

describe('createAsker', () => {
  it('answers questions in order from one process', async () => {
    const begin = start();
    const ask = createAsker(begin);
    expect(await Promise.all([ask('a'), ask('bad'), ask('b')])).toEqual([
      { line: 'a' },
      null,
      { line: 'b' },
    ]);
    expect(await ask('c')).toEqual({ line: 'c' });
    expect(begin).toHaveBeenCalledTimes(1);
  });
  it('answers null when the process dies, then starts a new one', async () => {
    const begin = start();
    const ask = createAsker(begin);
    expect(await Promise.all([ask('die'), ask('a')])).toEqual([null, null]);
    expect(await ask('b')).toEqual({ line: 'b' });
    expect(begin).toHaveBeenCalledTimes(2);
  });
  it('gives up on a question that gets no answer, then starts a new process', async () => {
    const begin = start();
    const ask = createAsker(begin, 1500);
    expect(await ask('hang')).toBeNull();
    expect(await ask('a')).toEqual({ line: 'a' });
    expect(begin).toHaveBeenCalledTimes(2);
  });
  it('answers null when the program cannot start', async () => {
    const ask = createAsker(() => spawn('no-such-program', { stdio: ['pipe', 'pipe', 'ignore'] }));
    expect(await ask('a')).toBeNull();
  });
});

describe.runIf(process.platform === 'win32')('on Windows', () => {
  it('reads the printers and the state of one', { timeout: 60_000 }, async () => {
    const answer = await queryPrinters();
    const [first] = (Array.isArray(answer) ? answer : [answer]) as { Name: string }[];
    expect(first.Name).toEqual(expect.any(String));
    expect(await queryPrinterState(first.Name)).toMatchObject({
      printer: { WorkOffline: false },
      jobs: [],
    });
  });
});

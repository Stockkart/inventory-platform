/** Asks Windows about printers and jobs. Electron 45 reports neither a default nor a state. */
import { spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';

/**
 * Starting PowerShell takes a second or more on a shop PC and one print asks several questions, so
 * one PowerShell stays open and answers each line with one line of JSON. An empty line asks for the
 * printers; any other is a printer name, in base64 so it is never part of the script. It ends by
 * itself when the app does, because its input closes.
 */
const SCRIPT = `
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $answer = ''
  try {
    if ($line -eq '') {
      $answer = Get-CimInstance Win32_Printer | Select-Object Name,Default | ConvertTo-Json -Compress
    } else {
      $name = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line))
      $p = Get-CimInstance Win32_Printer | Where-Object { $_.Name -eq $name } | Select-Object WorkOffline,DetectedErrorState
      $j = @(Get-PrintJob -PrinterName $name -ErrorAction SilentlyContinue | Select-Object DocumentName)
      $answer = @{ printer = $p; jobs = $j } | ConvertTo-Json -Compress -Depth 4
    }
  } catch { }
  [Console]::Out.WriteLine($answer)
}`;

const startPowerShell = () =>
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], {
    stdio: ['pipe', 'pipe', 'ignore'],
    windowsHide: true,
  });

interface Session {
  write(line: string): void;
  waiting: ((answer: unknown) => void)[];
  close(): void;
}

function parse(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

/** One line in, one answer out, in order; null when there is no answer. Restarts after a failure. */
export function createAsker(start: () => ChildProcess, timeoutMs = 15_000) {
  let session: Session | null = null;

  const open = (): Session => {
    const child = start();
    const opened: Session = {
      write: (line) => child.stdin?.write(`${line}\n`),
      waiting: [],
      close: () => {
        if (session === opened) session = null;
        child.kill();
        for (const done of opened.waiting.splice(0)) done(null);
      },
    };
    if (child.stdout) {
      createInterface({ input: child.stdout }).on('line', (line) =>
        opened.waiting.shift()?.(parse(line)),
      );
    }
    child.stdin?.on('error', opened.close);
    child.on('error', opened.close);
    child.on('exit', opened.close);
    return opened;
  };

  return (line: string): Promise<unknown> =>
    new Promise((resolve) => {
      const current = (session ??= open());
      const timer = setTimeout(current.close, timeoutMs);
      current.waiting.push((answer) => {
        clearTimeout(timer);
        resolve(answer);
      });
      current.write(line);
    });
}

const ask = createAsker(startPowerShell);

export const queryPrinters = () => ask('');
export const queryPrinterState = (printer: string) =>
  ask(Buffer.from(printer, 'utf8').toString('base64'));

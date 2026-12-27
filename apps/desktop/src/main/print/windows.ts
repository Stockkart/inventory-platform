/** Asks Windows about printers and jobs. Electron 45 reports neither a default nor a state. */
import { execFile } from 'node:child_process';

const PRINTERS = `Get-CimInstance Win32_Printer | Select-Object Name,Default | ConvertTo-Json -Compress`;

// The printer name travels in an environment variable, never inside the script text.
const STATE = `
$p = Get-CimInstance Win32_Printer | Where-Object { $_.Name -eq $env:SK_PRINTER } | Select-Object WorkOffline,DetectedErrorState
$j = @(Get-PrintJob -PrinterName $env:SK_PRINTER -ErrorAction SilentlyContinue | Select-Object DocumentName)
@{ printer = $p; jobs = $j } | ConvertTo-Json -Compress -Depth 4`;

/** shortcut: one PowerShell start per question (about a second); keep one running if printing feels slow. */
function ask(script: string, printer = ''): Promise<unknown> {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { env: { ...process.env, SK_PRINTER: printer }, timeout: 15_000, windowsHide: true },
      (error, stdout) => {
        if (error) return resolve(null);
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve(null);
        }
      },
    );
  });
}

export const queryPrinters = () => ask(PRINTERS);
export const queryPrinterState = (printer: string) => ask(STATE, printer);

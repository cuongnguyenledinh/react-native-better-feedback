import type { FeedbackLogEntry, FeedbackLogLevel } from './types';

const MAX_MESSAGE = 1000;
const CONSOLE_LEVELS = ['log', 'info', 'warn', 'error', 'debug'] as const;

let entries: FeedbackLogEntry[] = [];
let maxEntries = 100;
let consoleUsers = 0;
const originals = new Map<string, (...args: unknown[]) => void>();
const wrappers = new Map<string, (...args: unknown[]) => void>();

function push(entry: FeedbackLogEntry) {
  entries.push(entry);
  if (entries.length > maxEntries) entries = entries.slice(-maxEntries);
}

function format(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function record(level: FeedbackLogLevel, args: unknown[]) {
  let message = args.map(format).join(' ');
  if (message.length > MAX_MESSAGE) message = `${message.slice(0, MAX_MESSAGE)}…`;
  push({ level, message, timestamp: new Date().toISOString() });
}

/**
 * Record a step the user took, such as a screen change or a tap. Breadcrumbs
 * are kept with the logs and sent with the next feedback. Works anywhere,
 * including outside React components.
 */
export function addBreadcrumb(message: string, data?: Record<string, unknown>): void {
  push({ level: 'breadcrumb', message, timestamp: new Date().toISOString(), data });
}

/** A copy of the recorded logs and breadcrumbs, oldest first. */
export function getLogs(): FeedbackLogEntry[] {
  return entries.slice();
}

/** Remove all recorded logs and breadcrumbs. */
export function clearLogs(): void {
  entries = [];
}

export function setMaxLogEntries(n: number): void {
  maxEntries = Math.max(1, Math.floor(n));
  if (entries.length > maxEntries) entries = entries.slice(-maxEntries);
}

/**
 * Start recording console output while still printing it. Returns a function
 * that stops recording. Wrappers stay in place if something else wrapped the
 * console after us; they just stop recording.
 */
export function captureConsole(): () => void {
  consoleUsers += 1;
  if (consoleUsers === 1) {
    const con = console as unknown as Record<string, (...args: unknown[]) => void>;
    for (const level of CONSOLE_LEVELS) {
      if (wrappers.has(level) && con[level] === wrappers.get(level)) continue;
      const original = con[level];
      if (typeof original !== 'function') continue;
      const wrapper = (...args: unknown[]) => {
        if (consoleUsers > 0) record(level, args);
        original.apply(console, args);
      };
      originals.set(level, original);
      wrappers.set(level, wrapper);
      con[level] = wrapper;
    }
  }
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    consoleUsers = Math.max(0, consoleUsers - 1);
    if (consoleUsers > 0) return;
    const con = console as unknown as Record<string, (...args: unknown[]) => void>;
    for (const level of CONSOLE_LEVELS) {
      const wrapper = wrappers.get(level);
      const original = originals.get(level);
      if (wrapper && original && con[level] === wrapper) {
        con[level] = original;
        wrappers.delete(level);
        originals.delete(level);
      }
    }
  };
}

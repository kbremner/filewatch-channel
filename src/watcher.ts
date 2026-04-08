import { stat, watch } from "node:fs/promises";
import { relative } from "node:path";
import { Debouncer } from "./debounce.js";
import { isIgnored } from "./file.js";

export function log(message: string): void {
  process.stderr.write(`[filewatch-channel] ${message}\n`);
}

export interface FileEvent {
  /** Base filename, e.g. "report.csv" */
  filename: string;
  /** Event type from fs.watch, e.g. "rename" or "change" */
  event: string;
  /** Path relative to cwd, e.g. "data/report.csv" */
  path: string;
}

export interface FileWatcherOptions {
  watchPaths: string[];
  cwd: string;
  debounceMs: number;
  onEvent: (event: FileEvent) => void;
}

export class FileWatcher {
  private debouncer: Debouncer;
  private abortController: AbortController | null = null;
  private watchPaths: string[];
  private cwd: string;
  private onEvent: FileWatcherOptions["onEvent"];

  constructor(opts: FileWatcherOptions) {
    this.debouncer = new Debouncer(opts.debounceMs);
    this.watchPaths = opts.watchPaths;
    this.cwd = opts.cwd;
    this.onEvent = opts.onEvent;
  }

  async start(): Promise<void> {
    this.abortController = new AbortController();

    for (const watchPath of this.watchPaths) {
      try {
        await stat(watchPath);
      } catch {
        log(`Warning: ${watchPath} does not exist, skipping`);
        continue;
      }

      const relBase = relative(this.cwd, watchPath);
      log(`Watching: ${relBase || "."}`);

      this.startWatcher(watchPath, relBase);
    }
  }

  private startWatcher(watchPath: string, relBase: string): void {
    const signal = this.abortController?.signal;
    if (!signal) return;

    (async () => {
      try {
        const watcher = watch(watchPath, { recursive: true, signal });
        for await (const event of watcher) {
          const filename = event.filename;
          if (!filename) continue;

          const relativePath =
            relBase === "" ? filename : `${relBase}/${filename}`;

          if (isIgnored(relativePath)) continue;

          this.debouncer.debounce(relativePath, () => {
            this.emitChange(relativePath, event.eventType);
          });
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        log(`Watcher error for ${relBase}: ${err}`);
      }
    })();
  }

  private emitChange(relativePath: string, eventType: string): void {
    const filename = relativePath.split("/").pop() ?? relativePath;

    this.onEvent({
      filename,
      event: eventType,
      path: relativePath,
    });

    log(`Emitted ${eventType}: ${relativePath}`);
  }

  async stop(): Promise<void> {
    this.abortController?.abort();
    this.debouncer.clear();
  }
}

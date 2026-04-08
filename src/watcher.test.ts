import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { type FileEvent, FileWatcher } from "./watcher.js";

describe("FileWatcher integration", () => {
  let tempDir: string;

  before(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "filewatch-integration-"));
  });

  after(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  function createWatcher(opts?: { watchPaths?: string[] }) {
    const events: FileEvent[] = [];
    const watcher = new FileWatcher({
      watchPaths: opts?.watchPaths ?? [tempDir],
      cwd: tempDir,
      debounceMs: 50,
      onEvent: (event) => {
        events.push(event);
      },
    });
    return { watcher, events };
  }

  it("captures file change events", async () => {
    const { watcher, events } = createWatcher();
    await watcher.start();

    await writeFile(join(tempDir, "test.txt"), "hello from test");
    await new Promise((r) => setTimeout(r, 500));
    await watcher.stop();

    const n = events.find((e) => e.filename === "test.txt");
    assert.ok(n, "should have an event for test.txt");
    assert.equal(n.filename, "test.txt");
    assert.equal(n.path, "test.txt");
    assert.ok(n.event, "should have an event type");
  });

  it("ignores dotfiles in watched directories", async () => {
    const { watcher, events } = createWatcher();
    await watcher.start();

    await writeFile(join(tempDir, ".hidden"), "secret");
    await new Promise((r) => setTimeout(r, 300));
    await watcher.stop();

    const hidden = events.find((e) => e.filename === ".hidden");
    assert.equal(hidden, undefined, "should not emit events for dotfiles");
  });

  it("skips non-existent watch paths gracefully", async () => {
    const { watcher } = createWatcher({
      watchPaths: [join(tempDir, "does-not-exist")],
    });

    await watcher.start();
    await watcher.stop();
  });

  it("watches subdirectories", async () => {
    const subDir = join(tempDir, "sub");
    await mkdir(subDir, { recursive: true });

    const { watcher, events } = createWatcher();
    await watcher.start();

    await writeFile(join(subDir, "nested.txt"), "nested content");
    await new Promise((r) => setTimeout(r, 500));
    await watcher.stop();

    const n = events.find((e) => e.filename === "nested.txt");
    assert.ok(n, "should detect changes in subdirectories");
    assert.equal(n.path, "sub/nested.txt");
  });
});

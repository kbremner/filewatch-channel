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

  it("captures file change events", async () => {
    const events: FileEvent[] = [];
    const watcher = new FileWatcher({
      watchPaths: [tempDir],
      cwd: tempDir,
      debounceMs: 50,
      onEvent: (meta) => {
        events.push(meta);
      },
    });

    await watcher.start();

    await writeFile(join(tempDir, "test.txt"), "hello from test");

    // Wait for debounce + fs.watch latency
    await new Promise((r) => setTimeout(r, 500));

    await watcher.stop();

    assert.ok(events.length > 0, "should have received at least one event");
    const n = events.find((e) => e.filename === "test.txt");
    assert.ok(n, "should have an event for test.txt");
    assert.equal(n.filename, "test.txt");
    assert.equal(n.path, "test.txt");
    assert.ok(n.event, "should have an event type");
  });

  it("ignores dotfiles in watched directories", async () => {
    const events: FileEvent[] = [];
    const watcher = new FileWatcher({
      watchPaths: [tempDir],
      cwd: tempDir,
      debounceMs: 50,
      onEvent: (meta) => {
        events.push(meta);
      },
    });

    await watcher.start();

    events.length = 0;

    await writeFile(join(tempDir, ".hidden"), "secret");

    await new Promise((r) => setTimeout(r, 300));
    await watcher.stop();

    const hidden = events.find((e) => e.filename === ".hidden");
    assert.equal(hidden, undefined, "should not emit events for dotfiles");
  });

  it("skips non-existent watch paths gracefully", async () => {
    const watcher = new FileWatcher({
      watchPaths: [join(tempDir, "does-not-exist")],
      cwd: tempDir,
      debounceMs: 50,
      onEvent: () => {},
    });

    // Should not throw
    await watcher.start();
    await watcher.stop();
  });

  it("watches subdirectories", async () => {
    const subDir = join(tempDir, "sub");
    await mkdir(subDir, { recursive: true });

    const events: FileEvent[] = [];
    const watcher = new FileWatcher({
      watchPaths: [tempDir],
      cwd: tempDir,
      debounceMs: 50,
      onEvent: (meta) => {
        events.push(meta);
      },
    });

    await watcher.start();

    await writeFile(join(subDir, "nested.txt"), "nested content");

    await new Promise((r) => setTimeout(r, 500));
    await watcher.stop();

    const n = events.find((e) => e.filename === "nested.txt");
    assert.ok(n, "should detect changes in subdirectories");
    assert.equal(n.path, "sub/nested.txt");
  });
});

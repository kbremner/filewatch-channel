#!/usr/bin/env node
import { resolve } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { FileWatcher, log } from "./watcher.js";

const DEBOUNCE_MS = 500;

const watchPaths = process.argv.slice(2);

if (watchPaths.length === 0) {
  log("Usage: filewatch-channel <path> [path...]");
  log("No watch paths provided. Exiting.");
  process.exit(1);
}

const cwd = process.cwd();
const resolvedPaths = watchPaths.map((p) => resolve(cwd, p));

const mcp = new McpServer(
  { name: "filewatch", version: "0.1.0" },
  {
    capabilities: {
      experimental: { "claude/channel": {} },
    },
    instructions: [
      'File change events arrive as <channel source="filewatch" filename="..." event="..." path="...">.',
      "Each event indicates a file was created, modified, or deleted in a watched directory.",
      "The path attribute is relative to the working directory — use the Read tool to inspect file contents if needed.",
      "This is a one-way channel: read the events and act on them (e.g. process data, commit results, notify the user).",
      "No reply is expected or possible.",
    ].join(" "),
  },
);

await mcp.connect(new StdioServerTransport());

const watcher = new FileWatcher({
  watchPaths: resolvedPaths,
  cwd,
  debounceMs: DEBOUNCE_MS,
  onEvent: async (event) => {
    try {
      await mcp.server.notification({
        method: "notifications/claude/channel",
        params: {
          content: `File ${event.event}: ${event.path}`,
          meta: event,
        },
      });
    } catch (err) {
      log(`Failed to emit notification: ${err}`);
    }
  },
});

await watcher.start();
log("Filewatch channel started");

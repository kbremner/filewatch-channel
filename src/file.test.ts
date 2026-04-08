import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isIgnored } from "./file.js";

describe("isIgnored", () => {
  it("ignores .git directories", () => {
    assert.equal(isIgnored(".git/config"), true);
    assert.equal(isIgnored("src/.git/objects/abc"), true);
  });

  it("ignores node_modules", () => {
    assert.equal(isIgnored("node_modules/foo/index.js"), true);
    assert.equal(isIgnored("src/node_modules/bar.js"), true);
  });

  it("ignores dotfiles", () => {
    assert.equal(isIgnored(".DS_Store"), true);
    assert.equal(isIgnored(".env"), true);
    assert.equal(isIgnored(".env.local"), true);
    assert.equal(isIgnored("src/.eslintrc.js"), true);
    assert.equal(isIgnored(".hidden/file.txt"), true);
  });

  it("allows normal files", () => {
    assert.equal(isIgnored("src/index.ts"), false);
    assert.equal(isIgnored("data/report.csv"), false);
    assert.equal(isIgnored("README.md"), false);
  });

  it("allows files in current directory marker", () => {
    assert.equal(isIgnored("./src/index.ts"), false);
  });
});

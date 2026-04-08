import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Debouncer } from "./debounce.js";

describe("Debouncer", () => {
  it("fires callback after delay", async () => {
    const debouncer = new Debouncer(50);
    let fired = 0;
    debouncer.debounce("key", () => {
      fired++;
    });
    assert.equal(fired, 0);
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(fired, 1);
  });

  it("coalesces rapid calls to the same key", async () => {
    const debouncer = new Debouncer(50);
    let fired = 0;
    debouncer.debounce("key", () => {
      fired++;
    });
    debouncer.debounce("key", () => {
      fired++;
    });
    debouncer.debounce("key", () => {
      fired++;
    });
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(fired, 1, "should only fire once after debounce window");
  });

  it("fires independently for different keys", async () => {
    const debouncer = new Debouncer(50);
    const results: string[] = [];
    debouncer.debounce("a", () => {
      results.push("a");
    });
    debouncer.debounce("b", () => {
      results.push("b");
    });
    await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual(results.sort(), ["a", "b"]);
  });
});

import { expect, test } from "vitest";

// Temporary: proves CI blocks a PR with a failing test (001 T027). Never merged.
test("fails on purpose", () => {
    expect(1).toBe(2);
});

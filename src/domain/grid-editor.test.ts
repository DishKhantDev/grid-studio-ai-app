import { describe, expect, it } from "vitest";

import { lockConflict, moveWithinGroup, resequence, tileUpdateSchema } from "./grid-editor";

const tiles = [
  { id: "a", sequence: 1, isPinned: false },
  { id: "b", sequence: 2, isPinned: true },
  { id: "c", sequence: 3, isPinned: false },
  { id: "d", sequence: 4, isPinned: false },
];

describe("resequence", () => {
  it("reuses each group's own sequence numbers, newest at the top left", () => {
    // Profile order now: b (pinned), d, c, a. Move a to the top of the unpinned group.
    const result = resequence(tiles, ["b", "a", "d", "c"]);
    expect(Object.fromEntries(result!)).toEqual({ b: 2, a: 4, d: 3, c: 1 });
  });

  it("refuses orders that move a post across the pinned group or drop a post", () => {
    expect(resequence(tiles, ["a", "b", "d", "c"])).toBeNull();
    expect(resequence(tiles, ["b", "d", "c"])).toBeNull();
    expect(resequence(tiles, ["b", "d", "c", "x"])).toBeNull();
    expect(resequence(tiles, ["b", "d", "d", "a"])).toBeNull();
  });
});

describe("moveWithinGroup", () => {
  const ordered = [
    { id: "b", isPinned: true },
    { id: "d", isPinned: false },
    { id: "c", isPinned: false },
  ];

  it("swaps with the neighbour in the same group", () => {
    expect(moveWithinGroup(ordered, "c", -1)?.map((item) => item.id)).toEqual(["b", "c", "d"]);
  });

  it("stops at the edge of a group", () => {
    expect(moveWithinGroup(ordered, "d", -1)).toBeNull();
    expect(moveWithinGroup(ordered, "c", 1)).toBeNull();
  });
});

describe("lockConflict", () => {
  const unlocked = { isLocked: false, lockedAttributes: [] };

  it("blocks changes to a locked post unless it is unlocked in the same request", () => {
    const locked = { isLocked: true, lockedAttributes: [] };
    expect(lockConflict(locked, { headline: "New" })).toMatch(/locked/);
    expect(lockConflict(locked, { isLocked: false, headline: "New" })).toBeNull();
    expect(lockConflict(locked, { isLocked: false })).toBeNull();
  });

  it("blocks only the fields of a locked part", () => {
    const colourLocked = { isLocked: false, lockedAttributes: ["colour" as const] };
    expect(lockConflict(colourLocked, { backgroundHex: "#FFFFFF" })).toMatch(/locked/);
    expect(lockConflict(colourLocked, { headline: "New" })).toBeNull();
    expect(lockConflict(unlocked, { backgroundHex: "#FFFFFF" })).toBeNull();
  });
});

describe("tileUpdateSchema", () => {
  it("clears empty text and upper-cases colours", () => {
    expect(tileUpdateSchema.parse({ headline: "  ", backgroundHex: "#a1b2c3" })).toEqual({
      headline: null,
      backgroundHex: "#A1B2C3",
    });
  });
});

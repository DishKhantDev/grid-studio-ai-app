import { describe, expect, it } from "vitest";

import {
  lockConflict,
  moveWithinGroup,
  picturedChanged,
  resequence,
  tileUpdateSchema,
} from "./grid-editor";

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

  it("keeps a finished AI picture when its background is locked", () => {
    const tile = { isLocked: false, lockedAttributes: ["background" as const] };
    const finished = { ...tile, aiImageComplete: true };
    expect(lockConflict(finished, { headline: "New" })).toMatch(/AI image/);
    expect(lockConflict(finished, { assetIds: [] })).toMatch(/AI image/);
    expect(lockConflict(finished, { topic: "New" })).toBeNull();
    expect(lockConflict(tile, { headline: "New" })).toBeNull();
  });
});

describe("picturedChanged", () => {
  const post = { visualBrief: { headline: "Pure gold" }, assetIds: ["a", "b"] };

  it("is true only when the headline or products differ", () => {
    expect(picturedChanged(post, { ...post, assetIds: ["b", "a"] })).toBe(false);
    expect(picturedChanged(post, { ...post, visualBrief: { headline: "Pure gold " } })).toBe(false);
    expect(picturedChanged(post, { ...post, visualBrief: { headline: "Gold" } })).toBe(true);
    expect(picturedChanged(post, { ...post, visualBrief: null })).toBe(true);
    expect(picturedChanged(post, { ...post, assetIds: ["a"] })).toBe(true);
  });

  it("ignores words the app writes on the picture", () => {
    const wordless = { ...post, aiImageNeedsText: true };
    expect(picturedChanged(wordless, { ...post, visualBrief: { headline: "Gold" } })).toBe(false);
    expect(picturedChanged(wordless, { ...post, assetIds: ["a"] })).toBe(true);
    const finished = {
      isLocked: false,
      lockedAttributes: ["background" as const],
      aiImageComplete: true,
      aiImageNeedsText: true,
    };
    expect(lockConflict(finished, { headline: "New" })).toBeNull();
    expect(lockConflict(finished, { assetIds: [] })).toMatch(/AI image/);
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

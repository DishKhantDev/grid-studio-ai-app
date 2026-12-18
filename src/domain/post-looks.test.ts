import { describe, expect, it } from "vitest";

import {
  blockColours,
  GRID_LAYOUTS,
  gridRhythm,
  lookOf,
  POST_LOOKS,
  slotColours,
} from "./post-looks";

const isColourBlock = (look: string) => look === "poster" || look === "studio";

describe("gridRhythm", () => {
  it("lays photos and colour blocks out as a checkerboard on the profile", () => {
    for (const count of [3, 6, 9, 12]) {
      // The profile shows the newest slot first.
      const shown = gridRhythm(count).reverse();
      shown.forEach((look, position) => {
        if (position % 3 !== 2 && position + 1 < count) {
          expect(isColourBlock(shown[position + 1]!)).not.toBe(isColourBlock(look));
        }
        if (position + 3 < count) {
          expect(isColourBlock(shown[position + 3]!)).not.toBe(isColourBlock(look));
        }
      });
    }
  });

  it("uses every look across nine posts, with words on only some", () => {
    const looks = gridRhythm(9);
    expect(new Set(looks)).toEqual(new Set(Object.keys(POST_LOOKS)));
    expect(looks.filter((look) => POST_LOOKS[look].words)).toHaveLength(4);
  });
});

describe("grid layouts", () => {
  const blocksAt = (layout: (typeof GRID_LAYOUTS)[number]) =>
    gridRhythm(9, layout)
      .reverse()
      .flatMap((look, position) => (isColourBlock(look) ? [position] : []));

  it("puts the blocks of colour where the layout says", () => {
    expect(blocksAt("checkerboard")).toEqual([1, 3, 5, 7]);
    expect(blocksAt("centre-column")).toEqual([1, 4, 7]);
    expect(blocksAt("diagonal")).toEqual([0, 4, 8]);
  });

  it("never stacks the same kind of photo, in any layout", () => {
    for (const layout of GRID_LAYOUTS) {
      const shown = gridRhythm(12, layout).reverse();
      shown.forEach((look, position) => {
        if (isColourBlock(look)) return;
        expect(shown[position + 3]).not.toBe(look);
        if (position % 3 !== 2) expect(shown[position + 1]).not.toBe(look);
      });
    }
  });
});

describe("lookOf", () => {
  it("reads each look back from the tags it saves", () => {
    for (const [look, spec] of Object.entries(POST_LOOKS)) {
      expect(lookOf(spec.tags)).toBe(look);
    }
  });
});

describe("slotColours", () => {
  it("colours only the block posts, taking turns through the strong colours", () => {
    const rhythm = gridRhythm(9);
    const colours = slotColours(rhythm, ["#F5EFE6", "#3B1F3A", "#B4553A"]);
    rhythm.forEach((look, index) => {
      expect(colours[index] !== null).toBe(isColourBlock(look));
    });
    expect([...new Set(colours.filter(Boolean))].sort()).toEqual(["#3B1F3A", "#B4553A"]);
  });

  it("keeps pale colours only when there is nothing stronger", () => {
    expect(blockColours(["#FFFFFF", "#F5EFE6"])).toEqual(["#FFFFFF", "#F5EFE6"]);
  });
});

import { describe, expect, it } from "vitest";

import {
  gridCreateSchema,
  monthOptions,
  monthRange,
  postMix,
  rowSuggestions,
  spreadPostTypes,
  titleFromBrief,
} from "./grids";

describe("postMix", () => {
  it("keeps every post static unless a mix is asked for", () => {
    expect(postMix(9, false)).toEqual({ static: 9, carousel: 0, reel: 0 });
  });

  it("mixes in about a fifth each of carousels and reels, at least one of each", () => {
    expect(postMix(3, true)).toEqual({ static: 1, carousel: 1, reel: 1 });
    expect(postMix(9, true)).toEqual({ static: 5, carousel: 2, reel: 2 });
    expect(postMix(12, true)).toEqual({ static: 8, carousel: 2, reel: 2 });
  });
});

describe("titleFromBrief", () => {
  it("takes the first phrase of the brief, capitalised and kept short", () => {
    expect(titleFromBrief("diwali gift boxes. warm, festive, 20% off", "2026-11")).toBe(
      "Diwali gift boxes",
    );
    expect(
      titleFromBrief(
        "A monsoon collection launch for young professionals who commute by train every day",
        "2026-07",
      ),
    ).toBe("A monsoon collection launch for young");
  });

  it("falls back to the month when there is no brief", () => {
    expect(titleFromBrief("   ", "2026-11")).toBe("November 2026 grid");
  });
});

describe("spreadPostTypes", () => {
  it("keeps the counts and spreads the smaller types out", () => {
    const order = spreadPostTypes({ static: 5, carousel: 2, reel: 2 });
    expect(order).toHaveLength(9);
    expect(order.filter((type) => type === "reel")).toHaveLength(2);
    // No two reels or carousels next to each other.
    for (let i = 1; i < order.length; i++) {
      if (order[i] !== "static") expect(order[i - 1]).not.toBe(order[i]);
    }
  });

  it("handles a single type and an empty plan", () => {
    expect(spreadPostTypes({ static: 0, carousel: 0, reel: 3 })).toEqual(["reel", "reel", "reel"]);
    expect(spreadPostTypes({ static: 0, carousel: 0, reel: 0 })).toEqual([]);
  });
});

describe("rowSuggestions", () => {
  it("offers to add or remove static posts to fill the top row", () => {
    expect(rowSuggestions({ static: 5, carousel: 2, reel: 1 }).map((s) => s.label)).toEqual([
      "Add 1 static post",
      "Remove 2 static posts",
    ]);
  });

  it("has nothing to suggest for full rows", () => {
    expect(rowSuggestions({ static: 6, carousel: 3, reel: 3 })).toEqual([]);
  });

  it("doesn't suggest removing posts that aren't there", () => {
    expect(rowSuggestions({ static: 0, carousel: 2, reel: 2 }).map((s) => s.label)).toEqual([
      "Add 2 static posts",
    ]);
  });
});

describe("months", () => {
  it("knows month lengths, including leap years", () => {
    expect(monthRange("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
    expect(monthRange("2027-12")).toEqual({ start: "2027-12-01", end: "2027-12-31" });
  });

  it("lists this month and the next five across a year end", () => {
    expect(monthOptions(new Date("2026-11-15T00:00:00Z"))).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
      "2027-04",
    ]);
  });
});

describe("gridCreateSchema", () => {
  const valid = {
    brandId: "b1",
    title: " January ",
    month: "2027-01",
    planningMode: "explore",
    counts: { static: 3, carousel: 0, reel: 0 },
    pinnedCount: 0,
    pillars: [],
    topics: [],
    campaignDate: "",
  } as const;

  it("trims text and treats empty optional fields as not set", () => {
    const parsed = gridCreateSchema.parse(valid);
    expect(parsed).toMatchObject({ title: "January", campaignDate: null, campaignName: null });
  });

  it("caps the grid size", () => {
    const result = gridCreateSchema.safeParse({
      ...valid,
      counts: { static: 30, carousel: 7, reel: 0 },
    });
    expect(result.success).toBe(false);
  });
});

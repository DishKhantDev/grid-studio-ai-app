import { describe, expect, it } from "vitest";

import { displayOrder, isDarkBackground, logoBand, logoPositionClasses } from "./layout";

describe("displayOrder", () => {
  it("puts pinned posts first, then the newest at the top left", () => {
    const tiles = [1, 2, 3, 4, 5].map((sequence) => ({ sequence, isPinned: sequence === 2 }));
    expect(displayOrder(tiles).map((tile) => tile.sequence)).toEqual([2, 5, 4, 3, 1]);
  });
});

describe("isDarkBackground", () => {
  it("chooses light text on dark colours and dark text on light ones", () => {
    expect(isDarkBackground("#3F5E2A")).toBe(true);
    expect(isDarkBackground("#F3EBDD")).toBe(false);
    expect(isDarkBackground("#D99A1E")).toBe(false);
  });

  it("treats missing or invalid colours as light", () => {
    expect(isDarkBackground(undefined)).toBe(false);
    expect(isDarkBackground("navy")).toBe(false);
  });
});

describe("logo placement", () => {
  it("maps the nine spots to positions", () => {
    expect(logoPositionClasses("bottom-right")).toBe("bottom-[5%] right-[5%]");
    expect(logoPositionClasses("center")).toContain("-translate-y-1/2");
    expect(logoBand("top-center")).toBe("top");
    expect(logoBand("middle-left")).toBe("middle");
  });
});

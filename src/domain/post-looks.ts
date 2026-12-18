/**
 * The looks and layouts that make posts read as one designed Instagram grid instead of
 * similar photos. Each idea picks a layout, which says where the blocks of solid colour sit
 * among the photographs. Pure code, shared by planning, the built-in template and the picture
 * prompt.
 */
import { luminance } from "./tile-layout";

export type PostLook = "hero" | "moment" | "detail" | "flatlay" | "poster" | "studio";

export const GRID_LAYOUTS = ["checkerboard", "centre-column", "diagonal"] as const;
export type GridLayout = (typeof GRID_LAYOUTS)[number];

export const GRID_LAYOUT_LABELS: Record<GridLayout, string> = {
  checkerboard: "Checkerboard",
  "centre-column": "Centre column",
  diagonal: "Diagonal",
};

/** Told to the planner: what each layout looks like on the profile. */
export const GRID_LAYOUT_BRIEFS: Record<GridLayout, string> = {
  checkerboard:
    "photographs and blocks of colour take turns in every direction; lively and graphic",
  "centre-column":
    "the middle column is blocks of colour between two columns of photographs; calm, ordered, good for a series",
  diagonal:
    "one block of colour in each row, stepping across, among mostly photographs; rich and photographic",
};

/** Whether the post at this profile position (0 is the top left) is a block of colour. */
function isColourBlock(layout: GridLayout, position: number): boolean {
  if (layout === "centre-column") return position % 3 === 1;
  if (layout === "diagonal") return position % 3 === Math.floor(position / 3) % 3;
  // Three columns is an odd number, so alternating through the grid gives a checkerboard.
  return position % 2 === 1;
}

type LookSpec = {
  /** Saved on the post, so it keeps its look when it is redrawn or edited. */
  tags: {
    composition: string;
    background: string;
    layout: string;
    density: string;
    visualRole: string;
  };
  /** Whether the post carries a headline. Not every post should. */
  words: boolean;
  /** Whether the post shows one of the brand's products, when it has any. */
  product: boolean;
  /** Told to the planner for this slot. */
  brief: string;
};

export const POST_LOOKS: Record<PostLook, LookSpec> = {
  hero: {
    tags: {
      composition: "centred",
      background: "ai-image",
      layout: "single-image",
      density: "light",
      visualRole: "hero",
    },
    words: true,
    product: true,
    brief:
      "Hero photo: one subject (the product, or for a service the person or object at the heart of it), large and centred, eye level, in a styled setting with calm space for a short headline.",
  },
  moment: {
    tags: {
      composition: "full-bleed",
      background: "photo",
      layout: "single-image",
      density: "medium",
      visualRole: "support",
    },
    words: false,
    product: true,
    brief:
      "A lived moment: the product or service in real use, in an evening room or at a window, darker and warmer than the other posts, people welcome. No headline.",
  },
  detail: {
    tags: {
      composition: "close-up",
      background: "ai-image",
      layout: "single-image",
      density: "light",
      visualRole: "support",
    },
    words: false,
    product: false,
    brief:
      "Extreme close-up: one texture, ingredient or detail of the work fills the whole frame, shallow focus. No headline, no packaging.",
  },
  flatlay: {
    tags: {
      composition: "full-bleed",
      background: "texture",
      layout: "collage",
      density: "busy",
      visualRole: "support",
    },
    words: false,
    product: false,
    brief:
      "Flat lay from straight above: the ingredients, tools or things the work is done with, arranged in a deliberate pattern across the whole frame, on a surface unlike the other posts. No headline, no packaging.",
  },
  poster: {
    tags: {
      composition: "text-led",
      background: "solid",
      layout: "typographic",
      density: "light",
      visualRole: "breather",
    },
    words: true,
    product: false,
    brief:
      "Type poster: a flat block of brand colour, a very large headline and one small simple illustration of the idea. No photograph.",
  },
  studio: {
    tags: {
      composition: "centred",
      background: "solid",
      layout: "single-image",
      density: "light",
      visualRole: "hero",
    },
    words: false,
    product: true,
    brief:
      "Subject on colour: one clear subject on a seamless sweep of solid brand colour with a crisp shadow. It is the product, or for a business without products one person or object from the service, named in the summary. Nothing else in frame. No headline.",
  },
};

/** The look a post has, read from its tags, so edits to its composition are followed. */
export function lookOf(tags: Partial<Record<string, string>>): PostLook {
  if (tags.composition === "text-led") return "poster";
  if (tags.composition === "close-up") return "detail";
  if (tags.background === "solid" || tags.background === "gradient") return "studio";
  if (tags.layout === "collage") return "flatlay";
  if (tags.composition === "full-bleed") return "moment";
  return "hero";
}

/** Whether a post is mostly one solid colour, so words go straight on it without a fade. */
export function isColourLook(tags: Partial<Record<string, string>>): boolean {
  const look = lookOf(tags);
  return look === "poster" || look === "studio";
}

const PHOTO_CYCLE = ["hero", "moment", "detail", "flatlay"] as const;
const COLOUR_CYCLE = ["poster", "studio"] as const;

/**
 * The look of each publishing slot (index 0 is published first). The profile shows the newest
 * post at the top left, so the layout is filled from the last slot backwards. Photo looks and
 * colour looks each take turns in their own order.
 */
export function gridRhythm(count: number, layout: GridLayout = "checkerboard"): PostLook[] {
  const looks: PostLook[] = [];
  let photos = 0;
  let blocks = 0;
  for (let position = 0; position < count; position++) {
    looks[count - 1 - position] = isColourBlock(layout, position)
      ? COLOUR_CYCLE[blocks++ % COLOUR_CYCLE.length]!
      : PHOTO_CYCLE[photos++ % PHOTO_CYCLE.length]!;
  }
  return looks;
}

/**
 * The same pattern for posts the app draws itself. Without AI there is no close-up or flat
 * lay to show, only an empty square, so those slots show a product.
 */
export function templateRhythm(count: number, layout?: GridLayout): PostLook[] {
  return gridRhythm(count, layout).map((look) =>
    look === "detail" ? "hero" : look === "flatlay" ? "moment" : look,
  );
}

/** What a photo slot shows behind its product before it has a picture: a quiet colour. */
export function quietColour(hexes: string[], index = 0): string {
  const quiet = hexes.filter((hex) => luminance(hex) >= 0.55);
  return quiet.length > 0 ? quiet[index % quiet.length]! : "#FFFFFF";
}

/** The idea's colours that are strong enough to fill a whole post; else all of them. */
export function blockColours(hexes: string[]): string[] {
  const strong = hexes.filter((hex) => luminance(hex) < 0.55);
  return strong.length > 0 ? strong : hexes;
}

/**
 * The colour of each slot that is a block of colour (null for photo slots). They take turns
 * through the strong colours, in the order the profile shows them.
 */
export function slotColours(rhythm: PostLook[], hexes: string[]): (string | null)[] {
  const blocks = blockColours(hexes);
  const colours: (string | null)[] = rhythm.map(() => null);
  let used = 0;
  for (let index = rhythm.length - 1; index >= 0; index--) {
    const look = rhythm[index]!;
    if (look !== "poster" && look !== "studio") continue;
    colours[index] = blocks.length > 0 ? blocks[used++ % blocks.length]! : null;
  }
  return colours;
}

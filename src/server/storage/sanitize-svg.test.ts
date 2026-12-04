// @vitest-environment node
import { describe, expect, it } from "vitest";

import { sanitizeSvg } from "./sanitize-svg";

const encode = (text: string) => new TextEncoder().encode(text);
const decode = (bytes: Uint8Array | null) => (bytes ? new TextDecoder().decode(bytes) : null);

describe("sanitizeSvg", () => {
  it("removes scripts, event handlers and foreign content but keeps shapes", async () => {
    const result = decode(
      await sanitizeSvg(
        encode(
          `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">
            <script>alert(2)</script>
            <defs><linearGradient id="g"><stop offset="0" stop-color="#1E4A38"/></linearGradient></defs>
            <rect width="10" height="10" fill="url(#g)"/>
            <foreignObject><div>hidden</div></foreignObject>
          </svg>`,
        ),
      ),
    );
    expect(result).toContain("<rect");
    expect(result).toContain("linearGradient");
    expect(result).not.toMatch(/script|onload|foreignObject|hidden/i);
  });

  it("returns null when no SVG is left", async () => {
    expect(await sanitizeSvg(encode("<script>alert(1)</script>"))).toBeNull();
  });
});

# 0001 · Rendering exports with Gujarati and Hindi text

- Status: tested in Phase 0; final choice is made when export is built
- Date: 2026-12-03

## Question

Exports (grid PNG, post PNGs, review PDF) must draw Gujarati and Hindi correctly: conjuncts
(ત્ર, દ્ધ, क्ष), reph (ર્ગ, र्द), the i-matra placed before its letter (િ, ि) and candrabindu (ँ).
Many renderers get these wrong. Brand fonts are turned into images of text (Q21), so the
renderer must also accept an uploaded font file.

## Test

The same three lines (Gujarati, Hindi, English) were rendered with the Nirmala UI font by:

| Tool                       | Output | Shaping looks right | Notes                                                   |
| -------------------------- | ------ | ------------------- | ------------------------------------------------------- |
| Satori (used by `next/og`) | PNG    | Yes                 | Takes font files as buffers, no system fonts needed     |
| sharp (librsvg, Pango)     | PNG    | Yes                 | Needs system fonts or `fontfile`; fontconfig on Linux   |
| @react-pdf/renderer 4.9    | PDF    | Yes, visually       | Hidden text layer is wrong: copied text drops conjuncts |

Example of the PDF text layer problem: "हार्दिक" copies out as "हािदरक".

## Recommendation

- PNG exports: Satori with the brand's font files passed in, then PNG. It runs on Vercel
  without system fonts, which suits serverless.
- PDF review deck: @react-pdf/renderer for layout and sharp vector text, accepting that
  copy and search inside the PDF are unreliable for Gujarati and Hindi. Captions are copied
  from the app, not the PDF.

## Still to check when export is built

- Repeat the test on Linux (Vercel) with the bundled Noto Sans Gujarati and Noto Sans
  Devanagari fonts, and with an uploaded brand font.
- Long text wrapping and line breaks in both scripts.

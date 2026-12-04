# 0001 · Rendering exports with Gujarati and Hindi text

- Status: decided in Phase 4 (export)
- Date: 2026-12-03, updated 2026-12-04

## Question

Exports (grid PNG, post PNGs, review PDF) must draw Gujarati and Hindi correctly: conjuncts
(ત્ર, દ્ધ, क्ष), reph (ર્ગ, र्द), the i-matra placed before its letter (િ, ि) and candrabindu (ँ).
Many renderers get these wrong. Brand fonts are turned into images of text (Q21), so the
renderer must also accept an uploaded font file.

## Test

The same three lines (Gujarati, Hindi, English) were rendered with the Nirmala UI font by:

| Tool                       | Output | Shaping looks right | Notes                                                   |
| -------------------------- | ------ | ------------------- | ------------------------------------------------------- |
| Satori (used by `next/og`) | PNG    | No, see below       | Takes font files as buffers, no system fonts needed     |
| sharp (Pango, HarfBuzz)    | PNG    | Yes                 | Needs system fonts or `fontfile`; fontconfig on Linux   |
| @react-pdf/renderer 4.9    | PDF    | Yes, visually       | Hidden text layer is wrong: copied text drops conjuncts |

The Phase 0 test looked right with Satori. In Phase 4, real headlines with the bundled Noto
Sans Gujarati showed Satori breaking conjuncts (શુદ્ધ drew as separate letters with a visible
virama). sharp drew the same headlines correctly.

Example of the PDF text layer problem: "हार्दिक" copies out as "हािदरक".

## Decision

- Post and grid images: sharp. Text is drawn with Pango markup and composited onto the
  tile, in `src/server/export/render.ts`.
- PDF brief: @react-pdf/renderer, with post thumbnails drawn by sharp. Copy and search inside
  the PDF are unreliable for Gujarati and Hindi; captions are copied from the app, not the PDF.
- Fonts come from the @fontsource packages (Instrument Sans, Noto Sans Gujarati, Noto Sans
  Devanagari, weights 400 and 700). They are traced into the serverless bundle through
  `outputFileTracingIncludes` in `next.config.ts`.
- Exports carry no Digieagle branding (Q22).

## Things that are easy to get wrong

These are handled in `src/server/export/fonts.ts`:

- sharp's `fontfile` option ignores WOFF and WOFF2. The @fontsource WOFF files are converted
  to TrueType (`woffToSfnt`) and written to the temp folder, the only writable place on Vercel.
- sharp silently skips a font file whose path has a space (seen on Windows under
  `C:\Users\First Last`), so the folder is chosen to avoid one.
- Fonts are registered once per process by drawing one letter with each `fontfile`; later
  calls find the family by name.
- Font files are named by a hash of their contents and written once, because Windows refuses
  to overwrite a file sharp has open (this happened on hot reload in development).
- To check the fonts loaded, compare "Instrument Sans" drawn before and after registering.
  Comparing with a family that doesn't exist won't work: once app fonts are added, the
  fallback for an unknown family can be one of them. libvips also caches identical calls, so
  the two drawings must differ in their arguments (the second wraps the text in `<span>`).
- react-pdf reads the WOFF files directly, so the PDF needs no conversion.

## Brand fonts (Q21)

- A brand can choose one of its uploaded fonts (TTF, OTF, WOFF2) as its headline font, in
  Edit brand. Posts in the editor and in every export draw headlines in it. Fonts marked
  outdated or "do not use" fall back to Instrument Sans.
- On the server, WOFF2 is unpacked with wawoff2 (Google's WOFF2 decoder as WebAssembly).
  Each font is then renamed to a family of its own (`GridStudioBrand<asset id>`), so it
  can't clash with a system font or another brand's font that has the same name.
- The font is drawn at the weight stored in the file (read on upload), both on screen and in
  exports, so the browser never fakes bold. Letters the font doesn't have (Gujarati, Hindi)
  come from Noto Sans at the nearest weight, the same way in both places.
- Uploads that aren't readable fonts are refused at upload, not at export.
- The PDF brief's own text stays in the app's fonts; its post pictures use the brand font.

## Still to check

- Repeat the render on Linux (Vercel) after the first deploy: headlines in Instrument Sans,
  Gujarati and Hindi conjuncts intact.

import "server-only";

import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";

import {
  CONTENT_LANGUAGE_LABELS,
  POST_TYPE_LABELS,
  type ContentLanguage,
  type PostType,
} from "@/domain/constants";

import { FONT_FILES } from "./fonts";

/**
 * The PDF brief (brief section 8): brand name, chosen direction, grid preview and notes for
 * each post. Neutral, with the client brand's name and no agency branding (Q22).
 * react-pdf shapes Gujarati and Hindi correctly on the page; text copied out of the PDF may
 * still lose conjuncts (docs/decisions/0001-export-rendering.md).
 */
let registered = false;
function registerFonts() {
  if (registered) return;
  const families = new Map<string, { src: string; fontWeight: number }[]>();
  for (const font of FONT_FILES) {
    families.set(font.family, [
      ...(families.get(font.family) ?? []),
      { src: font.path, fontWeight: font.weight },
    ]);
  }
  for (const [family, fonts] of families) Font.register({ family, fonts });
  // Words are never broken with hyphens: they would split Gujarati and Hindi clusters.
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

const FAMILIES: Record<ContentLanguage, string[]> = {
  en: ["Instrument Sans", "Noto Sans Gujarati", "Noto Sans Devanagari"],
  gu: ["Instrument Sans", "Noto Sans Gujarati"],
  hi: ["Instrument Sans", "Noto Sans Devanagari"],
};

const C = {
  ink: "#141815",
  muted: "#4F5651",
  subtle: "#6B726D",
  line: "#E2E2DC",
};

/** Post pictures in the notes, in points; the height follows each post's own shape. */
const THUMB_WIDTH = 108;

const s = StyleSheet.create({
  page: {
    paddingTop: 40,
    paddingBottom: 48,
    paddingHorizontal: 40,
    fontFamily: FAMILIES.en,
    fontSize: 9.5,
    lineHeight: 1.45,
    color: C.ink,
  },
  footer: {
    position: "absolute",
    bottom: 22,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: C.subtle,
  },
  eyebrow: { fontSize: 9, color: C.muted },
  title: { fontSize: 22, fontWeight: 700, lineHeight: 1.2, marginTop: 4 },
  meta: { fontSize: 9.5, color: C.muted, marginTop: 6 },
  draft: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: C.ink,
    borderRadius: 3,
    fontSize: 8.5,
    fontWeight: 700,
  },
  rule: { borderBottomWidth: 1, borderBottomColor: C.line, marginVertical: 16 },
  h2: { fontSize: 13, fontWeight: 700, marginBottom: 8 },
  label: { fontSize: 8.5, color: C.subtle, marginBottom: 1 },
  field: { marginBottom: 8 },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  swatch: { flexDirection: "row", alignItems: "center", gap: 4 },
  chip: { width: 14, height: 14, borderRadius: 3, borderWidth: 0.5, borderColor: C.line },
  gridImage: { objectFit: "contain", maxHeight: 640, alignSelf: "center" },
  note: { fontSize: 8.5, color: C.muted, marginTop: 8, textAlign: "center" },
  post: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  thumb: { width: THUMB_WIDTH },
  postBody: { flex: 1 },
  postTitle: { fontSize: 11, fontWeight: 700, marginBottom: 6 },
});

export type BriefPost = {
  sequence: number;
  postType: PostType;
  isPinned: boolean;
  language: ContentLanguage;
  label: string | null;
  topic: string | null;
  contentPillar: string | null;
  objective: string | null;
  keyMessage: string | null;
  headline: string | null;
  supportingText: string | null;
  backgroundTreatment: string | null;
  designNotes: string | null;
  hasAiImage: boolean;
  /** The post drawn at a small size, as JPG. */
  image: Buffer;
  imageWidth: number;
  imageHeight: number;
};

export type BriefData = {
  brandName: string;
  gridTitle: string;
  month: string;
  versionLabel: string;
  isDraft: boolean;
  approval: string | null;
  campaign: string | null;
  direction: {
    name: string;
    rationale: string;
    palette: { hex: string; role: string }[];
    notes: { label: string; text: string }[];
  } | null;
  /** The grid preview as JPG. */
  gridImage: Buffer;
  posts: BriefPost[];
  exportedOn: string;
};

function Field({
  label,
  children,
  language = "en",
}: {
  label: string;
  children: string | null;
  language?: ContentLanguage;
}) {
  if (!children?.trim()) return null;
  return (
    <View style={s.field} wrap={false}>
      <Text style={s.label}>{label}</Text>
      <Text style={{ fontFamily: FAMILIES[language] }}>{children}</Text>
    </View>
  );
}

function Footer({ data }: { data: BriefData }) {
  return (
    <View style={s.footer} fixed>
      <Text>
        {data.brandName} · {data.month} · {data.versionLabel}
      </Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

function Brief({ data }: { data: BriefData }) {
  return (
    <Document
      title={`${data.brandName} · ${data.gridTitle} · ${data.versionLabel}`}
      author={data.brandName}
    >
      <Page size="A4" style={s.page}>
        <Text style={s.eyebrow}>Monthly grid brief</Text>
        <Text style={s.title}>{data.brandName}</Text>
        <Text style={s.meta}>
          {[data.gridTitle, data.month, data.versionLabel, `${data.posts.length} posts`].join(
            " · ",
          )}
        </Text>
        {data.campaign && <Text style={s.meta}>Campaign: {data.campaign}</Text>}
        {data.approval && <Text style={s.meta}>{data.approval}</Text>}
        <Text style={s.meta}>Exported on {data.exportedOn}</Text>
        {data.isDraft && <Text style={s.draft}>Draft: not approved</Text>}

        <View style={s.rule} />
        <Text style={s.h2}>Visual direction</Text>
        {data.direction ? (
          <>
            <Text style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
              {data.direction.name}
            </Text>
            <Text style={{ marginBottom: 10 }}>{data.direction.rationale}</Text>
            {data.direction.palette.length > 0 && (
              <View style={s.swatches}>
                {data.direction.palette.map((colour) => (
                  <View key={`${colour.hex}-${colour.role}`} style={s.swatch}>
                    <View style={[s.chip, { backgroundColor: colour.hex }]} />
                    <Text style={{ fontSize: 8.5 }}>
                      {colour.hex.toUpperCase()} · {colour.role}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            {data.direction.notes.map((note) => (
              <Field key={note.label} label={note.label}>
                {note.text}
              </Field>
            ))}
          </>
        ) : (
          <Text style={{ color: C.muted }}>
            The direction this version was made from is no longer available.
          </Text>
        )}
        <Footer data={data} />
      </Page>

      <Page size="A4" style={s.page}>
        <Text style={s.h2}>Grid preview</Text>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img; it has no alt */}
        <Image src={data.gridImage} style={s.gridImage} />
        <Text style={s.note}>
          Profile order: pinned posts first, then the newest post at the top left. This is a layout
          concept that shows the plan, not final artwork.
        </Text>
        <Footer data={data} />
      </Page>

      <Page size="A4" style={s.page}>
        <Text style={s.h2}>Post notes</Text>
        <Text style={{ color: C.muted, marginBottom: 4 }}>In publishing order, oldest first.</Text>
        {data.posts.map((post) => (
          <View key={post.sequence} style={s.post} wrap={false}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img */}
            <Image
              src={post.image}
              style={[s.thumb, { height: (THUMB_WIDTH * post.imageHeight) / post.imageWidth }]}
            />
            <View style={s.postBody}>
              <Text style={s.postTitle}>
                {[
                  `Post ${post.sequence}`,
                  POST_TYPE_LABELS[post.postType],
                  post.isPinned ? "Pinned" : null,
                  CONTENT_LANGUAGE_LABELS[post.language],
                  post.hasAiImage ? "AI image" : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Field label="Topic">{post.label || post.topic}</Field>
              <Field label="Content pillar">{post.contentPillar}</Field>
              <Field label="Objective">{post.objective}</Field>
              <Field label="Key message" language={post.language}>
                {post.keyMessage}
              </Field>
              <Field label="Headline" language={post.language}>
                {post.headline}
              </Field>
              <Field label="Supporting text" language={post.language}>
                {post.supportingText}
              </Field>
              <Field label="Background">{post.backgroundTreatment}</Field>
              <Field label="Design notes">{post.designNotes}</Field>
            </View>
          </View>
        ))}
        <Footer data={data} />
      </Page>
    </Document>
  );
}

export async function renderBrief(data: BriefData): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<Brief data={data} />);
}

/**
 * Seeds sample brands for internal testing (R7: never shown to clients) and, in local
 * development, two test accounts for email + password sign-in.
 *
 * Run with: bun run db:seed   (safe to run again: it replaces only sample data)
 */
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";

import type { ColorRole, ContentLanguage, LogoPlacement } from "@/domain/constants";
import { env } from "@/env";

import { db } from "./client";
import { account, allowedEmail, brand, brandColor, user } from "./schema";

type SampleBrand = {
  name: string;
  industry: string;
  description: string;
  productsAndServices: string;
  audience: string;
  personality: string;
  tone: string;
  instagramHandle: string;
  contentLanguages: ContentLanguage[];
  logoPlacement: LogoPlacement;
  colors: { role: ColorRole; name: string; hex: string }[];
};

const SAMPLE_BRANDS: SampleBrand[] = [
  {
    name: "Saanvi Organics",
    industry: "Food and beverage",
    description: "Small-batch organic spices and cold-pressed oils from Gujarat farms.",
    productsAndServices: "Turmeric, chilli and garam masala blends; groundnut and sesame oils",
    audience: "Home cooks aged 25–45 who care about where their food comes from",
    personality: "Warm, honest, rooted in tradition",
    tone: "Friendly and practical, never preachy",
    instagramHandle: "@saanvi.organics",
    contentLanguages: ["en", "gu"],
    logoPlacement: { sizePercent: 16, position: "top-left", variant: "primary" },
    colors: [
      { role: "primary", name: "Turmeric", hex: "#D99A1E" },
      { role: "secondary", name: "Leaf", hex: "#3F5E2A" },
      { role: "accent", name: "Chilli", hex: "#B5371F" },
      { role: "neutral", name: "Husk", hex: "#F3EBDD" },
      { role: "avoid", name: "Neon green", hex: "#39FF14" },
    ],
  },
  {
    name: "Kavya Silk House",
    industry: "Fashion and textiles",
    description: "Handwoven Patola and Banarasi sarees for weddings and festive wear.",
    productsAndServices: "Patola sarees, Banarasi sarees, dupattas, custom bridal orders",
    audience: "Brides and families planning weddings; festive shoppers aged 28–55",
    personality: "Elegant, heritage-led, celebratory",
    tone: "Graceful and confident",
    instagramHandle: "@kavyasilkhouse",
    contentLanguages: ["en", "hi", "gu"],
    logoPlacement: { sizePercent: 14, position: "bottom-center", variant: "stacked" },
    colors: [
      { role: "primary", name: "Maroon", hex: "#6E1423" },
      { role: "secondary", name: "Zari gold", hex: "#C9A227" },
      { role: "neutral", name: "Ivory", hex: "#FAF6EE" },
      { role: "accent", name: "Peacock", hex: "#1F5F6B" },
    ],
  },
  {
    name: "Urban Brew Co.",
    industry: "Cafe and coffee",
    description: "Specialty coffee bar with two outlets in Ahmedabad and a home-delivery menu.",
    productsAndServices: "Single-origin pour-overs, cold brew bottles, breakfast menu",
    audience: "Students and young professionals aged 18–32",
    personality: "Playful, modern, community-minded",
    tone: "Casual and witty",
    instagramHandle: "@urbanbrew.amd",
    contentLanguages: ["en"],
    logoPlacement: { sizePercent: 20, position: "bottom-right", variant: "icon" },
    colors: [
      { role: "primary", name: "Espresso", hex: "#2B1A12" },
      { role: "secondary", name: "Crema", hex: "#E7C9A0" },
      { role: "accent", name: "Tangerine", hex: "#F26B1D" },
    ],
  },
];

async function seedSampleBrands() {
  // Replace only sample data; real brands are never touched.
  await db.delete(brand).where(eq(brand.isSample, true));

  for (const sample of SAMPLE_BRANDS) {
    const { colors, ...fields } = sample;
    const [created] = await db
      .insert(brand)
      .values({ ...fields, isSample: true })
      .returning({ id: brand.id });
    if (!created) throw new Error(`Could not create sample brand ${sample.name}`);

    await db
      .insert(brandColor)
      .values(colors.map((color, index) => ({ ...color, brandId: created.id, sortOrder: index })));
  }
  console.log(`✓ ${SAMPLE_BRANDS.length} sample brands`);
}

async function upsertDevAccount(email: string, name: string, password: string) {
  const role = email === env.ADMIN_EMAIL ? "admin" : "designer";
  const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).get();
  const userId = existing?.id ?? crypto.randomUUID();

  if (!existing) {
    await db.insert(user).values({ id: userId, email, name, role, emailVerified: true });
  }
  await db.delete(account).where(eq(account.userId, userId));
  await db.insert(account).values({
    id: crypto.randomUUID(),
    userId,
    accountId: userId,
    providerId: "credential",
    password: await hashPassword(password),
  });
  if (role === "designer") {
    await db.insert(allowedEmail).values({ email }).onConflictDoNothing();
  }
}

async function seedDevAccounts() {
  if (env.NODE_ENV === "production" || !env.AUTH_DEV_LOGIN) {
    console.log("• Skipped test accounts (AUTH_DEV_LOGIN is off)");
    return;
  }
  const password = process.env.DEV_SEED_PASSWORD;
  if (!password || password.length < 12) {
    console.log("• Skipped test accounts: set DEV_SEED_PASSWORD (12+ characters) in .env.local");
    return;
  }
  await upsertDevAccount(env.ADMIN_EMAIL, "Studio Admin", password);
  await upsertDevAccount("designer@gridstudio.test", "Test Designer", password);
  console.log("✓ Test accounts: admin and designer (password from DEV_SEED_PASSWORD)");
}

await seedSampleBrands();
await seedDevAccounts();
process.exit(0);

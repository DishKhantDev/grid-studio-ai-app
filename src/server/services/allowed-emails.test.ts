// @vitest-environment node
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { isEmailAllowed, roleForEmail } from "@/server/auth/access";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";

import {
  addAllowedEmail,
  listAllowedEmails,
  removeAllowedEmail,
  setAllowedEmailRole,
} from "./allowed-emails";

// A throwaway database file, so transactions behave as they do in the app. Its path is built
// here because the database client reads it while this file is still importing.
const { databaseFile } = await vi.hoisted(async () => {
  const { tmpdir } = await import("node:os");
  const file = `${tmpdir()}/grid-studio-access-${process.pid}-${Date.now()}.db`;
  return { databaseFile: file.replaceAll("\\", "/") };
});

vi.mock("@/env", () => ({
  env: {
    NODE_ENV: "test",
    DATABASE_URL: `file:${databaseFile}`,
    ADMIN_EMAIL: "main@example.test",
  },
}));

function actor(email: string): CurrentUser {
  return { id: email, name: email, email, image: null, role: "admin" };
}

async function addAccount(email: string) {
  await db.insert(user).values({ id: email, email, name: email });
}

async function accountRole(email: string) {
  const row = await db.select({ role: user.role }).from(user).where(eq(user.email, email)).get();
  return row?.role;
}

const main = actor("main@example.test");
const second = actor("second@example.test");

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "drizzle" });
  await addAccount(main.email);
});

afterAll(() => {
  db.$client.close();
  try {
    rmSync(databaseFile, { force: true });
  } catch {
    // Windows can keep the file locked until the process ends; the temp folder is cleaned later.
  }
});

describe("admin access", () => {
  it("gives an email added as admin the admin role at first sign-in", async () => {
    await addAllowedEmail("Second@Example.test", "admin", main);
    expect(await isEmailAllowed(second.email)).toBe(true);
    expect(await roleForEmail(second.email)).toBe("admin");
  });

  it("changes the account of someone who has already signed in", async () => {
    await addAllowedEmail("designer@example.test", "designer", main);
    await addAccount("designer@example.test");

    await setAllowedEmailRole("designer@example.test", "admin", main);
    expect(await accountRole("designer@example.test")).toBe("admin");

    await setAllowedEmailRole("designer@example.test", "designer", main);
    expect(await accountRole("designer@example.test")).toBe("designer");
  });

  it("keeps admin access in the hands of the main admin", async () => {
    await addAccount(second.email);
    const forbidden = { code: "forbidden" };

    await expect(addAllowedEmail("x@example.test", "admin", second)).rejects.toMatchObject(
      forbidden,
    );
    await expect(
      setAllowedEmailRole("designer@example.test", "admin", second),
    ).rejects.toMatchObject(forbidden);
    await expect(removeAllowedEmail(second.email, second)).rejects.toMatchObject(forbidden);

    // The refused removal is rolled back.
    expect(await isEmailAllowed(second.email)).toBe(true);
  });

  it("lets an added admin manage designers", async () => {
    await addAllowedEmail("new@example.test", "designer", second);
    await removeAllowedEmail("new@example.test", second);
    expect(await isEmailAllowed("new@example.test")).toBe(false);
  });

  it("takes admin access away when the email is removed", async () => {
    await setAllowedEmailRole(second.email, "admin", main);
    await removeAllowedEmail(second.email, main);

    expect(await isEmailAllowed(second.email)).toBe(false);
    expect(await accountRole(second.email)).toBe("designer");
    expect((await listAllowedEmails()).map((item) => item.email)).not.toContain(second.email);
  });
});

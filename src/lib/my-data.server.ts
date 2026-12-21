import { MAX_ROWS, MEMBER_TABLES, allowDownload, buildExport, type MyData } from "./my-data";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
const downloads = new Map<string, number[]>();

/**
 * Reads every stored row tied to `userId`. The caller must already have verified `userId` from the
 * session; never pass an id that came from the browser.
 */
export async function readMyData(userId: string): Promise<MyData> {
  if (!allowDownload(downloads, userId, Date.now())) {
    throw new Error("Too many downloads. Try again in ten minutes.");
  }
  const db = await admin();
  const [user, ...tables] = await Promise.all([
    db.auth.admin.getUserById(userId),
    ...MEMBER_TABLES.map((t) =>
      db
        .from(t)
        .select("*")
        .eq("user_id", userId)
        .limit(MAX_ROWS + 1),
    ),
  ]);
  if (user.error || !user.data.user) throw new Error("Your account could not be read right now.");
  const failed = tables.find((r) => r.error);
  if (failed) {
    console.error("My data export failed", failed.error?.message);
    throw new Error("Your data could not be read right now. Try again in a minute.");
  }
  const u = user.data.user;
  return buildExport(
    {
      id: u.id,
      email: u.email ?? null,
      created_at: u.created_at ?? null,
      last_sign_in_at: u.last_sign_in_at ?? null,
      // Provider names and dates only: identity tokens and provider ids stay out of the file.
      sign_in_methods: (u.identities ?? []).map((i) => ({
        provider: i.provider,
        linked_at: i.created_at ?? null,
      })),
    },
    Object.fromEntries(MEMBER_TABLES.map((t, i) => [t, tables[i]?.data ?? []])),
    new Date(),
  );
}

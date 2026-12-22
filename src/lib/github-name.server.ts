import { GITHUB_PROVIDER, providerName, sameSubject, userinfoUrl } from "./github-name";

export type NameResult = { saved: boolean; reason?: string };

/**
 * Asks WorkOS who the token belongs to and stores that name for `userId`. The caller must have
 * verified `userId` from the session. The name is taken only from WorkOS's answer, and only when
 * the answer is about the same provider account as the member's own sign-in record, so a member
 * cannot pick a name or borrow someone else's. The token is used once and never stored or logged.
 */
export async function saveGithubName(userId: string, token: string): Promise<NameResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data.user) return { saved: false, reason: "no-account" };
  const identity = (data.user.identities ?? []).find((i) => i.provider === GITHUB_PROVIDER);
  const record = identity?.identity_data;
  const url = userinfoUrl(record?.["iss"]);
  if (!record || !url) return { saved: false, reason: "no-github-sign-in" };

  let info: unknown = null;
  try {
    const headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };
    let res = await fetch(url, { method: "POST", headers, signal: AbortSignal.timeout(6000) });
    if (res.status === 405) {
      res = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
    }
    if (!res.ok) {
      console.warn("GitHub name: userinfo answered", res.status);
      return { saved: false, reason: "provider-refused" };
    }
    info = await res.json();
  } catch {
    console.warn("GitHub name: userinfo could not be reached");
    return { saved: false, reason: "provider-unreachable" };
  }
  if (!sameSubject(info, record["sub"])) return { saved: false, reason: "other-account" };
  const name = providerName(info);
  if (!name) return { saved: false, reason: "no-name" };

  const { error: writeError } = await supabaseAdmin.from("member_names").upsert({
    user_id: userId,
    name,
    provider: GITHUB_PROVIDER,
    updated_at: new Date().toISOString(),
  });
  if (writeError) {
    console.error("GitHub name: save failed", writeError.message);
    return { saved: false, reason: "save-failed" };
  }
  console.info("GitHub name: saved from WorkOS userinfo");
  return { saved: true };
}

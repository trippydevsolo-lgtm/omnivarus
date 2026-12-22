// GitHub names in discussions. GitHub sign-in runs through WorkOS, whose sign-in record holds no
// name, so the server asks WorkOS for it once after a GitHub sign-in. Pure rules; tested.

/** The backend's name for the WorkOS (GitHub) sign-in provider. */
export const GITHUB_PROVIDER = "custom:app-oidc";
export const NAME_MAX = 60;

const text = (v: unknown) => (typeof v === "string" ? v : "");
const clean = (v: unknown) =>
  // Drop control characters (below a space, and DEL) without a control-character regex.
  [...text(v)]
    .filter((c) => c >= " " && c !== "\u007f")
    .join("")
    .trim();

/** The display name in a userinfo answer, or null. Never an email address. */
export function providerName(info: unknown): string | null {
  if (!info || typeof info !== "object") return null;
  const o = info as Record<string, unknown>;
  const full =
    clean(o["name"]) || [clean(o["given_name"]), clean(o["family_name"])].filter(Boolean).join(" ");
  if (!full || full.includes("@")) return null;
  return full.slice(0, NAME_MAX);
}

/** Where to ask for the name: the issuer in the sign-in record, https only. */
export function userinfoUrl(issuer: unknown): string | null {
  try {
    const u = new URL(text(issuer));
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return `${u.origin}${u.pathname.replace(/\/+$/, "")}/oauth2/userinfo`;
  } catch {
    return null;
  }
}

/** The answer must be about the same provider account as the signed-in member's own record. */
export const sameSubject = (info: unknown, sub: unknown) =>
  !!info &&
  typeof info === "object" &&
  typeof sub === "string" &&
  sub !== "" &&
  (info as Record<string, unknown>)["sub"] === sub;

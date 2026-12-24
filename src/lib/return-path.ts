/**
 * Where sign-in may send someone back to: a path on this site only. Backslashes and control
 * characters are refused because browsers read "/\evil.example" like "//evil.example". Pure; tested.
 */
export function isSafeReturnPath(p: string): boolean {
  if (p.length > 2000) return false;
  if (!p.startsWith("/") || p.startsWith("//")) return false;
  if (p.includes("\\") || [...p].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127))
    return false;
  if (p === "/auth" || p.startsWith("/auth/") || p.startsWith("/auth?")) return false;
  return true;
}

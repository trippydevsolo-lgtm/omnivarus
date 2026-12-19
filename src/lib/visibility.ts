// Private-repo rule: Omnivarus tracks public repositories only.
// The GitHub connection can see private repos its account has access to, so every repo GitHub returns
// is checked here before it is stored or shown.

/** True only when GitHub explicitly says the repo is public. A missing flag counts as not public. */
export function isPublicRepo(
  r: { private?: boolean | null; visibility?: string | null } | null | undefined,
): boolean {
  if (!r || r.private !== false) return false;
  return r.visibility === undefined || r.visibility === null || r.visibility === "public";
}

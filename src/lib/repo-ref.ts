// "owner/name" or a GitHub link, as typed into a search box. Pure, so it is tested.
const REPO_RE = /^([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})$/;

/** The repo a search names, or null when it is plain words. Accepts github.com links too. */
export function parseRepoRef(input: string): { owner: string; name: string } | null {
  const q = input
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "")
    .replace(/(?:\.git)?\/*(?:[?#].*)?$/i, "")
    .replace(/^([^/]+\/[^/]+)\/.*$/, "$1");
  const m = REPO_RE.exec(q);
  if (!m || !m[1] || !m[2]) return null;
  if (m[1] === "." || m[1] === ".." || m[2] === "." || m[2] === "..") return null;
  return { owner: m[1], name: m[2] };
}

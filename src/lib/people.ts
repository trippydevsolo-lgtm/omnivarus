/**
 * GitHub's placeholder login for commits whose email isn't tied to any GitHub account. It is not
 * a person or an account (github.com/invalid-email-address is a placeholder). Lovable's first
 * template commit is one of these on Lovable-built repos.
 */
export const UNLINKED_LOGIN = "invalid-email-address";

/** How a commit author is named on a dossier: the placeholder reads as what it is. */
export function authorLabel(login: string): string {
  return login === UNLINKED_LOGIN ? "Unlinked email" : login;
}

/** True for a login that is a real GitHub account, not the unlinked-email placeholder. */
export function isRealLogin(login: string): boolean {
  return login !== UNLINKED_LOGIN;
}

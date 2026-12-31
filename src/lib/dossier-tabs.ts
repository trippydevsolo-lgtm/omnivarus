// The dossier's page list and link helper, kept apart from the dossier component so route
// loaders (which ship on every page) can use them without pulling in the whole dossier.
import { msg } from "@/i18n";

/** The dossier's pages: the overview (/repo/<owner>/<name>) and one sub-page per section. */
export const DOSSIER_TABS = [
  ["signal", msg("Overview")],
  ["trust", msg("Trust & security")],
  ["people", msg("People & risk")],
  ["code", msg("Code")],
  ["rivals", msg("Rivals")],
  ["community", msg("Community")],
] as const;

export type DossierTab = (typeof DOSSIER_TABS)[number][0];

/** Router props for a link to one dossier page. */
export function dossierTo(owner: string, name: string, tab: DossierTab, hash?: string) {
  const props =
    tab === "signal"
      ? { to: "/repo/$owner/$name", params: { owner, name } }
      : { to: "/repo/$owner/$name/$tab", params: { owner, name, tab } };
  return (hash ? { ...props, hash } : props) as {
    to: "/repo/$owner/$name/$tab";
    params: { owner: string; name: string; tab: string };
    hash?: string;
  };
}

import { Link } from "@tanstack/react-router";

import { useT } from "@/i18n";

// The site's 404 page. Admin pages show it too to anyone who is not an admin, so they look like any missing page.
export function NotFound() {
  const t = useT();
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="card w-full max-w-md p-6 pb-8 text-center">
        <span className="card-tab -ms-6 -mt-6 mb-6 flex w-fit">{t("notFound.title")}</span>
        <h1 className="display-lg text-7xl text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("notFound.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("notFound.body")}</p>
        <div className="mt-6">
          <Link to="/" className="btn-solid">
            {t("notFound.home")}
          </Link>
        </div>
      </div>
    </div>
  );
}

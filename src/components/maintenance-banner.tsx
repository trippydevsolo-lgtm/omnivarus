import { useQuery } from "@tanstack/react-query";

import { siteStatusQuery } from "@/lib/site-status.queries";
import type { SiteStatus } from "@/lib/site-status";

import { useT } from "@/i18n";
/** Site-wide notice an admin switches on at /admin/site. Rendered on the server, so it never shifts the page in. */
export function MaintenanceBanner({ initial }: { initial: SiteStatus }) {
  const tr = useT();
  const { data } = useQuery({
    ...siteStatusQuery,
    initialData: initial,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
  if (!data.on) return null;
  return (
    <div
      role="status"
      data-testid="maintenance-banner"
      className="border-b border-signal/50 bg-surface px-4 py-2.5 text-center text-sm text-foreground sm:px-6"
    >
      <span className="label-mono mr-2 text-signal">{tr("Maintenance")}</span>
      {data.message}
    </div>
  );
}

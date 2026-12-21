import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { NotFound } from "@/components/not-found";
import { supabase } from "@/integrations/supabase/client";
import { useSessionReady, useSessionUser } from "@/lib/session";

/**
 * Admin pages look like any missing page to everyone else: signed-out visitors and members get the
 * normal 404, and nothing on screen says an admin page exists. While sign-in is still loading it
 * draws an empty area, so an admin never sees a 404 flash first.
 * This only decides what to draw. The database is what keeps the data admin-only (RLS + has_role).
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const ready = useSessionReady();
  const user = useSessionUser();
  const admin = useQuery({
    queryKey: ["admin", "is", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      return data === true;
    },
  });

  if (!ready || (user && admin.isPending)) {
    return <div className="min-h-dvh" aria-busy="true" />;
  }
  if (!user || admin.data !== true) return <NotFound />;
  return <>{children}</>;
}

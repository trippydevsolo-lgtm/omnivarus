import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { saveGithubName } from "./github-name.server";

// Called once after a GitHub sign-in with the provider's own token (not the Omnivarus session).
// The name never comes from the browser: the server asks WorkOS and checks the account matches.
export const syncGithubName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ token: z.string().min(20).max(8192) }).parse(d))
  .handler(async ({ data, context }) => saveGithubName(context.userId, data.token));

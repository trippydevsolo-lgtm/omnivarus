import { createFileRoute, redirect } from "@tanstack/react-router";

// Most followed (once Followers trending) moved into a tab on the Builders page; the old address keeps working.
export const Route = createFileRoute("/followers")({
  beforeLoad: () => {
    throw redirect({ to: "/authors", search: { tab: "followers" }, statusCode: 301 });
  },
});

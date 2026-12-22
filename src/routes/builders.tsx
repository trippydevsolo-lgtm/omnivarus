import { createFileRoute, redirect } from "@tanstack/react-router";

// People type /builders because the page is called Builders; the real address is /authors.
export const Route = createFileRoute("/builders")({
  beforeLoad: () => {
    throw redirect({ to: "/authors", statusCode: 301 });
  },
});

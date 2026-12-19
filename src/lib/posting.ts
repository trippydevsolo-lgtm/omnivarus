/** Friendly text for a discussion post that the database refused. */
export function postErrorText(e: unknown): string {
  const msg =
    typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  if (msg.includes("post_rate_minute")) return "Slow down a little: you can post 5 times a minute.";
  if (msg.includes("post_rate_day"))
    return "You've reached today's limit of 30 posts. You can post again tomorrow.";
  if (msg.includes("Sign in to post")) return "Sign in to post.";
  return "Your post didn't send. Please try again.";
}

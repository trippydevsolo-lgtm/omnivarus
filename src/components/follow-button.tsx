import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { useFollows } from "@/hooks/use-follows";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";
/** Follow a builder: kept on the device when signed out, in the account when signed in. */
export function FollowButton({ login, withLabel }: { login: string; withLabel?: boolean }) {
  const tr = useT();
  const { isFollowing, toggle } = useFollows();
  const following = isFollowing(login);
  const Icon = following ? UserCheck : UserPlus;
  return (
    <button
      type="button"
      aria-pressed={following}
      aria-label={following ? tr("Unfollow {login}", { login }) : tr("Follow {login}", { login })}
      onClick={() =>
        toast(
          toggle(login) ? tr("Following {login}", { login }) : tr("Unfollowed {login}", { login }),
        )
      }
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 border px-2 py-1.5 transition-colors hover:border-signal hover:text-signal",
        // 44px for touch at any width; 36px only with a mouse on wider screens.
        withLabel
          ? "min-h-11 px-3"
          : "min-h-11 min-w-11 md:pointer-fine:min-h-9 md:pointer-fine:min-w-9",
        following ? "border-signal text-signal" : "border-border text-muted-foreground",
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {withLabel ? (
        <span className="label-mono">{following ? tr("Following") : tr("Follow")}</span>
      ) : null}
    </button>
  );
}

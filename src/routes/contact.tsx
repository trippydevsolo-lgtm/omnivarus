import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";

import { Breadcrumbs, PageHeader } from "@/components/kit";
import { legalHead } from "@/components/legal";
import { useT } from "@/i18n";
import { msg } from "@/i18n/messages";
import {
  CONTACT_TOPICS,
  MAX_MESSAGE,
  MAX_NAME,
  MIN_MESSAGE,
  TOPIC_LABELS,
  type ContactResult,
  type ContactTopic,
} from "@/lib/contact";
import { submitContact } from "@/lib/contact.functions";
import { useSessionUser } from "@/lib/session";

export const Route = createFileRoute("/contact")({
  // ?topic=correction opens the form on that topic, for links from the Takedown page.
  validateSearch: (s: Record<string, unknown>): { topic?: ContactTopic } =>
    CONTACT_TOPICS.includes(s["topic"] as ContactTopic)
      ? { topic: s["topic"] as ContactTopic }
      : {},
  head: () =>
    legalHead(
      msg("Contact"),
      msg("Send the Omnivarus team a question, a bug report, a correction or a privacy request."),
    ),
  component: Contact,
});

const A = "text-signal underline underline-offset-4";
const FIELD =
  "mt-1.5 w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-signal";
const BTN =
  "label-mono inline-flex min-h-11 items-center justify-center border border-signal bg-signal px-4 py-2 text-background transition-colors disabled:opacity-50";

/** The page they came from, only when it is on this site. */
function referrerPath(): string {
  if (typeof document === "undefined" || !document.referrer) return "";
  try {
    const r = new URL(document.referrer);
    return r.origin === location.origin ? r.pathname : "";
  } catch {
    return "";
  }
}

function Contact() {
  const tr = useT();
  const user = useSessionUser();
  const send = useServerFn(submitContact);
  const opened = useRef(Date.now());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const search = Route.useSearch();
  const [topic, setTopic] = useState<ContactTopic>(search.topic ?? "general");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [result, setResult] = useState<ContactResult | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      send({
        data: {
          name,
          email: email || user?.email || "",
          topic,
          message,
          website,
          page: referrerPath(),
          elapsed: Date.now() - opened.current,
        },
      }),
    onSuccess: (res) => {
      setResult(res);
      if (res.ok) setMessage("");
    },
    onError: () => setResult({ ok: false, reason: "invalid" }),
  });

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="max-w-2xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr("Contact")}</span>
            </Breadcrumbs>
          }
          label={tr("Talk to us")}
          title={tr("Contact")}
          intro={tr(
            "Questions, bug reports, corrections and privacy requests all reach the same inbox. We usually answer within a few days.",
          )}
        />
        <p className="mt-4 text-sm text-muted-foreground">
          {tr("For a correction or removal, include the repository link. The")}{" "}
          <Link to="/takedown" className={A}>
            {tr("Takedown page")}
          </Link>{" "}
          {tr("explains what we can change. Bugs can also go on")}{" "}
          <a href="https://github.com/trippydevsolo-lgtm/omnivarus/issues" className={A}>
            GitHub
          </a>
          .
        </p>

        {result?.ok ? (
          <div role="status" className="mt-8 border border-signal p-5">
            <p className="font-display text-xl font-bold">{tr("Message sent")}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {tr("Thanks. We'll reply to the email address you gave.")}
            </p>
            <button type="button" className={`${A} mt-3 text-sm`} onClick={() => setResult(null)}>
              {tr("Send another message")}
            </button>
          </div>
        ) : (
          <form
            className="mt-8 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              setResult(null);
              submit.mutate();
            }}
          >
            <div>
              <label htmlFor="c-name" className="label-mono block text-foreground/85">
                {tr("Your name (optional)")}
              </label>
              <input
                id="c-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={MAX_NAME}
                autoComplete="name"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="c-email" className="label-mono block text-foreground/85">
                {tr("Your email")}
              </label>
              <input
                id="c-email"
                type="email"
                required
                value={email || user?.email || ""}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={200}
                autoComplete="email"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="c-topic" className="label-mono block text-foreground/85">
                {tr("Topic")}
              </label>
              <select
                id="c-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value as ContactTopic)}
                className={`${FIELD} min-h-11`}
              >
                {CONTACT_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {tr(TOPIC_LABELS[t])}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="c-message" className="label-mono block text-foreground/85">
                {tr("Message")}
              </label>
              <textarea
                id="c-message"
                required
                minLength={MIN_MESSAGE}
                maxLength={MAX_MESSAGE}
                rows={7}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className={FIELD}
              />
              <p className="label-mono mt-1 text-right text-muted-foreground">
                {message.length}/{MAX_MESSAGE}
              </p>
            </div>
            {/* Hidden from people and screen readers; bots fill it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="c-website">Website</label>
              <input
                id="c-website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div aria-live="polite" className="text-sm">
              {result && !result.ok ? (
                <p className="border border-destructive p-3 text-destructive">
                  {result.reason === "rate-limited"
                    ? tr(
                        "You've sent a few messages already. Please wait ten minutes and try again.",
                      )
                    : result.reason === "unavailable"
                      ? tr(
                          "Sending isn't working right now. Please email trippydevsolo@gmail.com instead.",
                        )
                      : tr(
                          "That didn't send. Check your email address and message, and try again.",
                        )}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" className={BTN} disabled={submit.isPending}>
                {submit.isPending ? tr("Sending…") : tr("Send message")}
              </button>
              <p className="text-xs text-muted-foreground">
                {tr("We use your email only to reply. The")}{" "}
                <Link to="/privacy" className={A}>
                  {tr("Privacy policy")}
                </Link>{" "}
                {tr("says how messages are handled.")}
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

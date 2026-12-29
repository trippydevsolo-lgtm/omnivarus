import { Link } from "@tanstack/react-router";
import { docsTo } from "@/lib/docs-topics";
import { ArrowUpRight, Languages } from "lucide-react";
import { useEffect, useState } from "react";

import {
  autoTranslates,
  googleTranslateUrl,
  languageName,
  pickDetected,
  translatePlan,
  translateTarget,
} from "@/lib/translate";

import { useI18n, useT } from "@/i18n";
// Browser built-ins that only some browsers have; checked at click time, never during render.
type Detector = {
  detect(text: string): Promise<{ detectedLanguage?: string; confidence?: number }[]>;
};
type Pair = { sourceLanguage: string; targetLanguage: string };
type BrowserAI = {
  LanguageDetector?: { create(): Promise<Detector> };
  Translator?: {
    availability(p: Pair): Promise<string>;
    create(p: Pair): Promise<{ translate(text: string): Promise<string> }>;
  };
};

type State =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "same"; lang: string }
  | { kind: "done"; text: string; from: string; to: string; auto?: boolean }
  | { kind: "google"; url: string; to: string };

/**
 * Translate one piece of live text (a repo description, a discussion post): on this device where the
 * browser can, else a Google link. The target is the site language the visitor picked, or their
 * site language, including English, so a description in another language can be read in English.
 * With auto, it translates by itself when the page opens, but only on the device with a language
 * pack the browser already has; otherwise it waits for the button as before.
 */
export function TranslateControl({
  text,
  what,
  compact = false,
  auto = false,
}: {
  text: string;
  what: string;
  compact?: boolean;
  auto?: boolean;
}) {
  const tr = useT();
  const { locale } = useI18n();
  const [state, setState] = useState<State>({ kind: "idle" });

  useEffect(() => {
    if (!auto || !text.trim()) return;
    const ai = globalThis as unknown as BrowserAI;
    if (!ai.LanguageDetector || !ai.Translator) return;
    let gone = false;
    const target = translateTarget(locale);
    void (async () => {
      try {
        const source = pickDetected(await (await ai.LanguageDetector!.create()).detect(text));
        if (!source || gone) return;
        const pair = { sourceLanguage: source, targetLanguage: target };
        const availability = await ai.Translator!.availability(pair);
        if (gone || !autoTranslates({ source, target, availability })) return;
        const out = await (await ai.Translator!.create(pair)).translate(text);
        if (!gone && out.trim())
          setState({ kind: "done", text: out, from: source, to: target, auto: true });
      } catch {
        // Stay on the button.
      }
    })();
    return () => {
      gone = true;
      setState({ kind: "idle" });
    };
  }, [auto, text, locale]);

  async function run() {
    setState({ kind: "busy" });
    const ai = globalThis as unknown as BrowserAI;
    const target = translateTarget(locale);
    let source: string | null = null;
    try {
      if (ai.LanguageDetector)
        source = pickDetected(await (await ai.LanguageDetector.create()).detect(text));
    } catch {
      source = null;
    }
    let canTranslate = false;
    const pair = { sourceLanguage: source ?? "", targetLanguage: target };
    try {
      if (source && ai.Translator) {
        canTranslate = (await ai.Translator.availability(pair)) !== "unavailable";
      }
    } catch {
      canTranslate = false;
    }
    const plan = translatePlan({ source, target, canTranslate });
    if (plan === "same") return setState({ kind: "same", lang: target });
    if (plan === "device" && ai.Translator) {
      try {
        const out = await (await ai.Translator.create(pair)).translate(text);
        if (out.trim()) return setState({ kind: "done", text: out, from: source!, to: target });
      } catch {
        // Fall through to the link.
      }
    }
    setState({ kind: "google", url: googleTranslateUrl(text, target), to: target });
  }

  const name = (code: string) =>
    languageName(code, typeof navigator === "undefined" ? "en" : navigator.language);

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {state.kind === "done" ? (
          <button type="button" className="chip" onClick={() => setState({ kind: "idle" })}>
            {tr("Hide translation")}
          </button>
        ) : (
          <button
            type="button"
            className="chip gap-1.5"
            onClick={() => void run()}
            disabled={state.kind === "busy"}
            aria-label={tr("Translate {what}", { what })}
          >
            <Languages className="size-3.5" aria-hidden="true" />
            {state.kind === "busy" ? tr("Translating…") : tr("Translate")}
          </button>
        )}
        {compact ? null : (
          <Link
            {...docsTo("translate")}
            className="label-mono inline-flex min-h-6 items-center text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {tr("How this works / where the text goes")}
          </Link>
        )}
      </div>
      <div aria-live="polite">
        {state.kind === "busy" ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {tr(
              "Working in your browser. The first time, the browser may download a language pack.",
            )}
          </p>
        ) : null}
        {state.kind === "same" ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {tr("Your browser reads this as")} {name(state.lang)}{" "}
            {tr("already, so there is nothing to translate.")}
          </p>
        ) : null}
        {state.kind === "done" ? (
          <div className="mt-2 border-l-2 border-signal pl-3">
            <p className="break-words text-sm leading-relaxed text-foreground">{state.text}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {state.auto ? (
                tr(
                  "Translated automatically from {from} to {to}, on this device by your browser. Nothing was sent to Omnivarus or anyone else. It can be wrong.",
                  { from: name(state.from), to: name(state.to) },
                )
              ) : (
                <>
                  {tr("Machine translation from")} {name(state.from)} {tr("to")} {name(state.to)}
                  {tr(
                    ", made on this device by your browser. Nothing was sent to Omnivarus or anyone else. It can be wrong.",
                  )}
                </>
              )}
            </p>
          </div>
        ) : null}
        {state.kind === "google" ? (
          <div className="mt-2 text-xs text-muted-foreground">
            <p>{tr("This browser can't translate this text on the device.")}</p>
            <a href={state.url} target="_blank" rel="noreferrer" className="btn-ghost mt-2 gap-2">
              {tr("Open in Google Translate (")}
              {name(state.to)}) <ArrowUpRight className="size-3.5" />
            </a>
            <p className="mt-2">
              {tr(
                "Opening that link sends this text to Google. Nothing is sent unless you open it.",
              )}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

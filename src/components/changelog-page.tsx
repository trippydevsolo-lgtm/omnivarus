import { dateTag } from "@/i18n/date";
// The Changelog pages: What's new at /changelog and Method changes at /changelog/method.
import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useState } from "react";

import { Breadcrumbs, PageHeader, StateBox } from "@/components/kit";
import { Pager } from "@/components/pager";
import { PageTabs } from "@/components/page-tabs";
import { hashId } from "@/lib/fold";
import { METHOD_CHANGES, PRODUCT_CHANGES, type ChangeEntry } from "@/lib/changelog";
import {
  byDay,
  CHANGELOG_TOPICS,
  changelogPage,
  dateWindow,
  filterChanges,
  monthsOf,
  TOPIC_LABELS,
  topicCounts,
  topicsOf,
  utcToday,
  type ChangelogSort,
  type ChangelogTopic,
} from "@/lib/changelog-filter";
import { cn } from "@/lib/utils";
import { useT, useI18n } from "@/i18n";

const A = "text-signal underline underline-offset-4";

const day = (iso: string, tag?: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(dateTag(tag), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const weekday = (iso: string, tag?: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(dateTag(tag), {
    weekday: "long",
    timeZone: "UTC",
  });

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

/** Each entry's own anchor, so a single change can be linked to. */
const entryId = (e: ChangeEntry) => `${e.date}-${slug(e.title)}`;

function Entry({ e, onTopic }: { e: ChangeEntry; onTopic: (t: ChangelogTopic) => void }) {
  const tr = useT();
  const id = entryId(e);
  return (
    <li
      id={id}
      className="scroll-mt-[calc(var(--header-h)+4rem)] border-t border-border/60 px-4 py-5 first:border-t-0 sm:px-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-bold leading-snug text-foreground">{tr(e.title)}</h4>
        <a
          href={`#${id}`}
          className="label-mono inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center text-muted-foreground hover:text-signal"
          aria-label={tr("Link to this change")}
        >
          #
        </a>
      </div>
      <p className="mt-2 leading-relaxed text-muted-foreground">{tr(e.body)}</p>
      <ul className="mt-3 flex flex-wrap gap-1" aria-label={tr("Topics")}>
        {topicsOf(e).map((t) => (
          <li key={t}>
            <button
              type="button"
              className="label-mono inline-flex min-h-8 items-center border border-border px-2 text-muted-foreground transition-colors hover:border-signal hover:text-signal"
              onClick={() => onTopic(t)}
            >
              {tr(TOPIC_LABELS[t])}
            </button>
          </li>
        ))}
      </ul>
    </li>
  );
}

export type ChangelogSearch = {
  q?: string | undefined;
  topic?: ChangelogTopic | undefined;
  sort?: ChangelogSort | undefined;
  when?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
  page?: number | undefined;
};

const monthName = (ym: string, tag?: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString(dateTag(tag), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function Changes({
  items,
  search,
  onSearch,
  heading,
}: {
  items: ChangeEntry[];
  search: ChangelogSearch;
  onSearch: (next: ChangelogSearch, replace?: boolean) => void;
  heading: string;
}) {
  const tr = useT();
  const { tag } = useI18n();
  const inputId = useId();
  const sortId = useId();
  const whenId = useId();
  const fromId = useId();
  const toId = useId();
  const months = useMemo(() => monthsOf(items), [items]);
  const span = dateWindow(search.when, search.from, search.to, utcToday());
  const [draft, setDraft] = useState(search.q ?? "");
  useEffect(() => setDraft(search.q ?? ""), [search.q]);
  const counts = useMemo(() => topicCounts(items), [items]);
  const shown = useMemo(
    () =>
      filterChanges(items, {
        q: search.q,
        topic: search.topic,
        sort: search.sort,
        start: span?.start,
        end: span?.end,
        // Search what the visitor reads as well as the English, so it works in every language.
        text: (e) => `${e.title} ${e.body} ${tr(e.title)} ${tr(e.body)}`,
      }),
    [items, search.q, search.topic, search.sort, span?.start, span?.end, tr],
  );
  const page = changelogPage(shown, search.page ?? 1);
  const days = byDay(page.rows);
  // The newest day on record gets the green tab, wherever it lands in the current order.
  const latest = items.reduce((m, e) => (e.date > m ? e.date : m), "");
  const filtered = !!(search.q || search.topic || span);
  const setTopic = (t: ChangelogTopic | undefined) =>
    onSearch({ ...search, topic: t === search.topic ? undefined : t, page: undefined });

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
      <div className="card min-w-0 p-4 lg:sticky lg:top-[calc(var(--header-h)+4.5rem)] lg:self-start">
        <div className="grid grid-cols-[minmax(0,1fr)_9.5rem] gap-3 lg:block">
          <form
            role="search"
            onSubmit={(ev) => {
              ev.preventDefault();
              onSearch({ ...search, q: draft.trim() || undefined, page: undefined });
            }}
          >
            <label htmlFor={inputId} className="label-mono text-muted-foreground">
              {tr("Search changes")}
            </label>
            <input
              id={inputId}
              type="search"
              value={draft}
              onChange={(ev) => {
                setDraft(ev.target.value);
                onSearch(
                  { ...search, q: ev.target.value.trim() || undefined, page: undefined },
                  true,
                );
              }}
              placeholder={tr("e.g. calls, compare, speed")}
              autoComplete="off"
              className="field mt-1 h-11 w-full px-3 font-mono text-sm"
            />
          </form>
          <div className="lg:mt-5">
            <label htmlFor={sortId} className="label-mono block text-muted-foreground">
              {tr("Sort")}
            </label>
            <select
              id={sortId}
              value={search.sort ?? "newest"}
              onChange={(ev) =>
                onSearch({
                  ...search,
                  sort:
                    ev.target.value === "oldest" || ev.target.value === "busiest"
                      ? ev.target.value
                      : undefined,
                  page: undefined,
                })
              }
              className="field mt-1 h-11 w-full px-3 font-mono text-sm"
            >
              <option value="newest">{tr("Newest first")}</option>
              <option value="oldest">{tr("Oldest first")}</option>
              <option value="busiest">{tr("Busiest days first")}</option>
            </select>
          </div>
        </div>
        <div className="mt-3 lg:mt-5">
          <label htmlFor={whenId} className="label-mono block text-muted-foreground">
            {tr("When")}
          </label>
          <select
            id={whenId}
            value={search.when ?? ""}
            onChange={(ev) =>
              onSearch({
                ...search,
                when: ev.target.value || undefined,
                from: ev.target.value === "range" ? search.from : undefined,
                to: ev.target.value === "range" ? search.to : undefined,
                page: undefined,
              })
            }
            className="field mt-1 h-11 w-full px-3 font-mono text-sm"
          >
            <option value="">{tr("Any time")}</option>
            <option value="7d">{tr("Last 7 days")}</option>
            <option value="30d">{tr("Last 30 days")}</option>
            {months.map((m) => (
              <option key={m.month} value={m.month}>
                {monthName(m.month, tag)} ({m.count})
              </option>
            ))}
            <option value="range">{tr("Pick dates…")}</option>
          </select>
          {search.when === "range" ? (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label htmlFor={fromId} className="label-mono block text-muted-foreground">
                  {tr("From")}
                </label>
                <input
                  id={fromId}
                  type="date"
                  value={search.from ?? ""}
                  min={months.at(-1) ? `${months.at(-1)!.month}-01` : undefined}
                  max={search.to}
                  onChange={(ev) =>
                    onSearch(
                      { ...search, from: ev.target.value || undefined, page: undefined },
                      true,
                    )
                  }
                  className="field mt-1 h-11 w-full min-w-0 px-2 font-mono text-sm"
                />
              </div>
              <div className="min-w-0">
                <label htmlFor={toId} className="label-mono block text-muted-foreground">
                  {tr("To")}
                </label>
                <input
                  id={toId}
                  type="date"
                  value={search.to ?? ""}
                  min={search.from}
                  onChange={(ev) =>
                    onSearch({ ...search, to: ev.target.value || undefined, page: undefined }, true)
                  }
                  className="field mt-1 h-11 w-full min-w-0 px-2 font-mono text-sm"
                />
              </div>
            </div>
          ) : null}
        </div>
        <fieldset className="mt-4 min-w-0 lg:mt-5">
          <legend className="label-mono text-muted-foreground">{tr("Topic")}</legend>
          <div className="-mx-4 mt-2 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:items-stretch lg:overflow-visible lg:px-0">
            <button
              type="button"
              aria-pressed={!search.topic}
              onClick={() => setTopic(undefined)}
              className={cn(
                "label-mono inline-flex min-h-11 shrink-0 items-center justify-between gap-3 whitespace-nowrap border px-3 transition-colors md:min-h-9",
                !search.topic
                  ? "is-on border-signal"
                  : "border-border text-muted-foreground hover:border-signal hover:text-foreground",
              )}
            >
              <span>{tr("All")}</span>
              <span className="tabular-nums opacity-70">{items.length}</span>
            </button>
            {CHANGELOG_TOPICS.filter((t) => counts[t] > 0).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={search.topic === t}
                onClick={() => setTopic(t)}
                className={cn(
                  "label-mono inline-flex min-h-11 shrink-0 items-center justify-between gap-3 whitespace-nowrap border px-3 transition-colors md:min-h-9",
                  search.topic === t
                    ? "is-on border-signal"
                    : "border-border text-muted-foreground hover:border-signal hover:text-foreground",
                )}
              >
                <span>{tr(TOPIC_LABELS[t])}</span>
                <span className="tabular-nums opacity-70">{counts[t]}</span>
              </button>
            ))}
          </div>
        </fieldset>
        {filtered ? (
          <button
            type="button"
            className="btn-ghost mt-5"
            onClick={() => onSearch({ sort: search.sort })}
          >
            {tr("Clear filters")}
          </button>
        ) : null}
      </div>

      <div className="min-w-0">
        <h2 className="display-md">{heading}</h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="label-mono text-muted-foreground" aria-live="polite">
            {shown.length === 0
              ? tr("No changes match")
              : tr("{from}–{to} of {total} changes", {
                  from: page.from + 1,
                  to: page.from + page.rows.length,
                  total: shown.length,
                })}
          </p>
          <Pager
            page={page.page}
            pages={page.pages}
            onPage={(p) => onSearch({ ...search, page: p > 1 ? p : undefined })}
            label={tr("Changelog entries, pages, top")}
            compact
          />
        </div>
        {shown.length === 0 ? (
          <StateBox className="mt-6">
            {tr("Nothing matches these filters. Try fewer words, another topic or wider dates.")}
          </StateBox>
        ) : (
          <ol className="mt-4 grid gap-4">
            {days.map((d, i) => (
              <li key={`${d.date}-${d.entries[0]?.title}`}>
                <article className="card" aria-labelledby={`day-${d.date}-${i}`}>
                  <header className="flex flex-wrap items-start justify-between gap-2 pe-6">
                    <h3
                      id={`day-${d.date}-${i}`}
                      className="card-tab"
                      data-tone={latest === d.date ? "signal" : undefined}
                    >
                      <time dateTime={d.date}>
                        {weekday(d.date, tag)} · {day(d.date, tag)}
                      </time>
                      {latest === d.date ? <span>· {tr("Latest")}</span> : null}
                    </h3>
                    <span className="label-mono pt-1.5 text-muted-foreground">
                      {d.entries.length === 1
                        ? tr("1 change")
                        : tr("{n} changes", { n: d.entries.length })}
                    </span>
                  </header>
                  <ol className="mt-1">
                    {d.entries.map((e) => (
                      <Entry key={entryId(e)} e={e} onTopic={setTopic} />
                    ))}
                  </ol>
                </article>
              </li>
            ))}
          </ol>
        )}
        <Pager
          page={page.page}
          pages={page.pages}
          onPage={(p) => onSearch({ ...search, page: p > 1 ? p : undefined })}
          label={tr("Changelog entries, pages")}
          className="mt-8"
        />
      </div>
    </div>
  );
}

export type ChangelogTab = "new" | "method";

/** Old links such as /changelog#method pointed at one long page: forward them. */
function useForwardOldAnchors(tab: ChangelogTab) {
  const navigate = useNavigate();
  useEffect(() => {
    const id = hashId(window.location.hash);
    if (tab === "new" && (id === "method" || id.startsWith("method-")))
      void navigate({
        to: "/changelog/method",
        ...(id === "method" ? {} : { hash: id }),
        replace: true,
      });
    if (tab === "method" && (id === "whats-new" || id.startsWith("new-")))
      void navigate({
        to: "/changelog",
        ...(id === "whats-new" ? {} : { hash: id }),
        replace: true,
      });
  }, [tab, navigate]);
}

export function ChangelogPage({
  tab,
  search,
  onSearch,
}: {
  tab: ChangelogTab;
  search: ChangelogSearch;
  onSearch: (next: ChangelogSearch, replace?: boolean) => void;
}) {
  const tr = useT();
  useForwardOldAnchors(tab);
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              {tab === "new" ? (
                <span>{tr("Changelog")}</span>
              ) : (
                <Link to="/changelog">{tr("Changelog")}</Link>
              )}
              {tab === "method" ? <span>{tr("Method changes")}</span> : null}
            </Breadcrumbs>
          }
          label={tr("Updates")}
          title={tab === "new" ? tr("Changelog") : tr("Method changes")}
          intro={
            tab === "new"
              ? tr(
                  "What shipped, and every change to how Omnivarus measures. Rule changes are dated so you can tell which rules a number or a call was made under.",
                )
              : tr(
                  "Every dated change to scoring, labels, thresholds, filters and data sources, so you can tell which rules a number or a call was made under.",
                )
          }
        />
        <nav
          aria-label={tr("Changelog links")}
          className="label-mono mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1 [&_a]:inline-flex [&_a]:min-h-6 [&_a]:items-center"
        >
          <Link to="/roadmap" className={A}>
            {tr("What's next")}
          </Link>
          <a href="/feeds/changelog.xml" className={A}>
            {tr("RSS: changelog")}
          </a>
          <a href="/feeds/calls.xml" className={A}>
            {tr("RSS: calls")}
          </a>
        </nav>
      </div>
      <PageTabs
        label={tr("Changelog pages")}
        tabs={[
          { id: "new", label: tr("What's new"), to: "/changelog" },
          { id: "method", label: tr("Method changes"), to: "/changelog/method" },
        ]}
        current={tab}
        className="mt-6"
      />
      {tab === "method" ? (
        <p className="mt-8 max-w-3xl leading-relaxed text-muted-foreground">
          <Rich
            text={msg(
              "Changes to scoring, labels, thresholds, filters and data sources. The current rules are on the <0>Method page</0>.",
            )}
            parts={[<Link to="/docs" className={A} />]}
          />
        </p>
      ) : null}
      <section id={tab === "new" ? "whats-new" : "method"}>
        <Changes
          items={tab === "new" ? PRODUCT_CHANGES : METHOD_CHANGES}
          search={search}
          onSearch={onSearch}
          heading={tab === "new" ? tr("What's new") : tr("Method changes")}
        />
      </section>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { Breadcrumbs, DocsLink, PageHeader, Panel, Tile, TileGrid } from "@/components/kit";
import { CHROME_P256_CUTOFF } from "@/lib/evidence";

import { msg, useT, useNum } from "@/i18n";
export const Route = createFileRoute("/qday/")({
  head: () => ({
    meta: [
      { title: "Q-Day clock — Omnivarus" },
      {
        name: "description",
        content:
          "Harvest now, decrypt later, and the new NIST standards ML-KEM and ML-DSA, explained in plain words, with the dates that are actually known.",
      },
      { property: "og:title", content: previewText("Q-Day clock — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "What Q-Day is, why it matters today, and how ready open-source libraries are.",
        ),
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QDayClock,
});

const DAY = 86_400_000;
const STANDARDS_OUT = Date.UTC(2024, 7, 13);
const DEPRECATED = Date.UTC(2030, 11, 31);
const DISALLOWED = Date.UTC(2035, 11, 31);
const wholeDays = (ms: number) => Math.max(0, Math.floor(ms / DAY));

const STANDARDS = [
  {
    name: "ML-KEM",
    fips: "FIPS 203",
    was: "Kyber",
    does: msg("Agrees on a shared secret key between two sides."),
    replaces: msg("RSA and elliptic-curve key exchange (ECDH, X25519)."),
  },
  {
    name: "ML-DSA",
    fips: "FIPS 204",
    was: "Dilithium",
    does: msg("Signs things so others can check who made them."),
    replaces: msg("RSA and elliptic-curve signatures (ECDSA, Ed25519)."),
  },
];

function QDayClock() {
  const tr = useT();
  const num = useNum();
  const days = (ms: number) => num(wholeDays(ms));
  const now = Date.now();
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <Link to="/scanner">{tr("Scanner")}</Link>
              <span>{tr("Q-Day clock")}</span>
            </Breadcrumbs>
          }
          label={tr("Post-quantum, in plain words")}
          title={tr("Q-Day clock")}
          intro={tr(
            "Q-Day is the day a quantum computer becomes able to break the public-key encryption most software relies on today. Nobody knows that date. These are the dates that are known.",
          )}
        >
          <Link
            to="/qday/leaderboard"
            className="label-mono mt-6 inline-flex min-h-11 items-center bg-signal px-5 font-bold text-primary-foreground"
          >
            {tr("See the readiness leaderboard")}
          </Link>
        </PageHeader>

        <TileGrid card className="mt-10 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <Tile
            label={tr("Q-Day itself")}
            info="qday"
            value="Unknown"
            tone="muted"
            hint={tr("No public estimate is reliable. Anyone giving a date is guessing.")}
          />
          <Tile
            label={tr("Days since the standards")}
            value={<span suppressHydrationWarning>{days(now - STANDARDS_OUT)}</span>}
            tone="signal"
            hint={tr("NIST published ML-KEM and ML-DSA on 13 Aug 2024.")}
          />
          <Tile
            label={tr("Days to deprecation")}
            value={<span suppressHydrationWarning>{days(DEPRECATED - now)}</span>}
            hint={tr(
              "NIST's draft transition plan (IR 8547) deprecates today's RSA and elliptic-curve strengths after 2030.",
            )}
          />
          <Tile
            label={tr("Days to the cut-off")}
            value={<span suppressHydrationWarning>{days(DISALLOWED - now)}</span>}
            hint={tr("The same draft plan disallows them after 2035.")}
          />
        </TileGrid>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "The 2030 and 2035 dates come from a NIST draft and can still change. They are planning deadlines, not a forecast of Q-Day.",
          )}
        </p>

        <section aria-labelledby="second-clock" className="card card-wide mt-14">
          <p className="card-tab" data-tone="warn">
            {tr("December 2026 · a second clock")}
          </p>
          <div className="grid grid-cols-1 gap-8 p-6 pt-4 md:grid-cols-[minmax(0,1fr)_16rem]">
            <div>
              <h2 id="second-clock" className="display-md">
                {tr("256-bit elliptic curves are now under watch")}
              </h2>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                <p>
                  {tr(
                    "On 2 December the NSA told national security systems to speed up their move to post-quantum cryptography, citing discoveries that AI labs had disclosed privately, and asked for an inventory of every elliptic curve other than P-384 and P-521. Anthropic and OpenAI said the new standards ML-KEM and ML-DSA are not affected.",
                  )}
                </p>
                <p>
                  <span className="text-foreground">
                    {tr(
                      "Chrome stops trusting certificate chains that include a P-256 CA key on 15 March 2027.",
                    )}
                  </span>{" "}
                  {tr(
                    "Germany's BSI advised on 18 December moving 256-bit curves to at least 384 bits as a precaution.",
                  )}
                </p>
                <p>
                  {tr(
                    'What is not known: nothing public shows a 256-bit curve broken, and no attack has been published. Omnivarus marks these curves "under watch", never "broken", and the label does not change any score.',
                  )}
                </p>
              </div>
              <div className="mt-4">
                <DocsLink to="december-2026">
                  {tr("What changed in December 2026, with sources")}
                </DocsLink>
              </div>
            </div>
            <dl className="self-start border-t border-border pt-4 md:border-t-0 md:border-s md:ps-6 md:pt-0">
              <Tile
                className="px-0"
                label={tr("Days to Chrome's P-256 cut-off")}
                value={<span suppressHydrationWarning>{days(CHROME_P256_CUTOFF - now)}</span>}
                tone="signal"
                hint={tr("15 Mar 2027, 00:00 UTC. Chrome Root Program announcement, 3 Dec 2026.")}
              />
            </dl>
          </div>
        </section>

        <h2 className="sr-only">{tr("Why it matters")}</h2>
        <div className="mt-14 grid grid-cols-1 gap-12 md:grid-cols-2">
          <Panel title={tr("Harvest now, decrypt later")} info="hndl">
            <div className="card mt-3 space-y-4 p-5 text-sm leading-relaxed text-muted-foreground">
              <p>
                {tr("An attacker does not need a quantum computer today. They can")}{" "}
                <span className="text-foreground">
                  {tr("record encrypted traffic and stolen files now")}
                </span>
                {tr(", store them, and decrypt them years later once the machine exists.")}
              </p>
              <p>
                {tr('So the question is not "when is Q-Day?" but')}{" "}
                <span className="text-foreground">
                  {tr('"how long must this data stay secret?"')}
                </span>{" "}
                {tr(
                  "Medical records, source code, keys and contracts that still matter in ten years are already exposed if they travel under RSA or elliptic-curve key exchange today.",
                )}
              </p>
              <p>
                {tr(
                  "Signatures are different: a forged signature only helps an attacker once the machine exists. That is why key exchange is being upgraded first.",
                )}
              </p>
            </div>
          </Panel>
          <Panel title={tr("What breaks, what holds")}>
            <ul className="card mt-3 space-y-3 p-5 text-sm leading-relaxed text-muted-foreground">
              <li>
                <span className="text-warn">{tr("Breaks:")}</span>{" "}
                {tr(
                  "RSA, Diffie-Hellman and elliptic-curve cryptography (ECDSA, ECDH, Ed25519, X25519). A large quantum computer solves the maths they rest on. 256-bit curves are also under a separate, unconfirmed watch since December 2026 (above).",
                )}
              </li>
              <li>
                <span className="text-signal">{tr("Holds, with bigger sizes:")}</span>{" "}
                {tr(
                  "symmetric encryption and hashes such as AES-256 and SHA-384. Quantum computers only weaken them.",
                )}
              </li>
              <li>
                <span className="text-signal">{tr("Built for it:")}</span>{" "}
                {tr("the new NIST standards below, which rest on different maths.")}
              </li>
            </ul>
          </Panel>
        </div>

        <div className="mt-14">
          <h2 className="label-mono text-muted-foreground">{tr("// The two standards to know")}</h2>
          <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {STANDARDS.map((s) => (
              <li key={s.name} className="card">
                <p className="card-tab" data-tone="hot">
                  {tr("{fips} · formerly {was}", { fips: s.fips, was: s.was })}
                </p>
                <div className="px-6 pb-6 pt-4">
                  <p className="display-lg text-signal">{s.name}</p>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div>
                      <dt className="label-mono text-muted-foreground">{tr("What it does:")}</dt>
                      <dd className="mt-1">{tr(s.does)}</dd>
                    </div>
                    <div className="border-t border-border pt-3">
                      <dt className="label-mono text-muted-foreground">
                        {tr("What it replaces:")}
                      </dt>
                      <dd className="mt-1">{tr(s.replaces)}</dd>
                    </div>
                  </dl>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "A third standard, SLH-DSA (FIPS 205), is a slower backup signature scheme built only on hashes. Many projects first ship a hybrid: an old algorithm and a new one together, so breaking one is not enough.",
            )}
          </p>
        </div>

        <div className="mt-14">
          <h2 className="label-mono text-muted-foreground">{tr("// What to do about it")}</h2>
          <ol className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {(
              [
                [
                  "01",
                  msg("Find it"),
                  msg(
                    "List where your project uses RSA or elliptic curves, in its own code and in what it depends on.",
                  ),
                ],
                [
                  "02",
                  msg("Rank it"),
                  msg("Start with key exchange protecting data that must stay secret for years."),
                ],
                [
                  "03",
                  msg("Move it"),
                  msg(
                    "Upgrade to libraries that already ship ML-KEM and ML-DSA, hybrid first where offered.",
                  ),
                ],
              ] as const
            ).map(([n, title, text]) => (
              <li key={n} className="card">
                <p className="card-tab num">
                  <span className="sr-only">{tr("Step")} </span>
                  {n}
                </p>
                <div className="px-6 pb-6 pt-4">
                  <p className="display-sm">{tr(title)}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{tr(text)}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/qday/leaderboard" className="btn-line">
              {tr("Which libraries are ready")}
            </Link>
            <Link to="/scanner" className="btn-ghost">
              {tr("Scan a repository")}
            </Link>
          </div>
          <p className="mt-6 text-xs text-muted-foreground">
            {tr(
              "This page is a plain-words overview, not security advice. Omnivarus's scores are first-pass readings, not a security audit.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

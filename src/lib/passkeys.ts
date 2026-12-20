// Identity and passkeys: chapter 2 of the technology-watch plan, beside supply chain and agent security.
// Client-safe pure rules. Inputs are read live (dependency list, README, topics) and never stored.
// Evidence ladder as on Q-Day: Mentioned (words in the README prose or topics) and Implemented (a known
// passkey / WebAuthn / phishing-resistant sign-in dependency). Verified and Adopted stay empty:
// Omnivarus has no independent test source and no adoption measure. Nothing here feeds any score.
import { readmeProse } from "./agentsec";
import { parsePurl } from "./pq";
import { msg } from "@/i18n/messages";

type Dep = { eco: string; names: string[] };

export type PasskeyId = "passkeys" | "keys" | "passwordless";

/** Adding or removing a library or a wording rule here is a METHOD change: log it in the changelog. */
export const PASSKEY_METHODS: {
  id: PasskeyId;
  label: string;
  what: string;
  words: RegExp[];
  deps: Dep[];
}[] = [
  {
    id: "passkeys",
    label: msg("Passkeys and WebAuthn"),
    what: msg(
      "Sign-in with a passkey: a key pair kept on the device, bound to the real site, so a fake page cannot collect it.",
    ),
    words: [/\bpass[- ]?keys?\b/i, /\bweb[- ]?authn\b/i, /\bfido ?2\b/i],
    deps: [
      {
        eco: "npm",
        names: [
          "@simplewebauthn/server",
          "@simplewebauthn/browser",
          "@github/webauthn-json",
          "@passwordless-id/webauthn",
          "fido2-lib",
          "webauthn-json",
          "react-native-passkey",
          "react-native-passkeys",
        ],
      },
      { eco: "pypi", names: ["webauthn", "fido2", "py-webauthn", "django-passkeys"] },
      {
        eco: "golang",
        names: [
          "github.com/go-webauthn/webauthn",
          "github.com/duo-labs/webauthn",
          "github.com/descope/virtualwebauthn",
        ],
      },
      {
        eco: "cargo",
        names: ["webauthn-rs", "webauthn-rs-core", "passkey", "passkey-authenticator"],
      },
      {
        eco: "maven",
        names: ["com.yubico/webauthn-server-core", "com.webauthn4j/webauthn4j-core"],
      },
      { eco: "gem", names: ["webauthn", "devise-passkeys"] },
      {
        eco: "composer",
        names: ["web-auth/webauthn-lib", "lbuchs/webauthn", "spatie/laravel-passkeys"],
      },
      { eco: "nuget", names: ["fido2", "fido2.aspnet", "fido2.models"] },
    ],
  },
  {
    id: "keys",
    label: msg("Hardware security keys"),
    what: msg(
      "Sign-in or a second step with a physical key (YubiKey and similar), over FIDO U2F or CTAP.",
    ),
    words: [
      /\b(?:hardware|fido|u2f) (?:security )?keys?\b/i,
      /\bsecurity keys?\b/i,
      /\byubi ?keys?\b/i,
      /\bu2f\b/i,
      /\bctap ?2?\b/i,
    ],
    deps: [
      { eco: "npm", names: ["u2f", "u2f-api", "@yubico/u2f-api"] },
      { eco: "pypi", names: ["python-u2flib-server", "yubikey-manager", "ctap-keyring-device"] },
      {
        eco: "golang",
        names: [
          "github.com/tstranex/u2f",
          "github.com/keys-pub/go-libfido2",
          "github.com/flynn/u2f",
        ],
      },
      { eco: "cargo", names: ["ctap-hid-fido2", "authenticator", "u2f", "libfido2"] },
      { eco: "maven", names: ["com.yubico/u2flib-server-core", "com.yubico/yubikit-fido"] },
    ],
  },
  {
    id: "passwordless",
    label: msg("Phishing-resistant sign-in service"),
    what: msg(
      "A sign-in kit or service built around passkeys, so the app does not handle passwords itself.",
    ),
    words: [/\bphishing[- ]resistan(?:t|ce)\b/i, /\bpasswordless\b/i, /\bunphishable\b/i],
    deps: [
      {
        eco: "npm",
        names: [
          "@teamhanko/hanko-elements",
          "@teamhanko/hanko-frontend-sdk",
          "@corbado/web-js",
          "@corbado/react",
          "@corbado/node-sdk",
          "@passwordlessdev/passwordless-client",
          "@passage-identity/passage-js",
          "@passage-identity/passage-node",
          "@bitwarden/passwordless",
        ],
      },
      { eco: "pypi", names: ["passwordless", "passageidentity", "corbado-python"] },
      { eco: "nuget", names: ["passwordless", "passwordless.aspnetcore"] },
      { eco: "golang", names: ["github.com/teamhanko/hanko/backend"] },
    ],
  },
];

export type PasskeyInput = {
  /** Package URLs from GitHub's dependency graph, or null when GitHub has none. */
  purls: string[] | null;
  readme: string | null;
  topics: string[];
};

export type PasskeyLevel = "none" | "mentioned" | "implemented";

export type PasskeyView = { id: PasskeyId; label: string; what: string; level: PasskeyLevel };

export type PasskeyEvidence = {
  /** The highest step any method reaches. */
  level: PasskeyLevel;
  mentioned: boolean;
  implemented: boolean;
  methods: PasskeyView[];
  depsAvailable: boolean;
  readmeRead: boolean;
  /** Always false until an independent test source exists. */
  verified: false;
  /** Always null until real-world use is measured. */
  adopted: null;
};

function depSet(purls: string[] | null): Set<string> {
  const s = new Set<string>();
  for (const purl of purls ?? []) {
    const p = parsePurl(purl);
    if (p) s.add(`${p.eco}:${p.name}`);
  }
  return s;
}

const hasAny = (deps: Set<string>, list: Dep[]) =>
  list.some((d) => d.names.some((n) => deps.has(`${d.eco}:${n.toLowerCase()}`)));

export function passkeyEvidence(input: PasskeyInput): PasskeyEvidence {
  const deps = depSet(input.purls);
  // Code blocks, HTML and badges are stripped, so an install snippet is not read as a claim.
  const prose = input.readme ? readmeProse(input.readme) : "";
  const topicText = input.topics.join(" ").toLowerCase().replace(/-/g, " ");
  const methods = PASSKEY_METHODS.map((m): PasskeyView => {
    const implemented = hasAny(deps, m.deps);
    const mentioned = m.words.some((w) => w.test(prose) || w.test(topicText));
    return {
      id: m.id,
      label: m.label,
      what: m.what,
      level: implemented ? "implemented" : mentioned ? "mentioned" : "none",
    };
  });
  const implemented = methods.some((m) => m.level === "implemented");
  const mentioned = implemented || methods.some((m) => m.level === "mentioned");
  return {
    level: implemented ? "implemented" : mentioned ? "mentioned" : "none",
    mentioned,
    implemented,
    methods,
    depsAvailable: input.purls !== null,
    readmeRead: input.readme !== null,
    verified: false,
    adopted: null,
  };
}

export const PASSKEY_WORD: Record<PasskeyLevel, string> = {
  none: msg("No evidence found"),
  mentioned: "Mentioned",
  implemented: "Implemented",
};

/** The four steps of the ladder, in order, with what each means on this panel. */
export const PASSKEY_STEPS = [
  {
    id: "mentioned",
    label: "Mentioned",
    rule: msg(
      "The README text or the repo's topics name passkeys, WebAuthn, FIDO2, security keys or phishing-resistant sign-in. Words alone prove nothing about use.",
    ),
  },
  {
    id: "implemented",
    label: "Implemented",
    rule: msg(
      "The repo depends on a known passkey, WebAuthn or phishing-resistant sign-in library, read from GitHub's dependency list. Code that writes its own WebAuthn stays at Mentioned, because Omnivarus does not read source code.",
    ),
  },
  {
    id: "verified",
    label: "Verified",
    rule: msg(
      "Independently tested, for example a FIDO conformance result. Omnivarus has no independent test source yet, so nothing reaches this step.",
    ),
  },
  {
    id: "adopted",
    label: "Adopted",
    rule: msg("Measurable use by real accounts. Not measured, so nothing reaches this step."),
  },
] as const;

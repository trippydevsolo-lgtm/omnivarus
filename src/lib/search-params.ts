// Address-bar (search param) rules for the pages, without zod. Route search rules sit in the one
// script every page loads, so using zod for them put its ~84 KB on every visit. Each field reads
// like the zod rule it replaced: a value of the wrong type or outside the limits becomes
// undefined (or the field's default), the same as `.optional().catch(undefined)` did.
export type Field<T> = (value: unknown) => T;

export const str =
  (opts: { max?: number; re?: RegExp } = {}): Field<string | undefined> =>
  (v) =>
    typeof v === "string" &&
    (opts.max === undefined || v.length <= opts.max) &&
    (!opts.re || opts.re.test(v))
      ? v
      : undefined;

export const int =
  (opts: { min?: number; max?: number } = {}): Field<number | undefined> =>
  (v) =>
    typeof v === "number" &&
    Number.isInteger(v) &&
    (opts.min === undefined || v >= opts.min) &&
    (opts.max === undefined || v <= opts.max)
      ? v
      : undefined;

export const bool = (): Field<boolean | undefined> => (v) =>
  typeof v === "boolean" ? v : undefined;

export const oneOf =
  <const T extends readonly string[]>(list: T): Field<T[number] | undefined> =>
  (v) =>
    typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T[number]) : undefined;

/** The field's value, or `fallback` when it is missing or invalid (zod's `.default(x).catch(x)`). */
export const withDefault =
  <T>(field: Field<T | undefined>, fallback: T): Field<T> =>
  (v) =>
    field(v) ?? fallback;

type Shape = Record<string, Field<unknown>>;
type OptionalKeys<S extends Shape> = {
  [K in keyof S]: undefined extends ReturnType<S[K]> ? K : never;
}[keyof S];
/** The page's search: fields that can be missing are optional, fields with a default are not. */
export type SearchOf<S extends Shape> = {
  [K in Exclude<keyof S, OptionalKeys<S>>]: ReturnType<S[K]>;
} & {
  [K in OptionalKeys<S>]?: ReturnType<S[K]>;
};
type Flat<T> = { [K in keyof T]: T[K] };

/**
 * A route's validateSearch from a shape of fields, in the router's adapter form: links may leave
 * any field out, and missing or invalid fields are left out of what the page gets (or take their
 * default). Unknown keys are dropped, as zod did.
 */
export function searchRules<S extends Shape>(shape: S) {
  type Out = Flat<SearchOf<S>>;
  const parse = (input: unknown): Out => {
    const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(shape)) {
      const value = shape[key]!(raw[key]);
      if (value !== undefined) out[key] = value;
    }
    return out as Out;
  };
  return { parse, types: {} as { input: Partial<Out>; output: Out } };
}

/** What a page gets from its search rules. */
export type SearchFrom<R extends { parse: (input: unknown) => unknown }> = ReturnType<R["parse"]>;

import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

import { localeFromCookie, type Locale } from "./locales";

/** The visitor's saved language: from the request on the server, from document.cookie in the browser. */
export const readLocale = createIsomorphicFn()
  .server((): Locale => localeFromCookie(getRequestHeader("cookie")))
  .client((): Locale => localeFromCookie(document.cookie));

import { createServerFn } from "@tanstack/react-start";

import { contactInput } from "./contact.schema";
import { sendContact } from "./contact.server";

/** Public. Rules live in contact.ts; the server decides, never the browser. */
export const submitContact = createServerFn({ method: "POST" })
  .inputValidator((d) => contactInput.parse(d))
  .handler(async ({ data }) => sendContact(data));

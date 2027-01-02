// The contact form's input rules (zod). Only the server function imports this, so the contact
// page and every other page keep zod out of their first script.
import { z } from "zod";

import { CONTACT_TOPICS, MAX_MESSAGE, MAX_NAME, MIN_MESSAGE } from "./contact";

export const contactInput = z.object({
  name: z.string().trim().max(MAX_NAME).default(""),
  email: z.string().trim().email().max(200),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(MIN_MESSAGE).max(MAX_MESSAGE),
  page: z.string().trim().max(200).default(""),
  /** Hidden field: people leave it empty, bots fill it in. */
  website: z.string().max(200).default(""),
  /** Milliseconds since the form opened, measured in the browser. */
  elapsed: z.number().int().nonnegative().default(0),
});
export type ContactInput = z.infer<typeof contactInput>;

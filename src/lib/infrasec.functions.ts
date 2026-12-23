import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readInfraSafety } from "./infrasec.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Container and infrastructure patterns from Dockerfiles, Compose, Kubernetes and Terraform. Public, read live. */
export const getInfraSafety = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readInfraSafety(data.owner, data.name));

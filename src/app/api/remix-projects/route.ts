import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { listRemixProjects, saveRemixProject } from "@/lib/services/tool-service";
import { remixProjectSchema } from "@/lib/validation";

const projectInput = remixProjectSchema.extend({ id: z.string().cuid().optional() });

export const GET = withApiGuard(async (_request, ctx) => ok(await listRemixProjects(ctx.userId!)), { auth: true });

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, projectInput);
  if (parsed.error) return parsed.error;
  return ok(await saveRemixProject(ctx.userId!, parsed.data), 201);
}, { auth: true });

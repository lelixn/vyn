import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

export class BackgroundRemovalUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackgroundRemovalUnavailableError";
  }
}

/**
 * The node package ships model metadata but serverless file tracing does not
 * reliably include the large model chunks. IMG.LY hosts version-matched chunks
 * over HTTPS, so load them from there instead of `node_modules` at runtime.
 */
const IMGLY_ASSETS_URL = "https://staticimgly.com/@imgly/background-removal-data/1.4.5/dist/";

/**
 * Real segmentation only. No heuristic or simulated alpha is used.
 * - `imgly`: local ONNX model, assets cached by the library.
 * - `removebg`: the official remove.bg HTTP API (needs REMOVEBG_API_KEY).
 */
export async function removeBackground(bytes: Buffer, filename = "image.png"): Promise<Buffer> {
  const env = getServerEnv();

  if (env.BACKGROUND_REMOVAL_PROVIDER === "removebg") {
    if (!env.REMOVEBG_API_KEY) {
      throw new BackgroundRemovalUnavailableError("REMOVEBG_API_KEY is not configured");
    }
    const form = new FormData();
    form.append("image_file", new Blob([Uint8Array.from(bytes)], { type: "image/png" }), filename);
    form.append("size", "auto");
    form.append("format", "png");

    const response = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: { "X-Api-Key": env.REMOVEBG_API_KEY },
      body: form,
      signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error({ status: response.status, detail: detail.slice(0, 300) }, "remove.bg failed");
      throw new BackgroundRemovalUnavailableError(`Segmentation provider returned ${response.status}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  try {
    const { removeBackground: segment } = await import("@imgly/background-removal-node");
    const blob = await segment(new Blob([Uint8Array.from(bytes)], { type: "image/png" }), {
      publicPath: IMGLY_ASSETS_URL,
      model: "small",
      output: { format: "image/png", quality: 0.95 },
      proxyToWorker: false,
    });
    return Buffer.from(await blob.arrayBuffer());
  } catch (error) {
    logger.error({ err: error }, "local background segmentation failed");
    throw new BackgroundRemovalUnavailableError(
      "Background segmentation is unavailable. Configure REMOVEBG_API_KEY or allow the segmentation model assets to download.",
    );
  }
}

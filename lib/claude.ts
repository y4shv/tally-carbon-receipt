import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const MODEL = "claude-opus-5-5";

let client: Anthropic | null = null;

export function demoForced(): boolean {
  return process.env.TALLY_DEMO === "1";
}

export type ImageInput = { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" };

/**
 * One structured, optionally multimodal call. Output is validated against the
 * Zod schema; server-side fallbacks keep the request alive if the model declines.
 */
export async function askStructured<T extends z.ZodType>(schema: T, system: string, text: string, image?: ImageInput): Promise<z.infer<T>> {
  client ??= new Anthropic();
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (image) content.push({ type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } });
  content.push({ type: "text", text });
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system,
    messages: [{ role: "user", content }],
    output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined to read this receipt.");
  if (!res.parsed_output) throw new Error("Claude's reply could not be parsed.");
  return res.parsed_output as z.infer<T>;
}

export function describeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return "No valid Anthropic credentials on this server, so Tally used its built-in factors.";
  if (err instanceof Anthropic.RateLimitError) return "Claude is rate-limited right now, so Tally used its built-in factors.";
  if (err instanceof Anthropic.APIError) return `Claude API error (${err.status}), so Tally used its built-in factors.`;
  return "Claude isn't configured on this server, so Tally used its built-in factors.";
}

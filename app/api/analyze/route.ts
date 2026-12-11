import { NextResponse } from "next/server";
import { askStructured, demoForced, describeError, type ImageInput } from "@/lib/claude";
import { estimateList, SAMPLES } from "@/lib/estimate";
import { analyzePrompt, TALLY_SYSTEM } from "@/lib/prompts";
import { AnalysisSchema, type AnalyzeResponse } from "@/lib/types";

export const maxDuration = 120;

const round = (n: number) => Math.round(n * 100) / 100;

export async function POST(req: Request) {
  const body = (await req.json()) as { text?: string; image?: ImageInput };
  const text = body.text?.trim();
  if (!text && !body.image) return NextResponse.json({ error: "Add a receipt photo or type a few items first." }, { status: 400 });

  if (demoForced()) return NextResponse.json(fallback(text, body.image ? "Reading receipt photos needs Claude. Showing the sample weekly shop instead." : undefined));

  try {
    const a = await askStructured(AnalysisSchema, TALLY_SYSTEM, analyzePrompt(body.image ? "image" : "text", text), body.image);
    if (!a.items.length) return NextResponse.json({ error: "No grocery items found. Try a sharper, flatter photo of the receipt." }, { status: 422 });
    const items = a.items.map((i) => ({
      ...i,
      kg: round(Math.max(0, i.kg)),
      swap: i.swap && i.swap.kg <= i.kg * 0.7 ? { ...i.swap, kg: round(Math.max(0, i.swap.kg)) } : null,
    }));
    return NextResponse.json({ ...a, items, mode: "live", source: "claude" } satisfies AnalyzeResponse);
  } catch (err) {
    console.error("[tally/analyze]", err);
    const why = describeError(err);
    return NextResponse.json(fallback(text, body.image ? `${why} It can't read photos without Claude, so here's the sample weekly shop.` : why));
  }
}

function fallback(text: string | undefined, notice?: string): AnalyzeResponse {
  if (text) return { ...estimateList(text), mode: "demo", source: "estimate", notice };
  const s = SAMPLES[0];
  return { ...estimateList(s.text, s.store), mode: "demo", source: "sample", notice };
}

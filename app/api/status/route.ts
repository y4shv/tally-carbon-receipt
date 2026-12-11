import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { MODEL, demoForced } from "@/lib/claude";

export const dynamic = "force-dynamic";

/** Cheap credential check (Models API, no tokens billed) so the UI can label live vs demo honestly. */
export async function GET() {
  if (demoForced()) return NextResponse.json({ mode: "demo", model: MODEL });
  try {
    const client = new Anthropic();
    await client.models.retrieve(MODEL);
    return NextResponse.json({ mode: "live", model: MODEL });
  } catch {
    return NextResponse.json({ mode: "demo", model: MODEL });
  }
}

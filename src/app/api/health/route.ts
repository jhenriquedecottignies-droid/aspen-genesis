import { db, json } from "@/core/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const t0 = Date.now();
  try { await (await db())`SELECT 1`; return json({ ok: true, db_ms: Date.now() - t0, llm_configured: !!process.env.OPENAI_API_KEY }); }
  catch { return json({ ok: false }, 503); }
}

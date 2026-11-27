import { db, json } from "@/core/http";
export async function GET() {
  const t0 = Date.now();
  try { const sql = await db(); await sql`SELECT 1`; return json({ ok: true, db_ms: Date.now() - t0, llm_configured: !!process.env.OPENAI_API_KEY }); }
  catch (e) { const x = e as { code?: string; name?: string }; return json({ ok: false, error: x.code ?? x.name ?? "unknown" }, 503); }
}

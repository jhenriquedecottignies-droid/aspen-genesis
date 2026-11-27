import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Sql } from "./db";

export async function migrate(sql: Sql, dir = join(process.cwd(), "db/migrations")) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    await sql.unsafe(readFileSync(join(dir, f), "utf8"));
  }
}

import postgresDefault from "postgres";
import type postgresType from "postgres";
// Interop: under the Next server bundle the default import can be the module namespace instead of the function.
const postgres = ((postgresDefault as unknown as { default?: typeof postgresType }).default ?? postgresDefault) as typeof postgresType;

export type Sql = postgresType.Sql;
export type Tx = postgresType.TransactionSql;
let _sql: Sql | null = null;

export function getSql(): Sql {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    _sql = postgres(url, { max: 10, onnotice: () => {} });
  }
  return _sql;
}
export async function closeSql() {
  if (_sql) await _sql.end();
  _sql = null;
}

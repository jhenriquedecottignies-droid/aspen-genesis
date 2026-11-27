import { createHash } from "node:crypto";
import canonicalize from "canonicalize";

/** RFC 8785 (JCS) canonical JSON → SHA-256 hex. Binds authorization to execution. */
export function digest(value: unknown): string {
  const c = canonicalize(value);
  if (c === undefined) throw new Error("not canonicalizable");
  return createHash("sha256").update(c).digest("hex");
}
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

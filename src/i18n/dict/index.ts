import type { Lang } from "../index";
import dHome from "./d-home"; import dPassport from "./d-passport"; import dSecurity from "./d-security"; import dFlow from "./d-flow"; import dConvergence from "./d-convergence"; import twin from "./twin"; import start from "./start";
import shell from "./shell"; import home from "./home"; import convergence from "./convergence"; import products from "./products"; import ops from "./ops"; import info from "./info";
type D = Partial<Record<"pt" | "es", Record<string, string>>>;
const parts: D[] = [shell, home, convergence, products, ops, info, dHome, dPassport, dSecurity, dFlow, dConvergence, twin, start];   // later files win on duplicate keys
export const DICT: Record<Exclude<Lang, "en">, Record<string, string>> = { pt: {}, es: {} };
for (const p of parts) { Object.assign(DICT.pt, p.pt); Object.assign(DICT.es, p.es); }

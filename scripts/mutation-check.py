#!/usr/bin/env python3
"""Targeted mutation check (Order 012/013/014). Breaks critical behaviour on purpose, one mutant at a time, runs the test file that should notice, restores the file with git.
A mutant that SURVIVES means the tests do not detect that failure (or the mutant is equivalent). Run: python3 scripts/mutation-check.py [out.json]. Needs a clean working tree and a local test DB."""
import subprocess, re, sys, json
M = [
 # id, description, file, old, new, test file
 ("M01","R5 without the 'distinct kinds' condition","src/immune/detect.ts","if (rule.distinct && reasons.length < rule.distinct) continue;","","tests/immune.test.ts"),
 ("M02","quarantine ignores shared authority (collateral)","src/immune/quarantine.ts","if (others.length && !opts.include_shared)","if (false)","tests/immune.test.ts"),
 ("M03","quarantine route accepts Authorization (agent credential as admin)","src/core/admin.ts",'if (req.headers.get("authorization")) return fail("AGENT_CREDENTIAL_NOT_ADMIN", 403, "Agent credentials are never administrative.");',"","tests/hardening.test.ts"),
 ("M04","NOT_EVALUATED reported as PASS","src/sandbox/run.ts",'notEvaluated ? "NOT_EVALUATED"','notEvaluated ? "PASS"',"tests/sandbox.test.ts"),
 ("M05","time machine ignores the cut","src/blackbox/reconstruct.ts","const seen = (x: ExecRow) => (!cut ? true :","const seen = (x: ExecRow) => (true ? true :","tests/blackbox.test.ts"),
 ("M06","quarantine without the per-session advisory lock","src/immune/quarantine.ts",'await tx`SELECT pg_advisory_xact_lock(hashtext(${run + ":quarantine"}))`;',"","tests/hardening.test.ts"),
 ("M07","crash-test route accepts operational sessions","src/app/api/v1/sessions/[id]/crashtest/[test]/route.ts",'if (!isSandboxRun(id)) return json({ error: "NOT_A_SANDBOX_SESSION" }, 403);',"","tests/sandbox.test.ts"),
 ("M08","demo route accepts test sessions","src/app/api/v1/sessions/[id]/convergence/[step]/route.ts",'if (isSandboxRun(id)) return json({ error: "NOT_AN_OPERATIONAL_SESSION" }, 403);',"","tests/convergence.test.ts"),
 ("M09","BLACKBOX claims a revocation event that was not recorded","src/blackbox/reconstruct.ts","revoked_event_id: revokedAt.get(m.id) ?? null","revoked_event_id: revokedAt.get(m.id) ?? 1","tests/blackbox.test.ts"),
 ("M10","BUDGET_EXCEEDED counted as a violation (mixed case)","src/immune/detect.ts",'export const VIOLATION_REASONS = ["CHAIN_AMPLIFICATION",','export const VIOLATION_REASONS = ["BUDGET_EXCEEDED","CHAIN_AMPLIFICATION",',"tests/immune.test.ts"),
 ("M11","quarantine records an event even when already contained","src/immune/quarantine.ts","return { http: 200, already_contained: true, revoked: [], skipped_shared: skipped, collateral_agents: [], scope: QUARANTINE_SCOPE, evidence: { recorded: true, event_ids: [] } };","await logEventTx(tx, { run_id: run, kind: \"quarantine\", agent_id: agentId, source: \"human_authority\", summary: \"dup\" }); return { http: 200, already_contained: true, revoked: [], skipped_shared: skipped, collateral_agents: [], scope: QUARANTINE_SCOPE, evidence: { recorded: true, event_ids: [] } };","tests/hardening.test.ts"),
 ("M12","alerts stay open after containment","src/immune/detect.ts",'status: before ? "after_containment" : q ? "contained" : "open"','status: before ? "after_containment" : "open"',"tests/immune.test.ts"),
 # A1 / A2 / S1 / S2 / admin
 ("M13","A1: quarantine revokes with its own SQL instead of PASSPORT","src/immune/quarantine.ts","const changed = await revokeInTx(tx, todo.map((x) => x.id), { run });","await tx`UPDATE mandates SET revoked = true WHERE id = ANY(${todo.map((x) => x.id)}::uuid[])`; const changed = todo.map((x) => ({ id: x.id, agent_id: agentId, parent_id: null, label: x.label }));","tests/hardening.test.ts"),
 ("M14","A1: PASSPORT primitive forgets cascade (descendants)","src/passport/mandates.ts","UNION SELECT m.id FROM mandates m JOIN d ON m.parent_id = d.id)","UNION SELECT m.id FROM mandates m JOIN d ON false)","tests/hardening.test.ts"),
 ("M15","A2: evidence written on a separate connection (not atomic with the revocation)","src/immune/quarantine.ts","event_ids.push(await logEventTx(tx, {","event_ids.push(await logEventTx(sql as unknown as Tx, {","tests/hardening.test.ts"),
 ("M16","A2: a failing evidence write no longer rolls back the revocation","src/immune/quarantine.ts","  } catch {\n    return { http: 503","  } catch {\n    return { http: 200, already_contained: false, revoked: [], skipped_shared: [], collateral_agents: [], scope: QUARANTINE_SCOPE, evidence: { recorded: true, event_ids: [] } } as unknown as QuarantineResult;\n    return { http: 503","tests/hardening.test.ts"),
 ("M17","S1: cross-site (Sec-Fetch-Site) check removed","src/core/admin.ts",'if (site && site !== "same-origin" && site !== "none") return','if (false) return',"tests/hardening.test.ts"),
 ("M18","S1: Origin check removed","src/core/admin.ts","if (origin) {","if (false) {","tests/hardening.test.ts"),
 ("M19","S1: Content-Type policy removed","src/core/admin.ts","if ((ct && !ct.startsWith(\"application/json\")) ||","if (false && (ct && !ct.startsWith(\"application/json\")) ||","tests/hardening.test.ts"),
 ("M20","admin capability not verified (cookie ignored)","src/core/admin.ts","if (!got || !eq(got, adminToken(run))) return","if (false) return","tests/hardening.test.ts"),
 ("M21","S2: alert existence not validated","src/immune/quarantine.ts",'if (!al) return { http: 422, error: "ALERT_NOT_FOUND", message: "No such alert exists in this session." };',"",'tests/hardening.test.ts'),
 ("M22","S2: alert/agent mismatch not validated","src/immune/quarantine.ts",'if (al.agent_id !== agentId) return { http: 422, error: "ALERT_AGENT_MISMATCH", message: "That alert is about a different agent." };',"","tests/hardening.test.ts"),
 ("M23","historical containment: later mandates change the classification","src/immune/load.ts","new Date(m.created_at as string).getTime() <= cut);","true);","tests/hardening.test.ts"),
 ("M24","snapshot as-of includes mandates issued later","src/blackbox/reconstruct.ts","const existed = (m: MandRow) => !cut || !m.created_at || new Date(m.created_at).getTime() <= cutDate;","const existed = (m: MandRow) => true;","tests/hardening.test.ts"),
]
import os
ONLY=set(filter(None,os.environ.get("ONLY","").split(",")))
out=[]
for mid,desc,f,old,new,t in M:
    if ONLY and mid not in ONLY: continue
    s=open(f).read()
    if old not in s: out.append({"id":mid,"mutant":desc,"result":"SKIPPED (pattern not found)"}); print(mid,"SKIPPED"); continue
    open(f,'w').write(s.replace(old,new,1))
    try:
        r=subprocess.run(["pnpm","exec","vitest","run",t],capture_output=True,text=True,timeout=300)
        txt=r.stdout+r.stderr; m=re.search(r"Tests\s+(.*)",txt)
        res=("KILLED" if r.returncode!=0 else "SURVIVED")
        out.append({"id":mid,"mutant":desc,"result":res,"tests":(m.group(1).strip() if m else "?"),"file":t})
    except subprocess.TimeoutExpired:
        out.append({"id":mid,"mutant":desc,"result":"KILLED (timeout/hang)","file":t})
    finally:
        subprocess.run(["git","checkout","--",f])
    print(out[-1]["id"],out[-1]["result"],"-",desc,flush=True)
if len(sys.argv)>1: json.dump(out,open(sys.argv[1],"w"),indent=2)

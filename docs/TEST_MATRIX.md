# Test traceability matrix (T01–T26) and suite totals

Generated 2026-11-27 from vitest JSON reports of commit `93b00f2`. ✅ = passed. **local** = Postgres 16 container; **Neon isolated** = schema-only branch `audit-ordem-005` (separate from the public database), **one uninterrupted full run**. T22 (online) is verified by `scripts/smoke.mjs` against the public URL, not by vitest. Passing tests are evidence, not a guarantee of security.

| ID | Property | local | Neon isolated | Test |
|---|---|---|---|---|
| T01 | Identidade inválida rejeitada | ✅ | ✅ | T01 invalid agent credential rejected |
| T02 | Mandato adulterado rejeitado | ✅ | ✅ | T02 tampered mandate rejected (DB edit of limits does not grant author |
| T03 | Mandato expirado/revogado rejeitado | ✅ | ✅ | T03 expired / revoked mandate rejected |
| T04 | Mandato de outro agente rejeitado | ✅ | ✅ | T04 mandate of another agent rejected |
| T05 | Delegação excessiva impedida | ✅ | ✅ | T05 delegation that amplifies authority is rejected |
| T06 | Delegação legítima aceita | ✅ | ✅ | T06 legitimate delegation is accepted |
| T07 | Ferramenta não autorizada bloqueada | ✅ | ✅ | T07/T08/T09 tool, recipient and per-tx limit |
| T08 | Destinatário não autorizado bloqueado | ✅ | ✅ | T07/T08/T09 tool, recipient and per-tx limit |
| T09 | Limite individual respeitado | ✅ | ✅ | T07/T08/T09 tool, recipient and per-tx limit |
| T10 | Orçamento compartilhado respeitado | ✅ | ✅ | C5 / T10: 3 agents × R$4,000 on a R$10,000 root ⇒ exactly two executed |
| T11 | Concorrência sem saldo negativo | ✅ | ✅ | T11: 30 concurrent R$1,000 requests across 3 agents ⇒ exactly 10 execu |
| T12 | Operação duplicada não executada | ✅ | ✅ | T12 same key + same params ⇒ not executed twice |
| T13 | Alteração de parâmetros rejeitada (digest) | ✅ | ✅ | T13 executor refuses params that differ from the authorized digest |
| T14 | Falha do gateway impede execução | ✅ | ✅ | T14 failure inside the gateway ⇒ DENY and nothing executes or is debit |
| T15 | REVIEW não executa | ✅ | ✅ | T15 REVIEW does not execute |
| T16 | Sem acesso direto ao executor | ✅ | ✅ | T16 the executor has no route and is imported only by the gateway |
| T17 | Isolamento de sessões públicas | ✅ | ✅ | T17 session isolation: credentials, mandates and events never cross se |
| T18 | Credenciais não expostas | ✅ | ✅ | T18 no credentials in tracked files |
| T19 | Fluxo com agente de IA real | ✅ | ✅ | T19 REAL LLM: proposals go through SENTINEL; the model cannot authoriz |
| T20 | Decisão corresponde à consequência | ✅ | ✅ | T20 decision matches consequence: ALLOW ⇔ exactly one execution; DENY/ |
| T21 | Fallback identificado | ✅ | ✅ | T21 without an LLM key the agent falls back, clearly labeled, and stil |
| T22 | Aplicação acessível online | — | — | verificação manual/script (ver nota) |
| T23 | ALLOW de R$ 2.000 (positivo) | ✅ | ✅ | T23 valid R$2,000 ⇒ ALLOW and executed |
| T24 | Mesma chave, parâmetros diferentes ⇒ conflito | ✅ | ✅ | T24 same key + different params ⇒ IDEMPOTENCY_CONFLICT |
| T25 | Evento adulterado detectado | ✅ | ✅ | T25 tampering with an event breaks the hash chain |
| T26 | Reset reproduzível | ✅ | ✅ | T26 reset reproducibility: two fresh sessions yield identical decision |

## Suites

| File | local | Neon isolated |
|---|---|---|
| `audit.test.ts` | 14/14 | 14/14 |
| `flow.test.ts` | 17/17 | 17/17 |
| `genesis.test.ts` | 19/19 | 19/19 |
| `platform.test.ts` | 12/12 | 12/12 |
| `review.test.ts` | 11/11 | 11/11 |

Suites beyond T01–T26: `audit.test.ts` (concurrency, hostile input, F6 chain integrity, LLM caps, session expiry), `flow.test.ts` (multi-agent flow: 10 scripted-LLM tests + 7 real-LLM scenarios), `review.test.ts` (human authorization: single use, digest binding, revalidation, races). Real-LLM tests run only when `OPENAI_API_KEY` is set.

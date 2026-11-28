# Competitive evidence matrix (Order 011-A) — PARTIAL, for the founder and ChatGPT

**Purpose:** verifiable inputs for a competitive narrative the founder will write. **This is not a competitive analysis and not a claim of technical exclusivity.** Collected on **2026-11-28** from public pages, mostly through search results and page fetches by tool; no product was tested, no vendor was contacted, no unauthorized test was run, no service was bought.

**Legend:** **D** = DOCUMENTED (the reviewed source states it) · **P** = PARTIALLY DOCUMENTED (stated in part, in weaker terms, or only by vendor/press) · **NF** = NOT FOUND IN REVIEWED SOURCES (**does not mean the feature does not exist**) · **U** = UNKNOWN (source not retrieved, page empty, or sub-pages unread) · **NA** = NOT APPLICABLE (a language/engine, not an agent-security product).
**Confidence** reflects the quality of what was read (primary technical docs > vendor marketing > press/search summaries), not the product's quality.

## Matrix
| Subject | 1 Verifiable agent identity | 2 Signed mandates | 3 Attenuated delegation | 4 Deterministic runtime authz | 5 Tool control | 6 Cumulative consequences | 7 Shared budget across agents | 8 Concurrency / atomicity | 9 Chain revocation | 10 Human approval bound to parameters | 11 Operational evidence | 12 Exposure / risk-path simulation | 13 Interoperability | 14 Cross-organization trust | Confidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Noma Security (press only; vendor docs not retrieved) | P | NF | NF | P | D | P | NF | NF | NF | P | P | NF | P | NF | Low |
| Zenity (vendor marketing page; docs page returned no body) | P | NF | NF | P | D | P | NF | NF | P | NF | P | U | P | NF | Low–Medium |
| Astrix Security (press; blog redirected to Cisco) | P | NF | NF | P | NF | NF | NF | NF | P | NF | P | P | P | NF | Low |
| Microsoft Entra Agent ID (Microsoft Learn) | D | NF | NF | P | P | NF | NF | NF | P | NF | U | NF | P | NF | High (docs updated 2026-11-17) |
| AWS Bedrock AgentCore Policy / Identity (AWS docs; subpages unread) | P | NF | NF | D | D | P | U | U | NF | P | D | NF | P | NF | Medium–High |
| CyberArk Secure AI Agents (press/blog; product page redirected) | P | NF | NF | P | P | NF | NF | NF | U | NF | P | NF | P | NF | Low |
| Lakera / Check Point AI Agent Security (docs, early access) | NF | NF | NF | NF | P | NF | NF | NF | NF | NF | P | P | P | NF | Medium |
| Palo Alto Networks Prisma AIRS (docs overview, updated 2026-11-25) | U | NF | NF | P | P | NF | NF | NF | NF | NF | U | U | P | NF | Medium (overview only) |
| Straiker (vendor llms.txt; dev docs reportedly gated) | NF | NF | NF | P | P | NF | NF | NF | P | NF | D | P | P | NF | Low–Medium |
| Pillar Security (marketing page) | NF | NF | NF | P | P | P | NF | NF | NF | NF | P | P | U | NF | Low |
| Open Policy Agent (OPA docs landing page) | NF | NF | NF | D | U | NF | NF | NF | NF | NF | U | NF | D | NF | Medium |
| Cedar (AWS docs, papers; secondary) | NA | NA | NA | D | P | NA | NA | NA | NA | NA | NA | NA | P | NA | Medium |
| Biscuit (biscuitsec.org) | NF | D | D | P | P | NF | NF | NF | D | NF | NF | NF | D | P | Medium–High |
| IETF draft-niyikiza-oauth-attenuating-agent-tokens-02 (individual draft, 2026-10-26) | P | D | D | D | D | NF | NF | P | P | P | NF | NF | D | P | High (primary; draft, not a standard) |
| Google AP2 (README + press; spec docs not read) | U | P | U | U | U | U | U | U | U | P | U | U | U | U | Low |
| Visa Trusted Agent Protocol (merchant spec page) | D | NF | NF | NF | NF | NF | NF | NF | NF | NF | P | NF | P | P | Medium–High |
| x402 (README) | NF | U | NF | NF | NF | NF | NF | U | NF | NF | P | NF | D | P | Medium |

## Sources and limits (per subject)
| Subject | Sources read (2026-11-28) | Limits |
|---|---|---|
| Noma | HelpNetSecurity 2026-06-02 (https://www.helpnetsecurity.com/2026/06/02/noma-brings-visibility-and-access-governance-to-ai-agents-and-mcp-servers/); AWS APN blog (search result) | Press restating a launch; no vendor documentation retrieved. Some third-party pages describe Noma differently; not reconciled |
| Zenity | https://zenity.io/platform/runtime-boundaries (vendor marketing); https://docs-next.zenity.io/user-guide/ai-detection-response (page body not extracted; sidebar lists Boundaries, Kill switch, Boundaries-as-code, MCP gateway) | Docs not read; "deterministic" appears only in a vendor-sourced press piece (search result) |
| Astrix | HelpNetSecurity 2026-03-23; Hacker News coverage of the Agent Control Plane (search result); vendor blog redirected (301) to a Cisco page | A blog page states the company is now part of Cisco: **not independently verified** |
| Microsoft Entra Agent ID | https://learn.microsoft.com/en-us/entra/identity/conditional-access/agent-id (updated 2026-10-07); https://learn.microsoft.com/en-us/entra/agent-id/whats-new-agent-id (updated 2026-11-17) | Two Microsoft pages disagree on licensing/status (GA vs preview wording) in search results; current licensing page not read |
| AWS AgentCore | https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/policy.md ; policy-core-concepts.md ; identity.md (landing page only) | Linked sub-pages (temporal policies, policy sessions, guardrails) **not read**; the Policy authoring guide mentions "Dogwood", a Cedar-compatible language |
| CyberArk | HelpNetSecurity 2025-11-04; CyberArk blog (search results); product page redirected (301) to a Palo Alto Networks page | Relationship between the two companies **not verified**; no technical docs read |
| Lakera / Check Point | https://docs.lakera.ai/docs/agent-security (early access; no date); Check Point R82.20 admin guide (search result) | Product is detection-oriented in the pages read |
| Palo Alto Prisma AIRS | https://docs.paloaltonetworks.com/prisma-airs/ai-runtime-security/airs-vm-firewall/ai-runtime-security-overview (updated 2026-11-25 as printed) | Overview only; "AI Agent Identity" and "AI Red Teaming" appear in navigation with no content read |
| Straiker | https://www.straiker.ai/llms.txt (last updated 2026-11-11 as printed) | Developer docs reported gated by third parties (not verified) |
| Pillar | https://www.pillar.security/platform | Marketing page; no technical docs |
| OPA | https://www.openpolicyagent.org/docs | "Agent Tool Calling" page (https://www.openpolicyagent.org/docs/agent-tool-calling) not read; determinism not stated on the landing page |
| Cedar | AWS docs and Cedar papers via search results (e.g., arXiv 2403.04651) | Secondary; Cedar docs themselves not fetched |
| Biscuit | https://www.biscuitsec.org/ ; https://doc.biscuitsec.org/getting-started/introduction | Later documentation chapters not fetched |
| IETF AAT draft | https://datatracker.ietf.org/doc/html/draft-niyikiza-oauth-attenuating-agent-tokens-02 (Active Internet-Draft, individual submission, "not endorsed by the IETF", version 02 of 26 Oct 2026, expires 29 Apr 2027); a related individual draft draft-asor-wimse-agent-delegation-chain exists (search result, not read) | About half of the text read verbatim, the rest from a model summary |
| Google AP2 | https://github.com/google-agentic-commerce/AP2 (README); Google Cloud blog 2025-09 and press (search results) | The specification under `docs/` was **not** read; the entries marked P come from press describing Intent/Cart/Payment mandates |
| Visa TAP | https://developer.visa.com/docs/trusted-agent-protocol/trusted-agent-protocol-specifications | Merchant-side spec; release notes not read |
| x402 | https://github.com/coinbase/x402 (README; canonical repo reportedly moved to x402-foundation) | `specs/` not read |
Not covered in this order (time/scope): Biscuit/OPA/Cedar deeper docs, other agent-payment protocols (for example OpenAI's Agentic Commerce Protocol, Stripe), AWS Cedar open-source site, additional vendors.

## Observations (facts about the evidence, not claims about ASPEN)
1. **Across the reviewed sources, a budget shared across agents with explicit atomicity (columns 7–8) was NOT FOUND.** The closest items: AgentCore Policy documents session-scoped "running total under a budget" conditions (cross-agent sharing not stated, sub-pages unread, so UNKNOWN), and the IETF AAT draft explicitly leaves stateful budgets out of scope (it only requires atomic check-and-record for proof-of-possession replay state). NOT FOUND is not absence; vendors may have undocumented or unread capabilities.
2. **Attenuated delegation with offline signed tokens is documented** by Biscuit and by the IETF AAT draft (so it is **not novel** as a concept); ASPEN's implementation differs in that attenuation is checked online by PASSPORT and combined with a shared budget (see `docs/PITCH_TECHNICAL_FACTS.md`).
3. **Deterministic runtime authorization at a gateway is documented** (AgentCore Policy/Cedar; OPA as an engine). It is therefore **not a differentiator on its own**.
4. **Human approval bound to exact parameters** was NOT FOUND in the core documentation read (AgentCore documents "prior approval" session conditions; the IETF draft mentions an experimental single-use approval profile in an appendix, read from a summary).
5. Several vendors describe session-level behavioral monitoring (cumulative *behavior*, not cumulative *monetary consequence*): ASPEN should not conflate them.
6. Interoperability and cross-organization trust are documented mainly for identity/signature protocols (Visa TAP, IETF drafts, Biscuit); ASPEN has **no** cross-organization capability today (ROADMAP/HYPOTHESIS).

## Rules for using this file
No sentence of the pitch may say a competitor "lacks" a feature based on NF. Say "not found in the sources reviewed on 2026-11-28". Re-verify any specific claim against the vendor's current documentation before using it publicly.

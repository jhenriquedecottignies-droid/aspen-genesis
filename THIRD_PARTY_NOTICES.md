# Third-party notices

ASPEN Genesis uses the following direct dependencies, each under its own license. Their license texts are in `node_modules/<package>/LICENSE` and must be preserved. This list covers **direct** dependencies only; transitive dependencies are **not** yet audited (pending).

| Package | Version | License |
|---|---|---|
| next | 16.4.6 | MIT |
| react, react-dom | 19.3.0 | MIT |
| zod | 4.6.7 | MIT |
| jose | 6.2.18 | MIT |
| postgres | 4.1.1 | Unlicense |
| canonicalize | 5.1.0 | Apache-2.0 |
| ai (Vercel AI SDK) | 7.0.183 | Apache-2.0 |
| @ai-sdk/openai | 4.0.125 | Apache-2.0 |

Dev-only (not distributed): vitest, fast-check, tsx, typescript, tailwindcss, eslint.

Note: `ai` and `@ai-sdk/openai` are installed but not imported by the code (the LLM loop calls the OpenAI REST endpoint directly). Transitive dependency licenses have not been audited. Fonts: system stack only. Icons: inline SVG written for this project. The application scaffold came from `create-next-app` (public template).

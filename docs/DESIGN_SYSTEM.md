# ASPEN design system v0.1 (working proposal — final palette and logo NOT approved)

Live reference page: `/design-system` (tokens, typography, indicators, buttons, identity card, budget bar, table, loading/empty/error states, accessibility notes).

- **Direction (approved):** enterprise trust infrastructure; dark-first; mineral black and graphite surfaces; hairline borders; controlled technology blue; green = authorization/execution, red = block, amber = review. Conceptual references: Palantir (relationship/authority graphs), CrowdStrike (security center, events and decisions), Linear (typography, precision), Vercel (minimalism, hierarchy). No interfaces, brands or proprietary elements are copied.
- **Tokens:** `src/app/globals.css` (`@theme`): `canvas, surface-1..3, line, line-strong, fg, fg-muted, fg-subtle, accent, allow, deny, review` (+ soft variants), system font stack, radii 4/6/10, 4-px spacing scale.
- **Components:** `src/ui/kit.tsx` (Card, PageHeader, Stat, KV, Button, BudgetBar, DecisionBadge, SourceBadge, Chip, Table, Skeleton, EmptyState, ErrorNotice, Notice), `src/ui/authority-graph.tsx`, `src/ui/onboarding.tsx`, `src/ui/shell.tsx`.
- **Rule:** state colors are always paired with an icon and a text label.
- **Accessibility (basic):** skip link, focus-visible ring, landmarks, table captions and scoped headers, `aria-live` results, reduced-motion respected. **Not yet verified:** screen readers, real mobile devices, formal WCAG audit; the onboarding dialog has no focus trap.
- **Responsive:** sidebar on desktop; horizontally scrolling nav on small screens; tables scroll horizontally. Not tested on real devices.

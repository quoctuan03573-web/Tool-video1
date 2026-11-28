# Engineering Knowledge Index (v1.0.0)

Version-controlled engineering memory for `premium-text-to-video`. Coding agents in new sessions MUST load relevant knowledge via `node scripts/engineering-knowledge.mjs --template <id> [--mode <mode>]` (or `loadKnowledgeBrief()`) instead of reading full historical `reports/` archives.

## Rule Precedence (Contradiction Resolution)

When two instructions conflict, resolve in strict order:
1. **Explicit User Request** for the current job (e.g., `--audio=sfx`, `--mode=scene-based`, explicit CapCut request).
2. **Saved Project Configuration** (`videos/<slug>/video.json`, `config/chart-plan.json`) — never silently migrate existing projects.
3. **Active Global Technical Invariants** (`production-invariants.md` — enforced by runtime gates in `scripts/production-quality-gates.mjs`).
4. **Active User Production Preferences** (`user-production-preferences.md` — e.g., MP4-first, `continuous-canvas` default for new Synthetic/Chart jobs, `auto` safe cache policy).
5. **Template-Specific Guidance** (`template-guidance/<template>.md` & `config/template-capabilities/<template>.json`).
6. **Legacy / Superseded Rules** — preserved for traceability only; NEVER override active policy.

## Files in This System

| File | Purpose | Loaded When |
| --- | --- | --- |
| `production-invariants.md` | Active global technical invariants (safety, geometry, typography, continuity, pipeline, output) | Always (compact summary) |
| `user-production-preferences.md` | Versioned production defaults (MP4-first, Continuous Canvas preference, safe cache policy) | Always (compact summary) |
| `known-issues.json` | Structured Known Issue Registry (`KI-001`–`KI-023`) with root causes, fixes, prevention rules & regression tests | Filtered by template & capability |
| `regression-map.json` | Maps all 23 historical regression groups to tests, runtime gates, and Factory inheritance | QA & `/create-template` |
| `capability-index.json` | Compact renderer, motion, backdrop, and guard discovery map | Filtered by template |
| `template-guidance/*.md` | Template-specific visual identity & creative rules (`synthetic.md`, `chart.md`, `research-model.md`) | Only matching template |

## Updating Knowledge (New Confirmed Bug)

Use `recordKnownIssue(entry)` in `scripts/engineering-knowledge.mjs` after confirming root cause:
- Check for existing duplicate ID/symptom before adding.
- Classify severity (`critical-technical`, `quality-regression`, `performance`, `template-specific`, `preference`) and scope (`global` vs template ID).
- Link a concrete fix reference and at least one automated regression test or runtime gate.
- Never elevate a subjective aesthetic comment into a global blocking invariant.


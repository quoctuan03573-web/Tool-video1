# Optional shared behavior: filter-reflow v1

Available in Synthetic and Template-chart. AI decides targets, removals, purpose,
timing and composition. The engine decides ranks, interpolation and safe sequencing.
No automatic data validity inference, new rows or palette/font substitutions.

```json
{"behaviors":[{"behavior":"filter-reflow","version":1,"target":"survey-table",
"remove":["r2","r5"],"at":1,"duration":3,"inspect":true}]}
```

Place behaviors on a scene; target an existing table or stable grouping visual.
Data stays in rows/items, never duplicate it in the intent. Version, target and
remove are required. Unknown versions/options, duplicate/unknown IDs, overlapping
filter/sort programs and invalid timing fail. Legacy visuals remain supported.

Defaults: at=target.at or 0, duration=2.4 seconds, inspect=false, highlight=true,
maxRows=6. at must be within the target lifetime; duration >=0.4. Optional numeric
or word-cued inspectAt/highlightAt/removeAt/reflowAt/completeAt override phase times.
The normal template resolver resolves phrase cues before compile. Phases must be
ordered: at <= inspect <= highlight <= remove < reflow < complete <= visual/scene end.
Default fractions of duration: inspect=0, highlight=.2, remove=.4, reflow=.7, complete=1.
Rows fade out completely before survivors move; survivor ranks cannot cross.

maxRows (1..8) controls readable temporal pagination. A 20-row target becomes
multiple time-separated table/group panels with the same style and stable row IDs.
Each page filters and compacts its own rows; finalIds metadata preserves the ordered
logical result across pages. It is not one huge shrinking table or a globally
scrolling continuous surface. Increase duration for reading and use measured layout
QA. Long labels can need fewer rows per page. Paging does not reduce font sizes.
Explicit phase anchors with oversized targets fail: author separately timed pages
instead of letting the engine silently retime speech. No fixed column count is
introduced by this engine; existing table typography/capacity limits still apply.

Grouping requires stable group membership and layout-owned x/y positions; don't mix
conflicting manual group/x/y keyframes on the target. The normal grouping layout
computes pixels; engine rank tracks compact within each existing group.

Custom SVG/React, actors, arrows or illustrations remain separate arbitrary visuals.
The engine adds none automatically. Existing safe-area/layout QA covers the resulting
composition. Zero removals leave data unchanged; use a justified hold or other useful
story motion if the no-op creates a long static interval. All removals leave an empty
table/group; engine never invents a placeholder row or conclusion text.

Compilation is inside both resolvePlan functions. Compact plan normalization remains
upstream. Canonical output contains ordinary scan/cell highlight/tableSteps/actions
plus filterReflow rank/opacity tracks. Both template table/group adapters evaluate the
same pure math. Layout fingerprints include the shared runtime engine.

Default CapCut route uses existing silent visual scene clips; narration and captions
remain separate. Internal row/text motion in a rendered clip is NOT native editable
CapCut keyframes. Edit the source plan and regenerate the clip to change that motion.
Do not flatten the full video or claim native row editability. Run existing full QA,
capcut-render and capcut-draft.py; no guards are bypassed.

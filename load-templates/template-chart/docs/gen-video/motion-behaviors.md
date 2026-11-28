# Shared motion behaviors v1 — optional tools, never a preset-only director

Use existing scene.behaviors after authoring meaning, objects, source facts and audio cues.
Both timing.mjs resolvers compile AFTER word/phrase cue resolution. No extra model call.
Registry/schema: src/motion/behaviors.mjs. Existing filter-reflow remains unchanged in
src/motion/filter-reflow.mjs and docs/gen-video/filter-reflow.md.

Common intent: {behavior,version:1,target,at?,duration?,after?}. at may be a phrase cue;
duration is seconds, after is a previous behavior's zero-based index. Timing stays local
to the scene; scene.start supplies global export time. Default at=visual.at,duration=1.2.
Filter-reflow keeps its own v1 defaults. Numeric data needs source facts as before.
Compiler output is INTERNAL canonical state. Do not author compiler tracks/geometry.
Get compact IDs with node scripts/motion-behaviors-catalog.mjs; pass a behavior ID to retrieve ONLY that schema and guide. The command reads the same behaviorRegistry, with no duplicate catalog or model call.

## compare-transform
Targets: bars, line, number, grouping, model, illustration.
{behavior:"compare-transform",version:1,target:"kpi",at:1,duration:2,
 changes:[{id:"load",from:80,to:45,toFactRef:"after"}],mode:"transform"}
changes: unique existing IDs; from must match original value if supplied; to is exact.
Fact-bound numeric changes require toFactRef matching destination value and unit. Optional
x/y are canonical positions for supported positional renderers, never invented layouts.
mode: transform (existing measured layout), sequential (staggered), side-by-side (existing
renderer comparison layout). Original actor labels choose the comparison's meaning.
Optional emphasis:[IDs] temporarily focuses comparison objects. No derived ratio/causality.

## group-classify
Target: grouping, unassigned layout-owned cards. assignments declares EVERY item exactly
once, e.g. {a:"power",b:"signal",c:"signal"}. strategy: columns or containers (same measured
non-crossing lanes with renderer-owned styling). Optional releaseAt reverses distribution.
At most 3 groups and the existing renderer's six simultaneous unassigned cards. Parallel
lane distribution is ordered, continuous, collision-free and preserves identity. Measured
capacity/long labels still require timed panels. Reclassification of already assigned or
filtered cards, circles/clusters and arbitrary crossing reorders use Adaptive composition;
never silently apply a jump/fade. Headers reveal after the cards settle to avoid crossing text.

## reveal-connect
Target: existing model/process, nodes:[IDs], edges:[IDs]. Optional moves:[{id,x?,y?}],
focus:[node/edge IDs], flow:true. No topology is created. Original cue times are lower bounds;
nodes reveal before their edges. Existing measured connector router follows moving nodes,
avoids unrelated node boxes/labels or fails with a capacity error. flow is a marker along
the same routed polyline. Large/self-loop/dynamic routing changes need visual review.

## object-to-data
Target: grouping/model/illustration. destination is an EXISTING bars/line/donut/number visual.
mapping:[{source:"card-a",mark:"bar-a"},...] must be one-to-one and cover all source/mark IDs.
Values, units and source fact identity must match; author aggregations upstream explicitly.
transition:"semantic" only: sources fade then declared chart marks build. This is NOT
geometric morphing; geometric continuity uses custom primitive tracks/React (Adaptive).
Source/destination visual windows may overlap to reserve measured layout during handoff.

## focus-explain
steps:[{targets:[IDs],duration:1.4,zoom:1.06,pan:[0,0],style:"highlight"},...].
Focus/dim and restoration use existing per-template focusAmount. zoom 1..1.18; pan normalized
within +/-0.08; zoom/pan bounded to the visual container, subtitles remain outside it.
Optional spotlight/magnifier denotes bounded contextual zoom, not a shader or optical lens.
Always review cropping with dense/long labels; use normal highlight without zoom if needed.
Defaults: zoom 1, pan [0,0], equal step duration, 0.2s focus/restore. Minimum step 0.4s.

## Composition, routing and exports
FAST: intent covers the idea; ADAPTIVE: intent plus new SVG/React or custom objects;
CREATIVE: custom composition without library. routeMotion is an optional deterministic
helper; no keyword forces a route. Invent illustrations freely. Unsupported schema fails
with an actionable error, not a simplified substitute. Use explicit source IDs/facts.
Conflicting position/layout/group, opacity/value/focus/camera ownership and out-of-window
motion fail. Independent properties can overlap. after deterministically schedules a known
dependency; code never retimes narration or invents semantic relationships.

Existing capcut-render -> capcut-draft remains the exporter. Legacy, Hybrid and Native
Preferred all retain complex behavior clips; Phase 3B native table survivors still work.
New behaviors do NOT yet have dedicated native adapters. Fallback is explicit and per visual.
No default export mode, model, fonts or palette change; no full final MP4 by default.
All files and scratch stay in videos/<slug>/. Run template full verify before export.

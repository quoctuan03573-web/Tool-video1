# Template Spec Rules: creative/spatial-flow-sfx

Read this document before Step 6 (Spec) and Step 7 (Coder) when
`creative/spatial-flow-sfx` is selected.

Read these documents first:

- `docs/templates/creative/spatial-flow.md`
- `docs/gen-video/creative-quality-contract.md`
- `docs/remotion-best-practices/SKILL.md`
- `docs/remotion-best-practices/rules/audio.md`
- `docs/remotion-best-practices/rules/sfx.md`

All world, camera, node, route, wayfinding, language, safe-area, and
verification rules from `creative/spatial-flow` remain mandatory.

---

## Purpose

This is the audio-enhanced version of `creative/spatial-flow`.

Audio follows camera travel rather than scene boundaries:

- background music supports the full journey
- a departure cue launches the camera away from a node
- an optional transit cue reinforces speed or direction during the route
- a softer arrival cue settles the camera into the next content node

Do not add SFX to text reveals, charts, counters, UI interactions, particles,
node pulses, or other small animations.

---

## Background Music

Set `video.bgMusic` to this template's configured `defaultBgMusic` in
`src/templates/registry.ts`. Do not choose a track by story mood.

- Volume comes from the selected `manifest.music[].volume`.
- Missing manifest volume falls back to `0.1`.
- Music loops for the full composition.
- Set music to `null` only when the user explicitly requests no music.

---

## Route SFX

Use only:

| Name | Route use |
|---|---|
| `whoosh` | Smooth launch, sustained movement, or soft arrival |
| `whip` | Fast directional acceleration or midpoint travel cue |
| `pageTurn` | A route entering documents, chapters, reports, or history |

Every route must have:

- exactly one `departureSfx`
- zero or one `transitSfx`
- exactly one `arrivalSfx`

Rules:

- Departure plays at the route's `startFrame`, with an optional small offset.
- Transit normally plays around 35–60% of the route.
- Arrival defaults to eight frames before `endFrame`.
- Arrival volume is automatically softer than departure.
- Transit volume is automatically reduced.
- Runtime volume is capped at `0.25`.
- Avoid using `whip` for both departure and arrival on the same route.
- Use `pageTurn` only when the destination metaphor justifies it.
- The opening node does not receive an artificial scene-entry SFX. Audio begins
  when the first actual camera journey begins.

---

## Step 6 Output

Use the complete `creative/spatial-flow` schema, plus `video.bgMusic`,
`audioDesign`, and route-level SFX:

```json
{
  "templateId": "creative/spatial-flow-sfx",
  "video": {
    "title": "Tiêu đề tiếng Việt",
    "date": "YYYY-MM-DD",
    "bgMusic": "assets/news/music/sonican-tech-news-information.mp3"
  },
  "audioDesign": {
    "sfxRules": "SFX follows camera travel, never small visual animations.",
    "sfxPalette": [
      {
        "name": "whoosh",
        "reason": "Smooth departure and soft arrival"
      },
      {
        "name": "whip",
        "reason": "Directional midpoint acceleration"
      }
    ]
  },
  "routes": [
    {
      "id": "hook-to-system",
      "fromNodeId": "hook",
      "toNodeId": "system",
      "startFrame": 120,
      "endFrame": 225,
      "bend": -250,
      "guideTypes": ["connector", "moving-signal", "intermediate-objects"],
      "departureSfx": {
        "name": "whoosh",
        "volume": 0.18,
        "reason": "Launch camera from the opening claim"
      },
      "transitSfx": {
        "name": "whip",
        "volume": 0.15,
        "atProgress": 0.5,
        "reason": "Reinforce the directional signal at peak travel speed"
      },
      "arrivalSfx": {
        "name": "whoosh",
        "volume": 0.18,
        "offsetFrames": -8,
        "reason": "Settle into the system explanation"
      }
    }
  ]
}
```

`video.bgMusic` must exactly match a path from the creative asset manifest.
Every SFX name must exist in `audioDesign.sfxPalette`.

---

## Step 7 Coder

1. Compose with `SpatialFlowSfxLayout`.
2. Pass `bgMusic={spec.video.bgMusic}`.
3. Map route timing and SFX fields into `travelSfx`.
4. Keep the route visual timing and route audio timing synchronized.
5. Keep voiceover separate and at normal narration volume.
6. Do not add separate scene-entry SFX.
7. Keep `showHud={false}` unless the user explicitly asks for a HUD.
8. Do not add custom top navigation bars, chapter-count badges, corner labels,
   or metadata pills such as "7 CHẶNG LOGIC". The spatial map and subtitles
   should carry the video; extra labels in the safe area make the template feel
   less polished.

```tsx
import {
  SpatialFlowSfxLayout,
  type TravelSegmentWithSfx,
} from "./templates/creative/spatial-flow-sfx";

const travelSfx: TravelSegmentWithSfx[] = spec.routes.map((route) => ({
  id: route.id,
  startFrame: route.startFrame,
  endFrame: route.endFrame,
  departureSfx: route.departureSfx,
  transitSfx: route.transitSfx,
  arrivalSfx: route.arrivalSfx,
}));

<SpatialFlowSfxLayout
  cameraKeyframes={cameraKeyframes}
  worldWidth={6500}
  worldHeight={3600}
  bgMusic={spec.video.bgMusic}
  travelSfx={travelSfx}
  showHud={false}
>
  {worldContent}
</SpatialFlowSfxLayout>
```

Template Test Mode must keep `bgMusic={null}` and `travelSfx={[]}` so visual QA
does not require audio or network access.

---

## Final Checklist

- [ ] `templateId` is `creative/spatial-flow-sfx`
- [ ] All `creative/spatial-flow` checks pass
- [ ] `video.bgMusic` points to the creative asset manifest
- [ ] `SpatialFlowSfxLayout` wraps the composition
- [ ] `showHud={false}` unless a visible HUD was explicitly requested
- [ ] No custom top bars, corner badges, or chapter-count labels are added
- [ ] Background music volume comes from the selected manifest entry
- [ ] Every route has one departure and one arrival cue
- [ ] Transit cue is used only when it improves the sense of travel
- [ ] Only `whoosh`, `whip`, or justified `pageTurn` is used
- [ ] Arrival and transit cues remain softer than departure
- [ ] Runtime SFX volume does not exceed `0.25`
- [ ] No SFX is attached to small visual animations
- [ ] No artificial SFX is added at the opening node

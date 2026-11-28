# User Production Preferences (Active v1.0.0)

Versioned active defaults. All preferences are overridable via explicit user request or saved project configuration.

| Policy Key | Active Value | Status | Supersedes | Notes |
| --- | --- | --- | --- | --- |
| `output.defaultFormat` | `mp4` | `active` | `capcut-first` (`superseded`) | Deliverable is `videos/<slug>/output/video.mp4`. CapCut draft is optional on explicit request only. |
| `audio.defaultMode` | `voice-only` | `active` | `template-audio-default,sfx-optional` (`superseded`) | **AUDIO: NARRATION ONLY. SFX AND BGM ARE NOT SUPPORTED BY THE PRODUCTION PIPELINE.** Only canonical `public/voice.mp3` is allowed; SFX/BGM/mixed tracks are permanently removed and blocked. |
| `orchestration.synthetic.newJobDefault` | `continuous-canvas` | `active` | `scene-based` (`superseded` for new jobs) | New `creative/synthetic` jobs default to `continuous-canvas`; existing projects retain their saved mode; `--mode=scene-based` always honored. |
| `orchestration.templateChart.newJobDefault` | `continuous-canvas` | `active` | `scene-based` (`superseded` for new jobs) | New `creative/template-chart` jobs default to `continuous-canvas`; existing projects retain their saved mode; `--mode=scene-based` always honored. |
| `cache.defaultPolicy` | `auto` | `active` | `off` (`superseded` for safe layers) | `auto` enables verified-safe layers (`qaEvidenceCache` for MP4/scene-based, `sceneAssetCache` only for scene-based clip renders) while keeping unsafe full-composition clip caching OFF for Continuous Canvas. |
| `duration.tailPolicy` | `canonical-audio-duration` | `active` | `legacy-plus-60-frames` (`superseded`) | Composition duration matches canonical narration duration without conflicting `+60` frame additions across layers. |
| `acceptance.overwritePolicy` | `never-overwrite-existing` | `active` | — | Always create a new slug (e.g. `-restored`, `-hardened`, `-cinematic`) when producing improved acceptance renders. |
| `motion.fourTemplates.profile` | `cinematic-continuous-action-driven` | `active` | `entrance-hold-slideshow` (`superseded`) | Chart, Model, Synthetic, and Clear default to narration-driven continuous visual actions with overlapping choreography and zero idle shake. |
| `layout.textContainment.contract` | `fitted-dynamic-container-verified` | `active` | `fixed-width-svg-rect` (`superseded`) | All nodes, badges, callouts, and annotations use font-aware dynamic sizing (`FittedSvgBox` / `computeContainedBox`) and pass static + Chromium containment QA. |
| `typography.fourTemplates.titleFont` | `Times New Roman` | `active` | `handwritten-clear-title` (`superseded`) | Main and section titles of Chart, Model, Synthetic, and Illustrated Paper Clean (`clear`/`clean`) default to Times New Roman (no handwritten/script headings). |
| `template.alias.clear` | `creative/illustrated-paper-clean` | `active` | — | `clear` and `clean` always resolve to `creative/illustrated-paper-clean`; never create a separate Clear template. |
| `layout.synthetic.adaptiveContentSpace` | `adaptive-reclaim-vertical` | `active` | `fixed-region-820px-stage` (`superseded`) | Synthetic dynamically expands primary visuals into unused vertical space (`computeAdaptiveContentRegion`), reclaims empty supporting zones smoothly, omits useless dividers, and strictly protects title/subtitle safe areas. |


For Synthetic and Chart, keep dark-ink Times New Roman karaoke with comfortable spacing and semantic line breaks. Inspect Vietnamese accents in native-resolution MP4 crops. Future templates choose their own fonts and inherit the same text integrity and geometry checks.

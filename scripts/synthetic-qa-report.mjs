import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp} from './video-workspace.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function buildQaReport(videoBase) {
  const qaDir = path.join(videoBase, '.work/qa');
  const chartQa = path.join(qaDir, 'chart');
  const readJson = filePath =>
    fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')) : null;

  const layoutReport = readJson(path.join(chartQa, 'report.json'));
  const motionReport = readJson(path.join(chartQa, 'actual-motion.json'));
  const mp4Report = readJson(path.join(chartQa, 'mp4-audit.json'));
  const rhythmReport = readJson(path.join(chartQa, 'rhythm.json'));
  const storyAudit = readJson(path.join(chartQa, 'story-audit.json'));
  const assetAudit = readJson(path.join(qaDir, 'asset-audit.json'));
  const assetNeeds = readJson(path.join(videoBase, 'config/asset-needs.json'));
  const captionCheck = readJson(path.join(videoBase, 'public/timeline.caption-check.json'));
  const prep = readJson(path.join(videoBase, 'config/chart-preparation.json'));

  const allIssues = (layoutReport?.results ?? []).flatMap(r => r.issues ?? []);
  const overlapCount = allIssues.filter(i => ['object-overlap', 'text-overlap', 'zone-overlap'].includes(i.kind)).length;
  const overflowCount = allIssues.filter(i =>
    ['text-overflow', 'outside-canvas', 'text-outside-region', 'object-outside-region'].includes(i.kind),
  ).length;
  const unreadableTextCount = allIssues.filter(i => i.kind === 'unreadable-text-size').length;

  const stalledIntervals = (motionReport?.scenes ?? []).reduce((s, sc) => s + (sc.stalledIntervals?.length ?? 0), 0);
  const continuityJumps = (motionReport?.scenes ?? []).reduce((s, sc) => s + (sc.continuityReview?.length ?? 0), 0);
  const fakeMotionLoops = (storyAudit?.issues ?? []).filter(i => i.code === 'FAKE_MOTION_LOOP').length;
  const meanSecondsPerBeat = rhythmReport?.length
    ? Number((rhythmReport.reduce((s, r) => s + r.avgSecondsPerBeat, 0) / rhythmReport.length).toFixed(2))
    : null;
  const totalSpokenWords = rhythmReport?.reduce((s, r) => s + r.spokenWords, 0) ?? 0;

  const transitions = motionReport?.transitionAudit?.transitions ?? [];
  const allVisualTypes = [
    ...new Set((storyAudit?.metrics ?? []).flatMap(m => m.visualTypes ?? [])),
  ];

  const captionOk = Boolean(
    captionCheck &&
      captionCheck.verbatim === true &&
      (captionCheck.missing ?? 0) === 0 &&
      (captionCheck.extra ?? 0) === 0 &&
      (captionCheck.uncertain ?? 0) === 0 &&
      (captionCheck.status === undefined || captionCheck.status === 'passed'),
  );

  const report = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    note: 'Distinguishes objective measured technical telemetry from subjective aesthetic/semantic checklists. No fabricated composite score.',
    layoutQuality: {
      overlapCount,
      overflowCount,
      unreadableTextCount,
      framesChecked: (layoutReport?.rendered ?? 0) + (layoutReport?.failed ?? 0),
      status: layoutReport?.failed === 0 ? 'passed' : 'failed',
    },
    motionQuality: {
      stalledIntervals,
      fakeMotionLoops,
      meanSecondsPerBeat,
      continuityJumps,
      status: stalledIntervals === 0 && fakeMotionLoops === 0 ? 'passed' : 'failed',
    },
    transitionQuality: {
      boundariesChecked: motionReport?.transitionAudit?.boundariesChecked ?? 0,
      outgoingDomVerifiedAll: transitions.every(t => t.outgoingLayerVerifiedInDOM),
      transitions,
      mp4TransitionsVerified: mp4Report ? mp4Report.transitionFailures?.length === 0 : null,
      status:
        motionReport?.transitionAudit?.status === 'passed' &&
        (mp4Report ? mp4Report.transitionFailures?.length === 0 : true)
          ? 'passed'
          : 'failed',
    },
    visualQuality: {
      paperBackgroundStatus: motionReport?.backgroundAudit?.status ?? 'unchecked',
      meanPaperRgb: motionReport?.backgroundAudit?.meanPaperRgb ?? null,
      warmDeltaRMinusB: motionReport?.backgroundAudit?.warmDeltaRMinusB ?? null,
      mp4PaperRgb: mp4Report?.meanMp4PaperRgb ?? null,
      mp4WarmDeltaRMinusB: mp4Report?.warmDeltaRMinusB ?? null,
      visualTypesUsed: allVisualTypes,
      semanticReviewChecklist: [
        'Illustrations match narration meaning accurately?',
        'No unrelated fallback icons substituted for domain entities?',
        'Warm cream illustrated paper (#F6EFDF) consistent across all clips?',
        'Card-free spatial balance looks editorial and uncluttered?',
      ],
    },
    narrationAlignment: {
      timingEvidence: prep?.timingEvidence ?? null,
      captionCheckStatus: captionOk ? 'passed' : captionCheck?.status ?? (prep?.demo ? 'demo-silent' : 'missing'),
      totalSpokenWords,
      status: captionOk || prep?.demo ? 'passed' : 'needs-review',
    },
    assetQuality: {
      checkedAssets: assetAudit?.checkedAssets ?? 0,
      componentFilesChecked: assetAudit?.componentFilesChecked ?? 0,
      missingAssetsCount: assetNeeds?.missing?.length ?? 0,
      status: (assetAudit?.status ?? 'passed') === 'passed' ? 'passed' : 'failed',
    },
  };

  const outFile = path.join(qaDir, 'synthetic-qa-report.json');
  fs.mkdirSync(path.dirname(outFile), {recursive: true});
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  return {outFile, report};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const slug = process.argv[2];
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw Error('Usage: node scripts/synthetic-qa-report.mjs <slug>');
  const ws = configureVideoTemp(project, slug);
  const {outFile} = buildQaReport(ws.base);
  console.log(outFile);
}

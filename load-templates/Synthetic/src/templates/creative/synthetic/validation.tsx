import React, {useLayoutEffect} from 'react';
import {cancelRender, useVideoConfig} from 'remotion';
import type {ChartScene, SyntheticTransition} from './types';
import type {SceneLayout} from './sceneLayout';
import {wrapText} from './typography';
import {duplicatesNarration, isDefaultEvidenceLabel, flattenPrimitives} from './director.mjs';

export interface LayoutIssue {
  scene: string;
  time: number;
  component: string;
  kind: string;
  severity: 'error';
  withText?: string;
  box: number[];
}

export function intersects(a: DOMRect, b: DOMRect, gap = 1) {
  return a.left < b.right - gap && b.left < a.right - gap && a.top < b.bottom - gap && b.top < a.bottom - gap;
}

export const LayoutValidation: React.FC<{
  scene: ChartScene;
  time: number;
  layout: SceneLayout;
  mode?: 'strict' | 'report';
  storyVersion?: number;
  facts?: import('./storyTypes').Fact[];
  activeTransition?: SyntheticTransition;
}> = ({scene, time, layout, mode = 'strict', storyVersion = 1, facts = [], activeTransition}) => {
  const {fps} = useVideoConfig();
  useLayoutEffect(() => {
    const issues: LayoutIssue[] = [];
    const canvas = document.querySelector('[data-chart-canvas]')!;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const inOutgoingTransition = (element: Element) => Boolean(element.closest('[data-transition-outgoing="true"]'));
    const visible = (element: Element) => {
      if (inOutgoingTransition(element)) return false;
      let current: Element | null = element;
      while (current && current !== canvas) {
        const style = getComputedStyle(current);
        if (Number(style.opacity) < 0.02 || style.visibility === 'hidden' || style.display === 'none') return false;
        current = current.parentElement;
      }
      return true;
    };
    const issue = (element: Element, kind: string) => {
      const b = element.getBoundingClientRect();
      issues.push({
        scene: scene.id,
        time,
        component:
          element.getAttribute('data-text') ??
          element.getAttribute('data-object') ??
          element.getAttribute('data-zone') ??
          element.tagName,
        kind,
        severity: 'error',
        box: [
          ((b.x - bounds.x) * 1080) / bounds.width,
          ((b.y - bounds.y) * 1920) / bounds.height,
          (b.width * 1080) / bounds.width,
          (b.height * 1920) / bounds.height,
        ],
      });
    };
    const transitionDur = activeTransition?.duration ?? 0;
    const inTransitionWindow = Boolean(activeTransition && time < transitionDur);

    const zones = [...canvas.querySelectorAll('[data-zone]')].filter(visible);
    if (!inTransitionWindow) {
      for (let i = 0; i < zones.length; i++)
        for (let j = i + 1; j < zones.length; j++) {
          if (intersects(zones[i].getBoundingClientRect(), zones[j].getBoundingClientRect()))
            issue(zones[j], 'zone-overlap');
        }
    }
    const allowPair = (a: Element, b: Element) => {
      if (a === b || a.contains(b) || b.contains(a)) return true;
      const explicit = (source: Element, target: Element) =>
        Boolean(
          source.getAttribute('data-overlap-reason')?.trim() &&
            source
              .getAttribute('data-overlap-with')
              ?.split(/\s+/)
              .includes(target.getAttribute('data-object') ?? ''),
        );
      return explicit(a, b) || explicit(b, a);
    };
    const objects = [...canvas.querySelectorAll('[data-object]')].filter(visible);
    for (let i = 0; i < objects.length; i++)
      for (let j = i + 1; j < objects.length; j++) {
        if (
          !allowPair(objects[i], objects[j]) &&
          intersects(objects[i].getBoundingClientRect(), objects[j].getBoundingClientRect())
        )
          issue(objects[j], 'object-overlap');
      }
    const protectedGraphics = [...canvas.querySelectorAll('[data-label-obstacle], [data-graphic], [data-object]')]
      .filter(visible)
      .filter(element => !element.querySelector(':scope > [data-label-obstacle]'));
    const paths = [...canvas.querySelectorAll<SVGPathElement>('path[data-edge-path], path[data-connector]')].filter(visible);
    const pathHits = (box: DOMRect, path: SVGPathElement) => {
      const matrix = path.getScreenCTM();
      if (!matrix || !intersects(box, path.getBoundingClientRect(), -3)) return false;
      const length = path.getTotalLength();
      const steps = Math.min(1024, Math.max(16, Math.ceil(length / 3)));
      for (let i = 0; i <= steps; i++) {
        const point = path.getPointAtLength(length * i / steps).matrixTransform(matrix);
        if (point.x > box.left - 3 && point.x < box.right + 3 && point.y > box.top - 3 && point.y < box.bottom + 3) return true;
      }
      return false;
    };
    const collides = (element: Element, box: DOMRect, padding = 0) =>
      protectedGraphics.some(graphic => {
        if (graphic.contains(element) || element.contains(graphic) || graphic.matches('path[data-edge-path], path[data-connector]')) return false;
        return intersects(box, graphic.getBoundingClientRect(), -padding);
      }) || paths.some(path => !element.contains(path) && pathHits(box, path));
    const placed: DOMRect[] = [];
    const unplaced = new Set<Element>();
    const labels = [...canvas.querySelectorAll<SVGGElement>('[data-place-label]')].filter(visible);
    labels.forEach(label => label.removeAttribute('transform'));
    for (const label of labels) {
      const owner = label.closest('[data-object]');
      const anchor = owner?.querySelector('[data-label-obstacle]');
      const zone = label.closest('[data-zone]')?.getBoundingClientRect() ?? bounds;
      const matrix = label.getScreenCTM();
      if (!anchor || !matrix || !matrix.a || !matrix.d) continue;
      const box = label.getBoundingClientRect();
      const object = anchor.getBoundingClientRect();
      const pad = 12 * bounds.width / 1080;
      const cx = object.left + (object.width - box.width) / 2;
      const cy = object.top + (object.height - box.height) / 2;
      const options = [[box.left, box.top], [cx, object.bottom + pad], [cx, object.top - box.height - pad],
        [object.right + pad, cy], [object.left - box.width - pad, cy]];
      const otherLabels = [...canvas.querySelectorAll('[data-text], svg text')].filter(el =>
        visible(el) && !label.contains(el) && !el.closest('[data-place-label],[data-numeric-reel]'));
      let found = false;
      for (const [x,y] of options) {
        const candidate = new DOMRect(x,y,box.width,box.height);
        if (candidate.left < zone.left || candidate.right > zone.right || candidate.top < zone.top || candidate.bottom > zone.bottom ||
            collides(label,candidate,pad/2) || placed.some(other=>intersects(candidate,other,-pad/2)) ||
            otherLabels.some(other=>intersects(candidate,other.getBoundingClientRect(),-pad/2))) continue;
        const delta = new DOMPoint(x-box.left,y-box.top).matrixTransform(new DOMMatrix([matrix.a,matrix.b,matrix.c,matrix.d,0,0]).inverse());
        label.setAttribute('transform', 'translate('+delta.x+' '+delta.y+')');
        placed.push(candidate);
        found = true;
        break;
      }
      if (!found) unplaced.add(label);
    }
    const rawCustomText = [...canvas.querySelectorAll('[data-custom-visual] *')].filter(
      element =>
        element instanceof HTMLElement &&
        visible(element) &&
        !element.closest('[data-text]') &&
        [...element.childNodes].some(node => node.nodeType === 3 && node.textContent?.trim()),
    );
    for (const element of rawCustomText) issue(element, 'unmeasured-custom-text');
    const texts = [...new Set([...canvas.querySelectorAll('[data-text], svg text'), ...rawCustomText])]
      .filter(e => !e.closest('[data-numeric-reel]'))
      .filter(visible);
    for (const element of texts) {
      const box = element.getBoundingClientRect();
      const role = element.getAttribute('data-text-role');
      if ((role === 'title' || role === 'section') && !/^(["']?)Times New Roman\1(?:,|$)/i.test(getComputedStyle(element).fontFamily))
        issue(element,'incorrect-title-font');
      if (collides(element, box)) issue(element,'text-graphic-overlap');
      if (unplaced.has(element.closest('[data-place-label]')!)) issue(element,'no-safe-label-placement');
      const zone = element.closest('[data-zone]')?.getBoundingClientRect();
      const owner = element.closest('[data-object]')?.getBoundingClientRect();
      if (
        !inTransitionWindow &&
        owner &&
        (box.left < owner.left - 2 || box.right > owner.right + 2 || box.top < owner.top - 2 || box.bottom > owner.bottom + 2)
      )
        issue(element, 'text-outside-object');
      const text = element.querySelector('tspan')
        ? [...element.querySelectorAll('tspan')].map(t => t.textContent).join(' ')
        : element.textContent ?? '';
      if (!element.closest('[data-zone="subtitles"]') && isDefaultEvidenceLabel(text))
        issue(element, 'default-evidence-overlay');
      const numeric = [...text.matchAll(/[-+]?\d+(?:[.,]\d+)|[-+]?\d+\s*%/g)].map(m =>
        Number(m[0].replace('%', '').replace(',', '.').trim()),
      );
      const freeText = element.closest('[data-free-stage],[data-custom-visual]');
      const inVectorIcon = Boolean(element.closest('[data-generated-asset],[data-primitive="object"] svg,[data-primitive="asset"] svg'));
      if (storyVersion >= 2 && freeText && !inVectorIcon && Number.parseFloat(getComputedStyle(element).fontSize) < 26)
        issue(element, 'unreadable-text-size');
      if (
        storyVersion >= 2 &&
        freeText &&
        numeric.length &&
        !element.closest('[data-fact-ref]') &&
        !scene.director?.textExceptions?.some(
          e => e.target === (element.getAttribute('data-text') ?? '') && e.reason?.trim(),
        ) &&
        numeric.some(n => !facts.some(f => Math.abs(f.value - n) < 1e-8))
      )
        issue(element, 'unsourced-numeric-label');
      if (
        storyVersion >= 2 &&
        duplicatesNarration(text, scene.narration?.text ?? '') &&
        !scene.director?.textExceptions?.some(
          e => e.target === (element.getAttribute('data-text') ?? '') && e.reason?.trim(),
        )
      )
        issue(element, 'narration-as-visual');
      const inCameraZoom = Boolean(element.closest('[data-camera-zoom="active"]'));
      if (
        !inTransitionWindow &&
        !inCameraZoom &&
        zone &&
        (box.left < zone.left - 2 || box.right > zone.right + 2 || box.top < zone.top - 2 || box.bottom > zone.bottom + 2)
      )
        issue(element, 'text-outside-region');
      if (
        !inTransitionWindow &&
        !inCameraZoom &&
        (box.left < bounds.left - 1 || box.right > bounds.right + 1 || box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1)
      )
        issue(element, 'outside-canvas');
      if (element instanceof HTMLElement && element.scrollWidth > element.clientWidth + 1)
        issue(element, 'text-overflow');
    }
    for (let i = 0; i < texts.length; i++)
      for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i];
        const b = texts[j];
        const ownerA = a.closest('[data-object]');
        const ownerB = b.closest('[data-object]');
        if (
          a.closest('[data-number-transition="interpolating"]') ===
            b.closest('[data-number-transition="interpolating"]') &&
          a.closest('[data-number-transition="interpolating"]')
        )
          continue;
        if (a.contains(b) || b.contains(a) || (ownerA && ownerB && allowPair(ownerA, ownerB) && ownerA !== ownerB))
          continue;
        if (intersects(a.getBoundingClientRect(), b.getBoundingClientRect(), 2)) {
          issue(b, 'text-overlap');
          issues[issues.length - 1].withText = a.textContent ?? '';
        }
      }
    for (const label of [...canvas.querySelectorAll('[data-edge-label]')].filter(visible)) {
      const box = label.getBoundingClientRect();
      for (const path of [...canvas.querySelectorAll('path[data-edge-path]')].filter(visible) as SVGPathElement[]) {
        const matrix = path.getScreenCTM();
        if (!matrix) continue;
        const len = path.getTotalLength();
        if (
          Array.from({length: 65}, (_, i) => path.getPointAtLength((len * i) / 64)).some(p => {
            const q = new DOMPoint(p.x, p.y).matrixTransform(matrix);
            return q.x > box.left - 2 && q.x < box.right + 2 && q.y > box.top - 2 && q.y < box.bottom + 2;
          })
        )
          issue(label, 'connector-through-label');
      }
    }
    if (!inTransitionWindow) {
      for (const element of objects) {
        if (element.closest('[data-camera-zoom="active"]')) continue;
        const box = element.getBoundingClientRect();
        const zone = element.closest('[data-zone]')?.getBoundingClientRect();
        if (
          zone &&
          (box.left < zone.left - 2 || box.right > zone.right + 2 || box.top < zone.top - 2 || box.bottom > zone.bottom + 2)
        )
          issue(element, 'object-outside-region');
      }
    }
    if (storyVersion >= 2) {
      for (const zone of zones.filter(z => z.getAttribute('data-zone') === 'visual')) {
        const visual = scene.visuals.find(v => v.id === zone.getAttribute('data-visual'));
        if (!visual || !['composition', 'custom'].includes(visual.type)) continue;
        const nodes = flattenPrimitives(visual.stage?.nodes);
        const first =
          visual.type === 'custom'
            ? visual.at
            : Math.min(
                Infinity,
                ...nodes.filter(n => !['text', 'label', 'group', 'container', 'mask'].includes(n.kind)).map(n => n.at),
              );
        const cueBoundary = nodes.some(n => time >= n.at && time - n.at < 1.1 / fps);
        if (
          time > first + 0.65 &&
          !cueBoundary &&
          !scene.director?.textOnly &&
          ![...zone.querySelectorAll('[data-graphic]')].some(visible)
        )
          issue(zone, 'missing-graphic-contract');
        if (visual.type === 'custom')
          for (const graphic of zone.querySelectorAll('svg,img,canvas,video'))
            if (visible(graphic) && !graphic.closest('[data-object]')) issue(graphic, 'unbounded-custom-graphic');
      }
    }
    const outgoingEl = canvas.querySelector('[data-transition-outgoing="true"]');
    const outgoingObjects = outgoingEl ? outgoingEl.querySelectorAll('[data-object]').length : 0;
    const sharedFlightEl = canvas.querySelector('[data-shared-flight="true"]');
    const sharedFlightCount = outgoingEl
      ? Number(outgoingEl.getAttribute('data-shared-flight-count') ?? 0)
      : sharedFlightEl
        ? sharedFlightEl.children.length
        : 0;
    const morphMode = outgoingEl?.getAttribute('data-transition-morph-mode') ?? undefined;
    const componentMigrationCount = outgoingEl
      ? Number(outgoingEl.getAttribute('data-component-migration') ?? 0)
      : 0;
    const transitionState = activeTransition
      ? {
          kind: activeTransition.kind,
          duration: activeTransition.duration ?? 0.62,
          active: inTransitionWindow,
          outgoingRendered: Boolean(outgoingEl),
          outgoingObjects,
          sharedFlightCount,
          morphMode,
          componentMigrationCount,
        }
      : null;

    const objectStates = objects.map(element => {
      const r = element.getBoundingClientRect();
      return {
        id: element.getAttribute('data-object'),
        box: [
          ((r.x - bounds.x) * 1080) / bounds.width,
          ((r.y - bounds.y) * 1920) / bounds.height,
          (r.width * 1080) / bounds.width,
          (r.height * 1920) / bounds.height,
        ],
        opacity: Number(getComputedStyle(element).opacity),
        transform: getComputedStyle(element).transform,
        value: element.querySelector('[data-number-value]')?.getAttribute('data-number-value'),
      };
    });
    if (mode === 'report' || issues.length)
      console.log(
        'CHART_LAYOUT ' +
          JSON.stringify({
            scene: scene.id,
            time,
            layout,
            transitionState,
            objectStates,
            visualContent: {
              graphicCount: [...canvas.querySelectorAll('[data-graphic]')].filter(visible).length,
              visibleText: texts.map(e =>
                e.querySelector('tspan')
                  ? [...e.querySelectorAll('tspan')].map(t => t.textContent).join(' ')
                  : e.textContent ?? '',
              ),
            },
            theory: (scene.theory ?? []).map(block => ({
              ...block,
              lines: wrapText(block.text, 888, 'theory').lines,
              box: layout.theory,
            })),
            issues,
          }),
      );
    if (issues.length && mode === 'strict') cancelRender(new Error('LAYOUT_VALIDATION ' + JSON.stringify(issues)));
  }, [scene, time, layout, mode, storyVersion, facts, fps, activeTransition]);
  return null;
};


#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {assertPublicUrl} from './public-web-url.mjs';
import {assertLocal, configureVideoTemp, videoWorkspace} from './video-workspace.mjs';

const captureId = /^[a-z0-9][a-z0-9-]{0,62}$/;
const maxPixels = 24_000_000;
const sizeIsValid = size => Number.isInteger(size) && size >= 240 && size <= 2560;
const exactRect = ({x, y, width, height}) => ({
  x: Math.floor(x), y: Math.floor(y),
  width: Math.ceil(x + width) - Math.floor(x),
  height: Math.ceil(y + height) - Math.floor(y),
});

export async function captureWeb(root, slug, id) {
  if (!captureId.test(id ?? '') || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(id)) throw Error('Invalid capture id');
  const ws = videoWorkspace(root, slug);
  const configFile = path.join(ws.base, 'config', `capture-${id}.json`);
  const parent = path.join(ws.publicDir, 'captures');
  const output = path.join(parent, id);
  assertLocal(ws.base, configFile);
  assertLocal(ws.base, output);
  if (fs.existsSync(output)) throw Error('Capture already exists; use a new id to keep the saved asset immutable');
  const {
    url, viewport = {width: 540, height: 960}, deviceScaleFactor = 2,
    scope, regions = {}, testLoopback = false,
  } = JSON.parse(fs.readFileSync(configFile, 'utf8').replace(/^\uFEFF/, ''));
  if (!sizeIsValid(viewport.width) || !sizeIsValid(viewport.height) || ![1, 2].includes(deviceScaleFactor)) throw Error('Invalid viewport or device scale');
  const entries = Object.entries(regions);
  if (entries.length > 20 || entries.some(([key, selector]) => !captureId.test(key) || typeof selector !== 'string' || !selector) ||
      (scope !== undefined && (typeof scope !== 'string' || !scope))) throw Error('Invalid capture selectors');
  const target = new URL(url);
  if (testLoopback && (process.env.VIDEO_TEST_RUN !== '1' || target.hostname !== '127.0.0.1')) {
    throw Error('Loopback capture is limited to an explicit test fixture');
  }
  const assertSource = async value => {
    const candidate = new URL(value);
    if (candidate.username || candidate.password) throw Error('URL credentials are not supported');
    if (testLoopback && candidate.protocol === 'http:' && candidate.origin === target.origin) return candidate;
    if (testLoopback) throw Error('Fixture resource outside the fixture origin');
    return assertPublicUrl(candidate.href);
  };
  await assertSource(target.href);
  configureVideoTemp(root, slug);
  const browser = await chromium.launch({headless: true});
  try {
    const context = await browser.newContext({viewport, deviceScaleFactor, serviceWorkers: 'block', reducedMotion: 'reduce'});
    await context.route('**/*', async route => {
      try {
        // Follow each redirect through the same origin checks instead of automatically.
        await assertSource(route.request().url());
        if (!['GET', 'HEAD'].includes(route.request().method())) return route.abort('blockedbyclient');
        const response = await route.fetch({maxRedirects: 0, timeout: 20_000});
        await route.fulfill({response});
      } catch {
        await route.abort('blockedbyclient').catch(() => undefined);
      }
    });
    const page = await context.newPage();
    const response = await page.goto(target.href, {waitUntil: 'load', timeout: 25_000});
    if (!response?.ok()) throw Error(`Capture page did not load successfully: ${response?.status() ?? 'no response'}`);
    await assertSource(page.url());
    if (scope) await page.locator(scope).scrollIntoViewIfNeeded({timeout: 8000});
    for (const [, selector] of entries) await page.locator(selector).waitFor({state: 'visible', timeout: 8000});
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const measure = () => page.evaluate(({scope, entries}) => {
      const box = selector => {
        const elements = document.querySelectorAll(selector);
        if (elements.length !== 1) throw Error(`Expected one element: ${selector}`);
        const r = elements[0].getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) throw Error(`Empty element: ${selector}`);
        const viewport = {x: r.x, y: r.y, width: r.width, height: r.height};
        return {viewport, page: {...viewport, x: r.x + scrollX, y: r.y + scrollY}};
      };
      const body = document.body;
      const html = document.documentElement;
      const extent = {x: 0, y: 0, width: Math.max(innerWidth, html.scrollWidth, body.scrollWidth),
        height: Math.max(innerHeight, html.scrollHeight, body.scrollHeight)};
      return {extent, scroll: {x: scrollX, y: scrollY}, scope: scope ? box(scope).page : extent,
        regions: Object.fromEntries(entries.map(([key, selector]) => [key, {selector, ...box(selector),
          text: document.querySelector(selector).innerText?.trim() ?? null}]))};
    }, {scope, entries});

    const snapshot = await measure();
    const crop = exactRect(snapshot.scope);
    if (crop.x < 0 || crop.y < 0 || crop.x + crop.width > snapshot.extent.width ||
        crop.y + crop.height > snapshot.extent.height ||
        crop.width * crop.height * deviceScaleFactor ** 2 > maxPixels) throw Error('Invalid or too large capture area');
    const relative = Object.fromEntries(Object.entries(snapshot.regions).map(([key, region]) => {
      const {x, y, width, height} = region.page;
      const capture = {x: x - crop.x, y: y - crop.y, width, height};
      if (capture.x < 0 || capture.y < 0 || capture.x + width > crop.width ||
          capture.y + height > crop.height) throw Error(`Region outside capture: ${key}`);
      return [key, {...region, capture}];
    }));
    // With fullPage, Playwright's clip is in document CSS pixels even after scrolling.
    const image = await page.screenshot({fullPage: true, clip: crop, scale: 'device', timeout: 10000});
    if (JSON.stringify(await measure()) !== JSON.stringify(snapshot)) throw Error('Page geometry changed while capturing');
    const pixelWidth = image.readUInt32BE(16), pixelHeight = image.readUInt32BE(20);
    if (pixelWidth !== crop.width * deviceScaleFactor || pixelHeight !== crop.height * deviceScaleFactor) throw Error('Unexpected PNG raster dimensions');
    const layout = {version: 1, source: page.url(), viewport, deviceScaleFactor, scope: scope ?? null,
      page: snapshot.extent, scroll: snapshot.scroll, capture: crop, regions: relative,
      image: {src: `captures/${id}/image.png`, width: pixelWidth, height: pixelHeight,
        sha256: createHash('sha256').update(image).digest('hex')}};

    fs.mkdirSync(parent, {recursive: true});
    const pending = fs.mkdtempSync(path.join(parent, '.pending-'));
    try {
      fs.writeFileSync(path.join(pending, 'image.png'), image);
      fs.writeFileSync(path.join(pending, 'layout.json'), JSON.stringify(layout, null, 2) + '\n');
      fs.renameSync(pending, output);
    } finally {
      if (fs.existsSync(pending)) {
        for (const file of ['image.png', 'layout.json']) fs.rmSync(path.join(pending, file), {force: true});
        fs.rmdirSync(pending);
      }
    }
    return layout;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [slug, id, ...extra] = process.argv.slice(2);
  if (!slug || !id || extra.length) throw Error('Usage: node scripts/capture-web.mjs <slug> <capture-id>');
  const layout = await captureWeb(path.resolve(import.meta.dirname, '..'), slug, id);
  console.log(JSON.stringify(layout, null, 2));
}

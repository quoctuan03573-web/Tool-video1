#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {loadWorkbenchProject, saveWorkbenchProject, workbenchRenderProps} from './workbench-state.mjs';
import {assertLocal, videoWorkspace} from './video-workspace.mjs';

const [slug, ...extra] = process.argv.slice(2);
if (!slug || extra.length) throw Error('Usage: node scripts/motion-workbench.mjs <slug>');
const root = path.resolve(import.meta.dirname, '..');
const ws = videoWorkspace(root, slug);
const videoFile = path.join(ws.base, 'video.json');
assertLocal(ws.base, videoFile);
const readVideo = () => JSON.parse(fs.readFileSync(videoFile, 'utf8').replace(/^\uFEFF/, ''));
const video = readVideo();
const project = loadWorkbenchProject(ws, video);
if (!project) throw Error('This video has no Workbench adapter. See docs/gen-video/motion-workbench.md');
const renderer = path.resolve(root, project.scene.renderer);
assertLocal(path.join(root,'src/templates'), renderer);
const workbenchUi = path.join(root, 'src/workbench/Workbench.tsx');
const app = await build({
  stdin: {contents: `import {mount} from ${JSON.stringify(workbenchUi)};
import {ResultsWebDemo} from ${JSON.stringify(renderer)};
mount(ResultsWebDemo);`, loader: 'tsx', resolveDir: root},
  bundle: true, format: 'iife', minify: true, write: false, platform: 'browser',
  define: {'process.env.NODE_ENV': '"production"'},
});
const page = fs.readFileSync(path.join(root, 'src/workbench/index.html'));
const assets = new Map([[project.scene.camera.src, 'image/png'], ['voice.mp3', 'audio/mpeg']]);
for (const file of assets.keys()) assertLocal(ws.base, path.join(ws.publicDir, file));

function response(res, status, value, type='application/json; charset=utf-8') {
  res.writeHead(status, {'Content-Type':type, 'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff', 'Cross-Origin-Resource-Policy':'same-origin',
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; frame-ancestors 'none'"});
  res.end(type.startsWith('application/json') ? JSON.stringify(value) : value);
}

const key = fs.realpathSync(ws.base);
const digest = createHash('sha256').update(process.platform === 'win32' ? key.toLowerCase() : key).digest();
const port = 22000 + digest.readUInt32BE(0) % 28000;
const origin = `http://127.0.0.1:${port}`;
const server = http.createServer(async (req,res) => {
  try {
    if (req.headers.host !== `127.0.0.1:${port}`) return response(res,403,{error:'Invalid host'});
    if (req.method === 'GET') {
      if (req.url === '/') return response(res,200,page,'text/html; charset=utf-8');
      if (req.url === '/app.js') return response(res,200,app.outputFiles[0].contents,'text/javascript; charset=utf-8');
      if (req.url === '/project') {
        const current = loadWorkbenchProject(ws,readVideo());
        if (current.scene.renderer !== project.scene.renderer || current.scene.camera.src !== project.scene.camera.src) {
          return response(res,409,{error:'Nguồn dựng đã đổi. Mở lại Workbench.'});
        }
        const {fps, frames, width, height, baseHash, defaults, limits, saved} = current;
        return response(res,200,{slug,fps,frames,width,height,baseHash,limits,
          revision:saved?.revision ?? 0, spotlight:saved?.spotlight ?? defaults, props:workbenchRenderProps(current)});
      }
      const media = req.url?.slice(1);
      if (assets.has(media)) {
        const file = path.join(ws.publicDir,media);
        assertLocal(ws.base,file);
        return response(res,200,fs.readFileSync(file),assets.get(media));
      }
    }
    if (req.method === 'PUT' && req.url === '/project') {
      if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') {
        return response(res,403,{error:'Invalid request origin or content type'});
      }
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) return response(res,413,{error:'Edit too large'});
      }
      return response(res,200,saveWorkbenchProject(ws,readVideo(),JSON.parse(body)));
    }
    return response(res,404,{error:'Không tìm thấy yêu cầu.'});
  } catch (error) {
    return response(res,error.code === 'WORKBENCH_CONFLICT' ? 409 : 400,{error:error.message});
  }
});
server.listen(port,'127.0.0.1');
try {
  await once(server,'listening');
} catch (error) {
  if (error.code === 'EADDRINUSE') throw Error(`Workbench address is already in use: ${origin}`);
  throw error;
}
console.log(`Workbench · ${slug} · ${origin}`);

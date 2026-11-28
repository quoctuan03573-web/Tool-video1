import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {ensureBrowser} from '@remotion/renderer';

// Run in a short-lived process rooted at the Remotion project. The OS releases
// the listener even if this process is killed during download or extraction.
function lockAddress(cache) {
  const windows = process.platform === 'win32';
  const key = createHash('sha256').update(windows ? cache.toLowerCase() : cache).digest();
  if (windows) return '\\\\.\\pipe\\tool-video1-chrome-' + key.toString('hex');
  // On other hosts bind an exclusive loopback port without leaving stale files.
  return {host: '127.0.0.1', port: 20000 + key.readUInt32BE(0) % 40000, exclusive: true};
}

async function acquire(cache) {
  const address = lockAddress(cache);
  let waited = false;
  for (;;) {
    const server = net.createServer(socket => socket.destroy());
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(address, resolve);
      });
      return server;
    } catch (error) {
      if (error.code !== 'EADDRINUSE') throw error;
      if (!waited) console.error('[MP4:BROWSER] Waiting for shared Chrome cache');
      waited = true;
      await delay(250);
    }
  }
}

async function prepare() {
  const explicit = process.env.CHROME_EXECUTABLE?.trim();
  let lock;
  if (!explicit) {
    const dependencyDir = process.versions.pnp === '1' ? '.pnp' :
      process.versions.pnp === '3' ? '.yarn' : 'node_modules';
    const cache = path.resolve(dependencyDir, '.remotion');
    fs.mkdirSync(cache, {recursive: true});
    lock = await acquire(fs.realpathSync(cache));
  }

  let downloaded = false;
  const result = await ensureBrowser({
    browserExecutable: explicit ? path.resolve(explicit) : null,
    logLevel: 'error',
    onBrowserDownload: () => {
      downloaded = true;
      console.error('[MP4:BROWSER] Installing Chrome Headless Shell');
      return {onProgress: () => {}};
    },
  });
  if (!result.path) throw Error('Remotion did not return a ready Chrome executable');
  fs.accessSync(result.path, fs.constants.X_OK);
  console.error(`[MP4:BROWSER] ${downloaded ? 'Installed' : 'Reusing'} ${result.path}`);
  // No more writes to the browser cache. Allow the process to exit after stdout
  // flushes; on failure the catch below exits before another installer starts.
  lock?.unref();
  console.log(result.path);
}

prepare().catch(error => {
  console.error('[MP4:BROWSER]', error);
  process.exit(1);
});

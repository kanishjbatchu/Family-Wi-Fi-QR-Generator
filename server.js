// ==========================================================================
// Family Wi-Fi QR Generator — production static server
// --------------------------------------------------------------------------
// Serves the Vite production build (./dist) over HTTP with no external
// dependencies. The app imports the CommonJS `qrcode` package via a bare
// specifier, which only works after Vite bundles it — so we serve the built
// output rather than the raw source files.
//
// Usage:
//   npm run build      # generate ./dist (run once, or after source changes)
//   npm start          # serve ./dist on http://localhost:8080
//
// Configure with environment variables:
//   PORT=3001 HOST=0.0.0.0 node server.js
// ==========================================================================

import http from 'node:http';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, 'dist');

// Default to 8080 so the production server never collides with the Vite dev
// server (which runs on 3000). Override with the PORT env var if needed.
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || 'localhost';

// Map file extensions to Content-Type headers.
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function contentType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

// Resolve a request URL to a safe path inside ROOT. Returns null if the
// request would escape the served directory (path traversal protection).
function resolveSafePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const requested = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  const resolved = path.join(ROOT, requested);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

async function statOrNull(p) {
  try {
    return await fs.stat(p);
  } catch {
    return null;
  }
}

function sendFile(res, filePath, statusCode = 200) {
  res.writeHead(statusCode, {
    'Content-Type': contentType(filePath),
    // Vite emits content-hashed asset filenames, so they can be cached hard.
    // index.html must always be revalidated so deploys are picked up.
    'Cache-Control': /[/\\]assets[/\\]/.test(filePath)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  const stream = createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500);
    res.end('Internal Server Error');
  });
  stream.pipe(res);
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  const safePath = resolveSafePath(req.url || '/');
  if (safePath === null) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let target = safePath;
  const stat = await statOrNull(target);

  // Serve index.html for directory requests.
  if (stat && stat.isDirectory()) {
    target = path.join(target, 'index.html');
  }

  const fileStat = await statOrNull(target);
  if (fileStat && fileStat.isFile()) {
    sendFile(res, target);
    return;
  }

  // SPA-style fallback: unknown routes serve the app shell so client-side
  // navigation keeps working. (404 only for missing static assets.)
  if (!path.extname(target)) {
    const fallback = path.join(ROOT, 'index.html');
    if (await statOrNull(fallback)) {
      sendFile(res, fallback);
      return;
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
});

async function start() {
  // Fail fast with a helpful message if the build hasn't been generated yet.
  if (!(await statOrNull(path.join(ROOT, 'index.html')))) {
    console.error(
      '\n✗ Build output not found at ./dist\n' +
        '  Run "npm run build" first, then "npm start" again.\n'
    );
    process.exit(1);
  }

  server.listen(PORT, HOST, () => {
    console.log(`\n  Family Wi-Fi QR Generator`);
    // NOTE: the "Server ready at" marker is matched by .vscode/tasks.json to
    // know when to launch the browser — keep it in sync if you change it.
    console.log(`  Server ready at http://${HOST}:${PORT}\n`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n✗ Port ${PORT} is already in use. Try: PORT=8081 npm start\n`);
    } else {
      console.error(err);
    }
    process.exit(1);
  });
}

start();

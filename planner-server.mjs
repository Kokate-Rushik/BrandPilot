import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOST = '127.0.0.1';
const PORT = Number(process.env.PLANNER_PORT || 4321);
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB limit

const PLANNER_HTML_PATH = path.join(__dirname, 'planner.html');
const CONFIG_JSON_PATH = path.join(__dirname, 'project-config.json');

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function validateConfigPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return 'Configuration payload must be a JSON object.';
  }
  const requiredKeys = ['metadata', 'answers', 'features', 'architecture', 'decisions'];
  for (const key of requiredKeys) {
    if (!(key in data)) {
      return `Missing required top-level key: "${key}".`;
    }
  }
  if (!Array.isArray(data.decisions)) {
    return '"decisions" must be an array.';
  }
  return null;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/planner.html')) {
    fs.readFile(PLANNER_HTML_PATH, 'utf8', (err, html) => {
      if (err) {
        sendJson(res, 500, { error: 'Could not read planner.html', details: err.message });
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(html);
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      workspace: __dirname,
      hasSavedConfig: fs.existsSync(CONFIG_JSON_PATH)
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/config') {
    if (!fs.existsSync(CONFIG_JSON_PATH)) {
      sendJson(res, 404, { exists: false, message: 'No project-config.json saved yet.' });
      return;
    }
    fs.readFile(CONFIG_JSON_PATH, 'utf8', (err, raw) => {
      if (err) {
        sendJson(res, 500, { error: 'Failed to read project-config.json', details: err.message });
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        sendJson(res, 200, { exists: true, config: parsed });
      } catch (parseErr) {
        sendJson(res, 500, { error: 'Saved project-config.json is invalid JSON', details: parseErr.message });
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/config') {
    let body = '';
    let size = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        aborted = true;
        sendJson(res, 413, { error: 'Payload too large.' });
        req.destroy();
        return;
      }
      body += chunk.toString('utf8');
    });

    req.on('end', () => {
      if (aborted) return;
      let parsed;
      try {
        parsed = JSON.parse(body);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON body.' });
        return;
      }

      const validationError = validateConfigPayload(parsed);
      if (validationError) {
        sendJson(res, 400, { error: validationError });
        return;
      }

      // Stamp server save timestamp
      parsed.metadata = {
        ...parsed.metadata,
        lastSavedAt: new Date().toISOString(),
        savedVia: 'local-helper-server'
      };

      const formatted = JSON.stringify(parsed, null, 2) + '\n';
      fs.writeFile(CONFIG_JSON_PATH, formatted, 'utf8', (writeErr) => {
        if (writeErr) {
          sendJson(res, 500, { error: 'Failed to write project-config.json', details: writeErr.message });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          path: CONFIG_JSON_PATH,
          lastSavedAt: parsed.metadata.lastSavedAt
        });
      });
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`BrandPilot Planner Helper Server running at http://${HOST}:${PORT}/`);
  console.log(`Saving configuration strictly to: ${CONFIG_JSON_PATH}`);
  console.log('Press Ctrl+C to stop.');
});

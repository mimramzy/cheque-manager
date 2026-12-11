import { readFileSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import {
  currentUser,
  handleSignup,
  handleLogin,
  handleLogout,
  handleForgot,
  handleReset,
  handleExport,
  handleExportCsv,
  handleDeleteAccount,
  handleVerify,
  handleResendVerify,
  handleTokenLogin,
  handleTokenRevoke,
  handleRevokeAllTokens,
  readJson
} from './auth.js';
import { getStore, saveStore, dropOldPendingUsers } from './db.js';
import { mailConfig } from './mailer.js';

// Web-only pages live in web/public. The app itself is the same client that the
// Android app packages, so there is only one copy of the HTML, CSS and JS.
const PUBLIC = join(import.meta.dir, 'public');
const CLIENT = join(import.meta.dir, '..', 'app', 'src', 'main', 'assets');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin'
};

// The Android page runs from file://, so its origin is "null". It logs in with
// a bearer token, not a cookie, which is why a wildcard origin is safe here.
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-max-age': '86400'
};

function withCors(res) {
  const headers = new Headers(res.headers);
  Object.keys(CORS_HEADERS).forEach((key) => headers.set(key, CORS_HEADERS[key]));
  return new Response(res.body, { status: res.status, headers });
}

const indexTemplate = readFileSync(join(CLIENT, 'index.html'), 'utf8');

function html(body, status, headers) {
  return new Response(body, {
    status: status || 200,
    headers: Object.assign(
      { 'content-type': MIME['.html'], 'cache-control': 'no-store' },
      SECURITY_HEADERS,
      headers || {}
    )
  });
}

function redirect(to) {
  return new Response(null, { status: 302, headers: Object.assign({ location: to }, SECURITY_HEADERS) });
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign(
      { 'content-type': MIME['.json'], 'cache-control': 'no-store' },
      SECURITY_HEADERS,
      headers || {}
    )
  });
}

function bootJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
}

function appPage(user) {
  const store = getStore(user.id);
  // Always send an object. A null would make the client fall back to its local
  // cache, which may hold cheques from another account on the same browser.
  const data = store.data || { items: [], trash: [], settings: null };
  const boot =
    '<script>window.__CM_USER__=' +
    bootJson({ email: user.email, name: user.name }) +
    ';window.__CM_VERSION__=' +
    store.version +
    ';window.__CM_DATA__=' +
    bootJson(data) +
    ';</script>';
  return indexTemplate
    .replace('</head>', boot + '\n</head>')
    .replace('</body>', '<script src="saas.js"></script>\n</body>');
}

/* --- login throttling --- */
const attempts = new Map();
const WINDOW = 10 * 60 * 1000;
const MAX_TRIES = 12;

function tooManyAttempts(ip) {
  const rec = attempts.get(ip);
  if (!rec) return false;
  if (Date.now() - rec.at > WINDOW) {
    attempts.delete(ip);
    return false;
  }
  return rec.count >= MAX_TRIES;
}

const resetAsked = new Map();
const RESET_WINDOW = 15 * 60 * 1000;
const RESET_MAX = 5;

// At most 5 reset emails per IP in 15 minutes.
function resetTooOften(ip) {
  const rec = resetAsked.get(ip);
  if (!rec) return false;
  if (Date.now() - rec.at > RESET_WINDOW) {
    resetAsked.delete(ip);
    return false;
  }
  return rec.count >= RESET_MAX;
}

function noteResetAsked(ip) {
  const rec = resetAsked.get(ip) || { at: Date.now(), count: 0 };
  if (Date.now() - rec.at > RESET_WINDOW) {
    rec.at = Date.now();
    rec.count = 0;
  }
  rec.count++;
  resetAsked.set(ip, rec);
}

function noteAttempt(ip, failed) {
  const rec = attempts.get(ip) || { at: Date.now(), count: 0 };
  if (Date.now() - rec.at > WINDOW) {
    rec.at = Date.now();
    rec.count = 0;
  }
  if (failed) rec.count++;
  attempts.set(ip, rec);
}

async function api(req, pathname) {
  const ip = req.headers.get('x-forwarded-for') || 'local';

  if (pathname === '/api/auth/signup' && req.method === 'POST') {
    if (tooManyAttempts(ip)) return json({ error: 'Too many tries. Wait 10 minutes.' }, 429);
    const res = await handleSignup(req);
    noteAttempt(ip, res.status >= 400);
    return res;
  }

  if (pathname === '/api/auth/login' && req.method === 'POST') {
    if (tooManyAttempts(ip)) return json({ error: 'Too many tries. Wait 10 minutes.' }, 429);
    const res = await handleLogin(req);
    noteAttempt(ip, res.status >= 400);
    return res;
  }

  if (pathname === '/api/auth/forgot' && req.method === 'POST') {
    if (resetTooOften(ip)) return json({ ok: true });
    noteResetAsked(ip);
    return handleForgot(req);
  }

  if (pathname === '/api/auth/reset' && req.method === 'POST') {
    return handleReset(req);
  }

  if (pathname === '/api/auth/token' && req.method === 'POST') {
    if (tooManyAttempts(ip)) return json({ error: 'Too many tries. Wait 10 minutes.' }, 429);
    const res = await handleTokenLogin(req);
    noteAttempt(ip, res.status >= 400);
    return res;
  }

  if (pathname === '/api/auth/token/revoke' && req.method === 'POST') {
    return handleTokenRevoke(req);
  }

  if (pathname === '/api/auth/verify' && req.method === 'POST') {
    return handleVerify(req);
  }

  if (pathname === '/api/auth/resend-verify' && req.method === 'POST') {
    if (resetTooOften(ip)) return json({ ok: true });
    noteResetAsked(ip);
    return handleResendVerify(req);
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    return handleLogout(req);
  }

  const user = currentUser(req);

  if (pathname === '/api/me' && req.method === 'GET') {
    if (!user) return json({ error: 'Not signed in.' }, 401);
    return json({ user: { email: user.email, name: user.name } });
  }

  if (pathname === '/api/data') {
    if (!user) return json({ error: 'Not signed in.' }, 401);
    if (req.method === 'GET') {
      const store = getStore(user.id);
      return json({ data: store.data, updatedAt: store.updatedAt, version: store.version });
    }
    if (req.method === 'PUT') {
      let body;
      try {
        body = await readJson(req);
      } catch (e) {
        return json({ error: 'That data is too large or not valid.' }, 400);
      }
      const data = body && body.data;
      if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
        return json({ error: 'Bad data.' }, 400);
      }
      if (data.items.length > 20000) return json({ error: 'Too many cheques.' }, 400);
      const baseVersion = Number(body.baseVersion);
      if (!Number.isInteger(baseVersion) || baseVersion < 0) {
        return json({ error: 'Send the version of the copy you have.' }, 400);
      }
      const result = saveStore(user.id, data, baseVersion);
      if (!result.ok) {
        return json(
          {
            conflict: true,
            error: 'Another device saved newer changes.',
            version: result.version,
            updatedAt: result.updatedAt,
            data: result.data
          },
          409
        );
      }
      return json({ ok: true, version: result.version, updatedAt: result.updatedAt });
    }
    return json({ error: 'Method not allowed.' }, 405);
  }

  if (pathname === '/api/account/export' && req.method === 'GET') {
    if (!user) return json({ error: 'Not signed in.' }, 401);
    return handleExport(req);
  }

  if (pathname === '/api/account/export.csv' && req.method === 'GET') {
    if (!user) return json({ error: 'Not signed in.' }, 401);
    return handleExportCsv(req);
  }

  if (pathname === '/api/account/revoke-tokens' && req.method === 'POST') {
    if (!user) return json({ error: 'Not signed in.' }, 401);
    return handleRevokeAllTokens(req);
  }

  if (pathname === '/api/account/delete' && req.method === 'POST') {
    if (!user) return json({ error: 'Not signed in.' }, 401);
    return handleDeleteAccount(req);
  }

  return json({ error: 'Not found.' }, 404);
}

function serveFile(pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (rel.indexOf('..') !== -1) return null;
  let file = null;
  for (const root of [PUBLIC, CLIENT]) {
    const candidate = normalize(join(root, rel));
    if (!candidate.startsWith(root)) continue;
    try {
      if (statSync(candidate).isFile()) {
        file = candidate;
        break;
      }
    } catch (e) {
      /* try the next folder */
    }
  }
  if (!file) return null;
  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
  const cache = rel.endsWith('.html') || rel === 'saas.js' ? 'no-store' : 'public, max-age=300';
  return new Response(Bun.file(file), {
    headers: Object.assign({ 'content-type': type, 'cache-control': cache }, SECURITY_HEADERS)
  });
}

const server = Bun.serve({
  port: PORT,
  hostname: HOST,
  async fetch(req) {
    const url = new URL(req.url);
    const pathname = url.pathname;

    // Used by the Docker health check. No login and no data needed. The mail
    // part shows if the server can send email, without leaking the key.
    if (pathname === '/health') {
      const mail = mailConfig();
      return json({
        ok: true,
        uptime: Math.round(process.uptime()),
        mail: {
          configured: mail.apiKey.length > 0,
          from: mail.from,
          fromIsTest: mail.from.indexOf('onboarding@resend.dev') !== -1
        }
      });
    }

    if (pathname.startsWith('/api/')) {
      if (req.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      try {
        return withCors(await api(req, pathname));
      } catch (e) {
        console.error('api error', e);
        return withCors(json({ error: 'Something went wrong.' }, 500));
      }
    }

    if (pathname === '/login.html') {
      if (currentUser(req)) return redirect('/');
      return serveFile(pathname) || new Response('Not found', { status: 404 });
    }

    if (pathname === '/') {
      const user = currentUser(req);
      if (!user) return redirect('/login.html');
      return html(appPage(user));
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405 });
    }

    if (pathname === '/favicon.ico') return new Response(null, { status: 204 });

    const res = serveFile(pathname);
    if (res) return res;
    return new Response('Not found', { status: 404, headers: SECURITY_HEADERS });
  }
});

// Unconfirmed sign-ups only hold an email for a week. Clean at start, on each
// sign-up, and every 6 hours so a long run does not keep them.
function cleanPendingUsers() {
  const removed = dropOldPendingUsers(Date.now() - 7 * 86400000);
  if (removed > 0) console.log('[cleanup] removed ' + removed + ' unconfirmed account(s)');
}

cleanPendingUsers();
setInterval(cleanPendingUsers, 6 * 3600 * 1000);

console.log('Cheque Manager web app on http://' + HOST + ':' + server.port);

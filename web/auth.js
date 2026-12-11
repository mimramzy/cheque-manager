import { createHash, randomBytes } from 'node:crypto';
import { sendPasswordResetEmail, sendVerifyEmail } from './mailer.js';
import {
  createUser,
  findUserByEmail,
  findUserById,
  createSession,
  userForSession,
  endSession,
  savePasswordReset,
  findPasswordReset,
  markPasswordResetUsed,
  clearPasswordResets,
  updatePassword,
  deleteSessionsForUser,
  deleteAccount,
  getStore,
  updatePendingUser,
  dropOldPendingUsers,
  isVerified,
  saveEmailVerification,
  findEmailVerification,
  confirmEmail,
  createApiToken,
  revokeAllApiTokens,
  findApiToken,
  touchApiToken,
  revokeApiToken
} from './db.js';

export const COOKIE = 'cm_session';

export function parseCookies(req) {
  const out = {};
  const raw = req.headers.get('cookie') || '';
  raw.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

export function sessionToken(req) {
  return parseCookies(req)[COOKIE] || '';
}

// The app sends a bearer token. The web keeps its session cookie.
export function currentUser(req) {
  const auth = (req.headers.get('authorization') || '').trim();
  const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(auth);
  if (match) {
    const row = findApiToken(hashToken(match[1]));
    if (!row || row.expires_at < Date.now()) return null;
    touchApiToken(row.token_hash);
    return findUserById(row.user_id);
  }
  return userForSession(sessionToken(req));
}

function cookieHeader(req, token, maxAge) {
  const secure =
    new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  return (
    COOKIE +
    '=' +
    token +
    '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
    maxAge +
    (secure ? '; Secure' : '')
  );
}

export function startSession(req, user) {
  const token = createSession(user.id);
  return cookieHeader(req, token, 30 * 86400);
}

export function clearSession(req) {
  endSession(sessionToken(req));
  return cookieHeader(req, '', 0);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normaliseEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  return EMAIL_RE.test(email) && email.length <= 190 ? email : '';
}

export async function readJson(req) {
  const text = await req.text();
  if (text.length > 4000000) throw new Error('too large');
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error('bad json');
  }
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign(
      { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      headers || {}
    )
  });
}

export async function handleSignup(req) {
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'Enter valid details.' }, 400);
  }
  const email = normaliseEmail(body.email);
  const password = String(body.password || '');
  const name = String(body.name || '').trim().slice(0, 80);
  if (!email) return json({ error: 'Enter a valid email address.' }, 400);
  if (password.length < 8) return json({ error: 'Use a password of 8 characters or more.' }, 400);
  if (password.length > 200) return json({ error: 'That password is too long.' }, 400);
  // Clean on sign-up too, so a long-running server keeps the 7-day promise.
  dropOldPendingUsers(Date.now() - 7 * 86400000);
  const hash = await Bun.password.hash(password);
  const existing = findUserByEmail(email);
  if (existing) {
    if (isVerified(existing)) {
      return json({ error: 'An account with this email already exists. Log in instead.' }, 409);
    }
    // The address is not confirmed yet, so this try replaces the first one:
    // the user must be able to log in with the password typed just now.
    updatePendingUser(existing.id, name, hash);
    const again = await sendVerification(req, existing);
    return json(
      {
        ok: true,
        needVerify: true,
        email: email,
        emailSent: again.sent,
        mailReason: again.reason || null,
        devLink: again.link || null
      },
      200
    );
  }

  let user;
  try {
    user = createUser(email, name, hash);
  } catch (e) {
    return json({ error: 'An account with this email already exists. Log in instead.' }, 409);
  }
  const mail = await sendVerification(req, user);
  // No session yet: the address must be confirmed first.
  return json(
    {
      ok: true,
      needVerify: true,
      email: email,
      emailSent: mail.sent,
      mailReason: mail.reason || null,
      devLink: mail.link || null
    },
    201
  );
}

const TOKEN_DAYS = 90;

// Log in from the app. Only a confirmed email gets a token.
export async function handleTokenLogin(req) {
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'Enter valid details.' }, 400);
  }
  const email = normaliseEmail(body.email);
  const password = String(body.password || '');
  if (!email || !password) return json({ error: 'Enter your email and password.' }, 400);
  const user = findUserByEmail(email);
  const ok = user ? await Bun.password.verify(password, user.pass_hash) : false;
  if (!ok) return json({ error: 'Wrong email or password.' }, 401);
  if (!isVerified(user)) {
    return json(
      {
        error: 'Confirm your email first. Open the link we sent to ' + user.email + '.',
        needVerify: true
      },
      403
    );
  }
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + TOKEN_DAYS * 86400000;
  createApiToken(hashToken(token), user.id, expiresAt);
  return json({
    ok: true,
    token: token,
    expiresAt: new Date(expiresAt).toISOString(),
    user: { email: user.email, name: user.name }
  });
}

// Cuts off every phone that holds a token. The web session keeps working.
export function handleRevokeAllTokens(req) {
  const user = currentUser(req);
  if (!user) return json({ error: 'Not signed in.' }, 401);
  const revoked = revokeAllApiTokens(user.id);
  return json({ ok: true, revoked: revoked });
}

// Ends the token that made this request. Signing out on the phone calls this.
export function handleTokenRevoke(req) {
  const auth = (req.headers.get('authorization') || '').trim();
  const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(auth);
  if (match) {
    const row = findApiToken(hashToken(match[1]));
    if (row) revokeApiToken(row.token_hash);
  }
  return json({ ok: true });
}

const VERIFY_HOURS = 24;

async function sendVerification(req, user) {
  const token = randomBytes(32).toString('hex');
  saveEmailVerification(hashToken(token), user.id, Date.now() + VERIFY_HOURS * 3600000);
  const link = resetBaseUrl(req) + '/verify-email.html?token=' + token;
  return sendVerifyEmail(user.email, link);
}

export async function handleVerify(req) {
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'This link is not valid. Ask for a new one.' }, 400);
  }
  const token = String(body.token || '').trim();
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return json({ error: 'This link is not valid. Ask for a new one.' }, 400);
  }
  const row = findEmailVerification(hashToken(token));
  if (!row || row.used_at || row.expires_at < Date.now()) {
    return json({ error: 'This link has expired. Ask for a new one.' }, 400);
  }
  const user = findUserById(row.user_id);
  if (!user) return json({ error: 'This account no longer exists.' }, 400);
  confirmEmail(user.id, row.token_hash);
  const fresh = findUserById(user.id);
  return json(
    { ok: true, user: { email: fresh.email, name: fresh.name } },
    200,
    { 'set-cookie': startSession(req, fresh) }
  );
}

// Always answers the same way, so the page cannot find out which emails exist.
export async function handleResendVerify(req) {
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'Enter a valid email address.' }, 400);
  }
  const email = normaliseEmail(body.email);
  if (!email) return json({ error: 'Enter a valid email address.' }, 400);
  const user = findUserByEmail(email);
  if (!user || isVerified(user)) return json({ ok: true, emailSent: false });
  const mail = await sendVerification(req, user);
  return json({
    ok: true,
    emailSent: mail.sent,
    mailReason: mail.reason || null,
    devLink: mail.link || null
  });
}

export async function handleLogin(req) {
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'Enter valid details.' }, 400);
  }
  const email = normaliseEmail(body.email);
  const password = String(body.password || '');
  if (!email || !password) return json({ error: 'Enter your email and password.' }, 400);
  const user = findUserByEmail(email);
  const ok = user ? await Bun.password.verify(password, user.pass_hash) : false;
  if (!ok) return json({ error: 'Wrong email or password.' }, 401);
  if (!isVerified(user)) {
    return json(
      {
        error: 'Confirm your email first. Open the link we sent to ' + user.email + '.',
        needVerify: true
      },
      403
    );
  }
  return json(
    { ok: true, user: { email: user.email, name: user.name } },
    200,
    { 'set-cookie': startSession(req, user) }
  );
}

export function handleLogout(req) {
  return json({ ok: true }, 200, { 'set-cookie': clearSession(req) });
}

// Everything the account holds, as one JSON file to download.
export function handleExport(req) {
  const user = currentUser(req);
  if (!user) return json({ error: 'Not signed in.' }, 401);
  const store = getStore(user.id);
  const day = new Date().toISOString().slice(0, 10);
  const payload = {
    app: 'Cheque Manager',
    format: 'cheque-manager-export',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    account: {
      email: user.email,
      name: user.name,
      createdAt: new Date(user.created_at).toISOString()
    },
    cheques: store.data,
    savedAt: store.updatedAt ? new Date(store.updatedAt).toISOString() : null
  };
  return json(payload, 200, {
    'content-disposition': 'attachment; filename="cheque-manager-data-' + day + '.json"'
  });
}

function csvCell(value) {
  const s = String(value == null ? '' : value);
  return /["\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// One row per cheque, with the same columns the app's CSV export and import
// use, so a spreadsheet or the app can read it back.
export function handleExportCsv(req) {
  const user = currentUser(req);
  if (!user) return json({ error: 'Not signed in.' }, 401);
  const store = getStore(user.id);
  const data = store.data || {};
  const items = Array.isArray(data.items) ? data.items.slice() : [];
  const fallbackCurrency = (data.settings && data.settings.currency) || '';
  const today = new Date().toISOString().slice(0, 10);
  const header = [
    'Partner', 'Amount', 'Currency', 'Cheque number', 'Bank',
    'Issue date', 'Due date', 'Status', 'Notes', 'Direction'
  ];
  const lines = [header.join(',')];
  items
    .sort((a, b) => (String(a.dueDate || '') < String(b.dueDate || '') ? -1 : 1))
    .forEach((c) => {
      const overdue = c.status === 'pending' && c.dueDate && c.dueDate < today;
      lines.push(
        [
          c.partner, c.amount, c.currency || fallbackCurrency, c.number, c.bank,
          c.issueDate, c.dueDate, overdue ? 'overdue' : c.status, c.notes,
          c.direction === 'in' ? 'in' : 'out'
        ].map(csvCell).join(',')
      );
    });
  return new Response('\uFEFF' + lines.join('\r\n') + '\r\n', {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="cheque-manager-cheques-' + today + '.csv"',
      'cache-control': 'no-store'
    }
  });
}

// Deletes the account and every cheque. The password must be typed again.
export async function handleDeleteAccount(req) {
  const user = currentUser(req);
  if (!user) return json({ error: 'Not signed in.' }, 401);
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'Enter your password.' }, 400);
  }
  const password = String(body.password || '');
  if (!password) return json({ error: 'Enter your password.' }, 400);
  const ok = await Bun.password.verify(password, user.pass_hash);
  if (!ok) return json({ error: 'Wrong password. Nothing was deleted.' }, 403);
  deleteAccount(user.id);
  return json({ ok: true }, 200, { 'set-cookie': cookieHeader(req, '', 0) });
}

const RESET_MINUTES = 60;

function resetBaseUrl(req) {
  const configured = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const url = new URL(req.url);
  const proto = (req.headers.get('x-forwarded-proto') || url.protocol.replace(':', '')).split(',')[0].trim();
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host;
  return proto + '://' + host;
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

// Always answers the same way, so the page cannot be used to find out which
// emails have an account.
export async function handleForgot(req) {
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'Enter valid details.' }, 400);
  }
  const email = normaliseEmail(body.email);
  if (!email) return json({ error: 'Enter a valid email address.' }, 400);

  const user = findUserByEmail(email);
  if (user) {
    const token = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + RESET_MINUTES * 60000;
    savePasswordReset(hashToken(token), user.id, expiresAt);
    const link = resetBaseUrl(req) + '/reset-password.html?token=' + token;
    await sendPasswordResetEmail(user.email, link);
  }
  return json({ ok: true });
}

export async function handleReset(req) {
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return json({ error: 'Enter valid details.' }, 400);
  }
  const token = String(body.token || '').trim();
  const password = String(body.password || '');

  if (!/^[a-f0-9]{64}$/.test(token)) {
    return json({ error: 'This link is not valid. Ask for a new one.' }, 400);
  }
  if (password.length < 8) return json({ error: 'Use a password of 8 characters or more.' }, 400);
  if (password.length > 200) return json({ error: 'That password is too long.' }, 400);

  const row = findPasswordReset(hashToken(token));
  if (!row || row.used_at || row.expires_at < Date.now()) {
    return json({ error: 'This link has expired. Ask for a new one.' }, 400);
  }

  const passHash = await Bun.password.hash(password);
  updatePassword(row.user_id, passHash);
  markPasswordResetUsed(row.token_hash);
  clearPasswordResets(row.user_id);
  // A reset signs the account out everywhere else.
  deleteSessionsForUser(row.user_id);
  return json({ ok: true });
}

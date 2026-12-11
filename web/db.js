import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';

const dataDir = import.meta.dir + '/data';
mkdirSync(dataDir, { recursive: true });

export const db = new Database(dataDir + '/app.db', { create: true });
db.exec('PRAGMA journal_mode = WAL;');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT '',
    pass_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    verified_at INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS stores (
    user_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    version INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS email_verifications (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS api_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    last_used_at INTEGER NOT NULL DEFAULT 0
  );
`);

// Add the version column to databases created before sync checks.
const storeColumns = db.query('PRAGMA table_info(stores)').all().map((c) => c.name);
if (storeColumns.indexOf('version') === -1) {
  db.exec('ALTER TABLE stores ADD COLUMN version INTEGER NOT NULL DEFAULT 0');
}

// Accounts created before email confirmation existed are already in use, so
// they count as confirmed.
const userColumns = db.query('PRAGMA table_info(users)').all().map((c) => c.name);
if (userColumns.indexOf('verified_at') === -1) {
  db.exec('ALTER TABLE users ADD COLUMN verified_at INTEGER NOT NULL DEFAULT 0');
  db.exec('UPDATE users SET verified_at = created_at');
}

const userByEmail = db.query('SELECT * FROM users WHERE email = ?1');
const userById = db.query('SELECT * FROM users WHERE id = ?1');
const insertUser = db.query(
  'INSERT INTO users (id, email, name, pass_hash, created_at) VALUES (?1, ?2, ?3, ?4, ?5)'
);
const insertSession = db.query(
  'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)'
);
const sessionRow = db.query('SELECT * FROM sessions WHERE token = ?1');
const dropSession = db.query('DELETE FROM sessions WHERE token = ?1');
const dropExpired = db.query('DELETE FROM sessions WHERE expires_at < ?1');
const storeRow = db.query('SELECT * FROM stores WHERE user_id = ?1');
const upsertStore = db.query(
  `INSERT INTO stores (user_id, data, updated_at, version) VALUES (?1, ?2, ?3, ?4)
   ON CONFLICT(user_id) DO UPDATE SET data = ?2, updated_at = ?3, version = ?4`
);
const insertReset = db.query(
  'INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)'
);
const resetRow = db.query('SELECT * FROM password_resets WHERE token_hash = ?1');
const useReset = db.query('UPDATE password_resets SET used_at = ?2 WHERE token_hash = ?1');
const clearResets = db.query('DELETE FROM password_resets WHERE user_id = ?1');
const pruneResets = db.query('DELETE FROM password_resets WHERE expires_at < ?1');
const setPassword = db.query('UPDATE users SET pass_hash = ?2 WHERE id = ?1');
const dropUserSessions = db.query('DELETE FROM sessions WHERE user_id = ?1');

export function createUser(email, name, passHash) {
  const id = crypto.randomUUID();
  insertUser.run(id, email, name, passHash, Date.now());
  return userById.get(id);
}

export function findUserByEmail(email) {
  return userByEmail.get(email) || null;
}

export function findUserById(id) {
  return userById.get(id) || null;
}

const updatePendingProfile = db.query('UPDATE users SET name = ?2, pass_hash = ?3 WHERE id = ?1');

// A second sign-up with the same unconfirmed address replaces the first try.
export function updatePendingUser(userId, name, passHash) {
  updatePendingProfile.run(userId, name, passHash);
}

export function createSession(userId) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const now = Date.now();
  insertSession.run(token, userId, now, now + 30 * 86400000);
  dropExpired.run(now);
  return token;
}

export function userForSession(token) {
  if (!token) return null;
  const row = sessionRow.get(token);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    dropSession.run(token);
    return null;
  }
  return userById.get(row.user_id) || null;
}

export function endSession(token) {
  if (token) dropSession.run(token);
}

export function savePasswordReset(tokenHash, userId, expiresAt) {
  const now = Date.now();
  pruneResets.run(now);
  insertReset.run(tokenHash, userId, now, expiresAt);
}

export function findPasswordReset(tokenHash) {
  return resetRow.get(tokenHash) || null;
}

export function markPasswordResetUsed(tokenHash) {
  useReset.run(tokenHash, Date.now());
}

export function clearPasswordResets(userId) {
  clearResets.run(userId);
}

export function updatePassword(userId, passHash) {
  setPassword.run(userId, passHash);
}

export function deleteSessionsForUser(userId) {
  dropUserSessions.run(userId);
}

const insertApiToken = db.query(
  'INSERT INTO api_tokens (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)'
);
const apiTokenRow = db.query('SELECT * FROM api_tokens WHERE token_hash = ?1');
const touchApiTokenRow = db.query('UPDATE api_tokens SET last_used_at = ?2 WHERE token_hash = ?1');
const dropApiToken = db.query('DELETE FROM api_tokens WHERE token_hash = ?1');
const dropUserApiTokens = db.query('DELETE FROM api_tokens WHERE user_id = ?1');
const pruneApiTokens = db.query('DELETE FROM api_tokens WHERE expires_at < ?1');

export function createApiToken(tokenHash, userId, expiresAt) {
  pruneApiTokens.run(Date.now());
  insertApiToken.run(tokenHash, userId, Date.now(), expiresAt);
}

export function findApiToken(tokenHash) {
  return apiTokenRow.get(tokenHash) || null;
}

export function touchApiToken(tokenHash) {
  touchApiTokenRow.run(tokenHash, Date.now());
}

export function revokeApiToken(tokenHash) {
  dropApiToken.run(tokenHash);
}

export function revokeAllApiTokens(userId) {
  return dropUserApiTokens.run(userId).changes;
}

const dropStoreRow = db.query('DELETE FROM stores WHERE user_id = ?1');
const dropUserRow = db.query('DELETE FROM users WHERE id = ?1');
const dropUserVerifications = db.query('DELETE FROM email_verifications WHERE user_id = ?1');
const markUserVerified = db.query('UPDATE users SET verified_at = ?2 WHERE id = ?1');
const pendingUsers = db.query('SELECT id FROM users WHERE verified_at = 0 AND created_at < ?1');

// Remove the account and all rows that belong to it, in one transaction.
export function deleteAccount(userId) {
  db.transaction(() => {
    dropStoreRow.run(userId);
    dropUserSessions.run(userId);
    clearResets.run(userId);
    dropUserVerifications.run(userId);
    dropUserApiTokens.run(userId);
    dropUserRow.run(userId);
  })();
}

const insertVerification = db.query(
  'INSERT INTO email_verifications (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)'
);
const verificationRow = db.query('SELECT * FROM email_verifications WHERE token_hash = ?1');
const useVerification = db.query('UPDATE email_verifications SET used_at = ?2 WHERE token_hash = ?1');

export function isVerified(user) {
  return !!user && !!user.verified_at;
}

export function saveEmailVerification(tokenHash, userId, expiresAt) {
  const now = Date.now();
  dropUserVerifications.run(userId);
  insertVerification.run(tokenHash, userId, now, expiresAt);
}

export function findEmailVerification(tokenHash) {
  return verificationRow.get(tokenHash) || null;
}

export function confirmEmail(userId, tokenHash) {
  db.transaction(() => {
    markUserVerified.run(userId, Date.now());
    useVerification.run(tokenHash, Date.now());
  })();
}

// Unconfirmed sign-ups are removed so a mistyped address cannot hold an email.
export function dropOldPendingUsers(olderThan) {
  const rows = pendingUsers.all(olderThan);
  rows.forEach((row) => deleteAccount(row.id));
  return rows.length;
}

function parseStored(raw) {
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

export function getStore(userId) {
  const row = storeRow.get(userId);
  if (!row) return { data: null, updatedAt: 0, version: 0 };
  return { data: parseStored(row.data), updatedAt: row.updated_at, version: row.version };
}

// The client sends the version it last saw. A different version means another
// device saved in between, so the write is refused instead of overwriting it.
export function saveStore(userId, data, baseVersion) {
  const row = storeRow.get(userId);
  const current = row ? row.version : 0;
  if (baseVersion !== current) {
    return {
      ok: false,
      version: current,
      updatedAt: row ? row.updated_at : 0,
      data: row ? parseStored(row.data) : null
    };
  }
  const now = Date.now();
  const version = current + 1;
  upsertStore.run(userId, JSON.stringify(data), now, version);
  return { ok: true, version, updatedAt: now };
}

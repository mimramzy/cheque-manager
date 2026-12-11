'use strict';
/* App sync. Pulls the account copy, merges per cheque with the shared rules,
   then pushes with the server version. It runs only inside the app, where the
   native layer holds the account and token.
   Rules: a failed sync never removes local data, and photos stay on the phone. */
(function () {
  if (typeof hasBridge !== 'function' || !hasBridge('getAccount')) return;

  var META_KEY = 'cheque.sync.v1';
  var stopped = false;
  var running = false;
  var pending = false;
  var timer = null;
  var retryMs = 5000;
  var applyingRemote = false;

  function readAccount() {
    try {
      var raw = bridge().getAccount();
      if (!raw) return null;
      var acc = JSON.parse(raw);
      return acc && acc.token && acc.email ? acc : null;
    } catch (e) {
      return null;
    }
  }

  function baseUrl(acc) {
    return String(acc.server || '').replace(/\/+$/, '');
  }

  function readMeta(acc) {
    var meta = null;
    try {
      meta = JSON.parse(localStorage.getItem(META_KEY) || 'null');
    } catch (e) {
      meta = null;
    }
    if (!meta || meta.server !== baseUrl(acc) || meta.email !== acc.email) {
      meta = { server: baseUrl(acc), email: acc.email, version: 0 };
      writeMeta(meta);
    }
    return meta;
  }

  function writeMeta(meta) {
    try {
      localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch (e) { /* not fatal */ }
  }

  function clearMeta() {
    try {
      localStorage.removeItem(META_KEY);
    } catch (e) { /* ignore */ }
  }

  function setState(text) {
    var el = document.getElementById('cmSyncState');
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
  }

  function localView() {
    return {
      items: state.cheques,
      trash: state.trash,
      settings: state.settings,
      settingsAt: state.settingsAt || 0,
      deletions: state.deletions || {},
      purges: state.purges || {}
    };
  }

  // Photos are files on the phone. They never go to the server.
  function photoIds() {
    var map = {};
    function take(list) {
      (Array.isArray(list) ? list : []).forEach(function (c) {
        if (c && c.id && c.photo) map[c.id] = c.photo;
      });
    }
    take(state.cheques);
    take(state.trash);
    return map;
  }

  function stripPhotos(data) {
    function clean(list) {
      return (Array.isArray(list) ? list : []).map(function (c) {
        if (!c || typeof c !== 'object') return c;
        var copy = {};
        Object.keys(c).forEach(function (key) {
          if (key !== 'photo') copy[key] = c[key];
        });
        return copy;
      });
    }
    return {
      items: clean(data.items),
      trash: clean(data.trash),
      settings: data.settings,
      settingsAt: data.settingsAt || 0,
      deletions: data.deletions || {},
      purges: data.purges || {}
    };
  }

  function restorePhotos(merged, map) {
    function put(list) {
      (Array.isArray(list) ? list : []).forEach(function (c) {
        if (c && c.id && map[c.id]) c.photo = map[c.id];
      });
    }
    put(merged.items);
    put(merged.trash);
  }

  // Stable text for a store, so two copies can be compared.
  function canon(value) {
    if (Array.isArray(value)) return '[' + value.map(canon).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(function (k) {
        return JSON.stringify(k) + ':' + canon(value[k]);
      }).join(',') + '}';
    }
    return JSON.stringify(value === undefined ? null : value);
  }

  function byId(list) {
    return (Array.isArray(list) ? list.slice() : []).sort(function (a, b) {
      var x = String(a && a.id);
      var y = String(b && b.id);
      return x < y ? -1 : (x > y ? 1 : 0);
    });
  }

  function sameStore(a, b) {
    function shape(d) {
      d = d || {};
      return {
        items: byId(d.items),
        trash: byId(d.trash),
        settings: d.settings || null,
        settingsAt: d.settingsAt || 0,
        deletions: d.deletions || {},
        purges: d.purges || {}
      };
    }
    return canon(shape(a)) === canon(shape(b));
  }

  function applyMerged(merged) {
    state.cheques = merged.items;
    state.trash = merged.trash;
    state.settings = merged.settings || state.settings;
    state.deletions = merged.deletions || {};
    state.purges = merged.purges || {};
    state.settingsAt = merged.settingsAt || 0;
    applyingRemote = true;
    try {
      persist();
    } finally {
      applyingRemote = false;
    }
    if (typeof render === 'function') render();
  }

  function schedule(ms) {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(runSync, ms);
  }

  async function request(acc, method, body) {
    var headers = { authorization: 'Bearer ' + acc.token };
    if (body) headers['content-type'] = 'application/json';
    return fetch(baseUrl(acc) + '/api/data', {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined
    });
  }

  async function attempt(acc, meta) {
    var pull = await request(acc, 'GET');
    if (pull.status === 401) return { stop: true };
    if (!pull.ok) throw new Error('pull failed');
    var remote = await pull.json();
    // Keep a clean copy: the merge can add local photos to the pulled objects.
    var remoteCopy = remote.data ? JSON.parse(JSON.stringify(remote.data)) : null;

    var merged = window.ChequeSync.mergeData(localView(), remote.data || {
      items: [],
      trash: [],
      settings: null
    });
    restorePhotos(merged, photoIds());
    applyMerged(merged);

    var outgoing = stripPhotos(merged);
    // The server already holds this copy. Do not raise its version.
    if (sameStore(outgoing, remoteCopy)) {
      meta.version = Number(remote.version) || 0;
      writeMeta(meta);
      return { ok: true };
    }

    var push = await request(acc, 'PUT', {
      baseVersion: Number(remote.version) || 0,
      data: outgoing
    });
    if (push.status === 401) return { stop: true };
    if (push.status === 409) return { retry: true };
    if (!push.ok) throw new Error('push failed');
    var saved = await push.json();
    meta.version = Number(saved.version) || meta.version;
    writeMeta(meta);
    return { ok: true };
  }

  async function runSync() {
    if (stopped) return;
    if (running) {
      // A change arrived during a sync. Run once more when it ends.
      pending = true;
      return;
    }
    var acc = readAccount();
    if (!acc) {
      setState('');
      return;
    }
    running = true;
    setState('Syncing…');
    var meta = readMeta(acc);
    try {
      var result = { retry: true };
      for (var i = 0; i < 4 && result.retry; i++) {
        result = await attempt(acc, meta);
      }
      if (result.stop) {
        setState('Sign in again to sync');
        stopped = true;
        return;
      }
      if (result.retry) throw new Error('conflict');
      setState('Saved');
      retryMs = 5000;
    } catch (e) {
      // Nothing local is touched on a failure. Ask again later.
      console.warn('[sync]', e && e.message ? e.message : e);
      setState('Offline — will retry');
      schedule(retryMs);
      retryMs = Math.min(retryMs * 2, 300000);
    } finally {
      running = false;
      if (pending) {
        pending = false;
        schedule(200);
      }
    }
  }

  // storage.js already calls this after every local change.
  window.cmCloudPush = function () {
    if (applyingRemote) return;
    schedule(600);
  };
  window.cmSyncNow = function () {
    stopped = false;
    schedule(0);
  };
  window.cmSyncStop = function () {
    stopped = true;
    clearTimeout(timer);
    clearMeta();
    setState('');
  };

  window.addEventListener('online', function () {
    if (!stopped) schedule(500);
  });

  // Safety net: one quiet sync a minute while a phone is signed in.
  setInterval(function () {
    if (!stopped && !running && readAccount()) schedule(0);
  }, 60000);

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !stopped && readAccount()) schedule(800);
  });

  schedule(300);
})();

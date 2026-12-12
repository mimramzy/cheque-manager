'use strict';
/* Account state for the Android app. The token is kept by the native layer in
   private app storage, never in this page's localStorage. */
(function () {
  if (typeof hasBridge !== 'function' || !hasBridge('getAccount')) return;

  function readAccount() {
    try {
      var raw = bridge().getAccount();
      if (!raw) return null;
      var acc = JSON.parse(raw);
      if (!acc || !acc.token || !acc.email) return null;
      return acc;
    } catch (e) {
      return null;
    }
  }

  function writeAccount(acc) {
    try {
      return bridge().saveAccount(JSON.stringify(acc));
    } catch (e) {
      return false;
    }
  }

  function clearAccount() {
    try {
      bridge().clearAccount();
    } catch (e) { /* ignore */ }
  }

  function serverBase(value) {
    var s = String(value || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\/[^\/\s]+/i.test(s)) return '';
    return s;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(id, text, danger) {
    var btn = el('button', 'list-btn');
    btn.id = id;
    btn.type = 'button';
    var label = el('span', '', text);
    if (danger) label.style.color = 'var(--danger)';
    btn.appendChild(label);
    btn.appendChild(el('span', 'chev', '›'));
    return btn;
  }

  var account = readAccount();
  var group, stateText, syncText, connectBtn, signOutHint, sheetBuilt = false;

  function applyAccountBusinessName() {
    var acc = readAccount();
    if (!acc || !acc.name) return;
    if (state.settings && String(state.settings.businessName || '').trim()) return;
    state.settings = state.settings || clone(DEFAULT_SETTINGS);
    state.settings.businessName = acc.name;
    state.settingsAt = Math.max(Number(state.settingsAt) || 0, Number(acc.savedAt) || 0);
    if (typeof persist === 'function') persist();
    if (typeof updateEyebrow === 'function') updateEyebrow();
  }
  window.cmApplyAccountBusinessName = applyAccountBusinessName;
  window.cmAfterLoad = applyAccountBusinessName;

  function renderAccount() {
    if (!group) return;
    account = readAccount();
    var signedIn = !!account;
    stateText.textContent = signedIn
      ? 'Signed in as ' + account.email
      : 'Not connected. Cheques stay on this phone.';
    connectBtn.firstChild.textContent = signedIn ? 'Sign out' : 'Connect account';
    signOutHint.hidden = !signedIn;
    if (signedIn) signOutHint.textContent = 'Server: ' + serverBase(account.server || '');
    syncText.hidden = !signedIn;
  }

  function buildSection() {
    var body = document.querySelector('#settingsOverlay .sheet-body');
    if (!body) return;
    var hint = body.querySelector('.hint');
    group = el('div');
    var head = el('p', 'group-label', 'Account');
    stateText = el('p', 'hint', '');
    stateText.id = 'cmAccountState';
    connectBtn = button('cmAccountBtn', 'Connect account', false);
    signOutHint = el('p', 'hint', '');
    signOutHint.id = 'cmAccountServer';
    signOutHint.hidden = true;
    syncText = el('p', 'hint', '');
    syncText.id = 'cmSyncState';
    syncText.hidden = true;
    group.appendChild(head);
    group.appendChild(stateText);
    group.appendChild(syncText);
    group.appendChild(connectBtn);
    group.appendChild(signOutHint);
    body.insertBefore(group, hint);

    connectBtn.addEventListener('click', function () {
      if (readAccount()) signOut();
      else window.location.href = 'https://cheque.up.railway.app/login.html';
    });
    renderAccount();
  }

  function signOut() {
    var acc = readAccount();
    if (!acc) return;
    if (!window.confirm('Sign out of ' + acc.email + ' on this phone?')) return;
    try {
      fetch(serverBase(acc.server) + '/api/auth/token/revoke', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + acc.token }
      }).catch(function () {});
    } catch (e) { /* the token is removed below anyway */ }
    if (typeof window.cmSyncStop === 'function') window.cmSyncStop();
    clearAccount();
    renderAccount();
    if (typeof toast === 'function') toast('Signed out. Cheques stay on this phone.');
    setTimeout(function () {
      window.location.href = 'https://cheque.up.railway.app/login.html';
    }, 600);
  }

  // Refresh the state each time Settings opens.
  var openSettingsInner = window.openSettings;
  if (typeof openSettingsInner === 'function') {
    window.openSettings = function () {
      openSettingsInner();
      renderAccount();
    };
  } else {
    document.addEventListener('DOMContentLoaded', renderAccount);
  }

  buildSection();
  window.cmAccountRefresh = renderAccount;

  // On first load with no account, open the web login page.
  if (!readAccount()) {
    setTimeout(function () {
      if (!readAccount()) window.location.href = 'https://cheque.up.railway.app/login.html';
    }, 800);
  }
})();

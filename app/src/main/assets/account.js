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
  // When an account exists but no business name is set yet, use the account name.
  if (account && account.name && !(state.settings && String(state.settings.businessName || '').trim())) {
    state.settings = state.settings || {};
    state.settings.businessName = account.name;
    state.settingsAt = Math.max(Number(state.settingsAt) || 0, Number(account.savedAt) || 0);
    if (typeof persist === 'function') persist();
  }
  var group, stateText, syncText, connectBtn, signOutHint, sheetBuilt = false;
  var loginMode = 'login';
  var loginRequired = false;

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
      else openLogin('login');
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

  function buildLoginSheet() {
    if (sheetBuilt) return;
    sheetBuilt = true;
    var overlay = el('div', 'sheet-overlay');
    overlay.id = 'cmLoginOverlay';
    overlay.hidden = true;
    var sheet = el('div', 'sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');

    var head = el('div', 'sheet-head');
    var cancel = el('button', 'text-btn', 'Cancel');
    cancel.type = 'button';
    cancel.id = 'cmLoginCancel';
    head.appendChild(cancel);
    head.appendChild(el('p', 'sheet-title', 'Account'));
    head.appendChild(el('span'));

    var body = el('div', 'sheet-body');

    // Tabs for signup / login.
    var tabs = el('div', 'tabs');
    tabs.style.display = 'grid';
    tabs.style.gridTemplateColumns = '1fr 1fr';
    tabs.style.gap = '4px';
    tabs.style.background = 'var(--bg)';
    tabs.style.border = '1px solid var(--line)';
    tabs.style.borderRadius = '12px';
    tabs.style.padding = '4px';
    tabs.style.marginBottom = '16px';
    var tabSignup = el('button', 'tab', 'Sign up');
    tabSignup.type = 'button';
    tabSignup.id = 'cmTabSignup';
    var tabLogin = el('button', 'tab', 'Log in');
    tabLogin.type = 'button';
    tabLogin.id = 'cmTabLogin';
    tabLogin.classList.add('active');
    tabs.appendChild(tabSignup);
    tabs.appendChild(tabLogin);
    body.appendChild(tabs);

    function field(labelText, inputId, type, placeholder, autocomplete) {
      var label = el('label', 'field');
      label.appendChild(el('span', '', labelText));
      var input = document.createElement('input');
      input.id = inputId;
      input.type = type;
      input.placeholder = placeholder;
      if (autocomplete) input.setAttribute('autocomplete', autocomplete);
      label.appendChild(input);
      body.appendChild(label);
      return input;
    }
    var nameField = field('Your name', 'cmName', 'text', 'Business or your name', 'name');
    var serverInput = field('Server address', 'cmServer', 'url', 'https://cheques.example.com', 'url');
    var emailInput = field('Email', 'cmEmail', 'email', 'you@example.com', 'username');
    var passwordInput = field('Password', 'cmPassword', 'password', 'At least 8 characters', 'current-password');

    var error = el('p', 'form-error', '');
    error.id = 'cmLoginError';
    error.hidden = true;
    body.appendChild(error);

    var submit = el('button', 'primary-btn', 'Log in');
    submit.type = 'button';
    submit.id = 'cmLoginSubmit';
    body.appendChild(submit);

    body.appendChild(el('p', 'hint', 'Use the address of the Cheque Manager web app. Nothing is uploaded until you connect.'));

    sheet.appendChild(head);
    sheet.appendChild(body);
    overlay.appendChild(sheet);
    document.body.appendChild(overlay);

    function setMode(mode) {
      loginMode = mode;
      var isSignup = mode === 'signup';
      tabSignup.classList.toggle('active', isSignup);
      tabLogin.classList.toggle('active', !isSignup);
      nameField.parentElement.hidden = !isSignup;
      submit.textContent = isSignup ? 'Create account' : 'Log in';
      passwordInput.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
      error.hidden = true;
    }

    tabSignup.addEventListener('click', function () { setMode('signup'); });
    tabLogin.addEventListener('click', function () { setMode('login'); });

    cancel.addEventListener('click', closeLogin);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay && !loginRequired) closeLogin();
    });

    submit.addEventListener('click', function () {
      connect(serverInput, emailInput, passwordInput, nameField, error, submit);
    });
    passwordInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') connect(serverInput, emailInput, passwordInput, nameField, error, submit);
    });

    // Start in login mode.
    setMode('login');
  }

  function openLogin(mode) {
    // Open the web login page instead of asking for a server address.
    window.location.href = 'https://cheque.up.railway.app/login.html';
  }

  function closeLogin() {
    var overlay = document.getElementById('cmLoginOverlay');
    if (overlay) overlay.hidden = true;
  }

  function showError(error, message) {
    error.textContent = message;
    error.hidden = false;
  }

  function connect(serverInput, emailInput, passwordInput, nameInput, error, submit) {
    var server = serverBase(serverInput.value);
    var email = String(emailInput.value || '').trim().toLowerCase();
    var password = passwordInput.value || '';
    var name = nameInput ? String(nameInput.value || '').trim() : '';
    error.hidden = true;
    if (!server) {
      showError(error, 'Enter the web address, starting with https://');
      return;
    }
    if (!email) {
      showError(error, 'Enter your email.');
      return;
    }
    if (!password) {
      showError(error, 'Enter your password.');
      return;
    }
    if (loginMode === 'signup' && password.length < 8) {
      showError(error, 'Use a password of 8 characters or more.');
      return;
    }

    submit.disabled = true;
    submit.textContent = loginMode === 'signup' ? 'Creating account…' : 'Connecting…';

    function finishWithToken() {
      fetch(server + '/api/auth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, password: password })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok) throw new Error(body.error || 'Could not connect.');
          if (!body.token) throw new Error('Could not connect.');
          var acc = {
            token: body.token,
            email: (body.user && body.user.email) || email,
            name: (body.user && body.user.name) || name,
            server: server,
            savedAt: Date.now()
          };
          if (!writeAccount(acc)) throw new Error('Could not store the sign-in on this phone.');
          account = acc;
          passwordInput.value = '';
          closeLogin();
          renderAccount();
          if (typeof window.cmSyncNow === 'function') window.cmSyncNow();
          if (typeof toast === 'function') toast('Connected as ' + acc.email);
        });
      });
    }

    var promise;
    if (loginMode === 'signup') {
      promise = fetch(server + '/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, password: password, name: name })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok) throw new Error(body.error || 'Could not create account.');
          return body;
        });
      });
    } else {
      promise = Promise.resolve({});
    }

    promise.then(function () {
      return finishWithToken();
    }).catch(function (err) {
      showError(error, err && err.message ? err.message : 'No connection. Try again.');
    }).then(function () {
      submit.disabled = false;
      submit.textContent = loginMode === 'signup' ? 'Create account' : 'Log in';
    });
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
  window.cmOpenLogin = openLogin;

  // On first load with no account, open the web login page.
  if (!readAccount()) {
    setTimeout(function () {
      if (!readAccount()) window.location.href = 'https://cheque.up.railway.app/login.html';
    }, 800);
  }
})();

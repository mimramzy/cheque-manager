(function () {
  'use strict';

  var CURRENCIES = (typeof window !== 'undefined' && window.CURRENCIES) || [];
  var LS_ITEMS = 'cheque.items.v1';
  var LS_SETTINGS = 'cheque.settings.v1';
  var LS_BACKUPS = 'cheque.backups.v1';
  var LS_BACKUP_DAY = 'cheque.backupDay.v1';
  var STATUSES = ['pending', 'cleared', 'bounced', 'cancelled'];
  var EMPTY_FILTERS = { bank: '', from: '', to: '', min: '', max: '' };

  var I18N = {
    en: {
      appName: 'Cheque Manager', settings: 'Settings', done: 'Done', cancel: 'Cancel', save: 'Save',
      deleteCheque: 'Delete', duplicate: 'Copy', newCheque: 'New cheque', editCheque: 'Edit cheque',
      payee: 'Supplier *', payeePh: 'Who is this cheque for?', amount: 'Amount *', currency: 'Currency',
      chequeNumber: 'Cheque number', chequeNumberPh: 'e.g. 100234', bank: 'Bank', bankPh: 'Bank name',
      issueDate: 'Issue date', dueDate: 'Cash / due date', status: 'Status', notes: 'Notes',
      notesPh: 'Optional details',
      takePhoto: 'Cheque Image', retakePhoto: 'Cheque Image',
      bounceReason: 'Bounce reason', bounceReasonPh: 'e.g. insufficient funds',
      history: 'History', searchPh: 'Search payee, bank or number', filters: 'Filters', sort: 'Sort',
      all: 'All', pending: 'Pending', overdue: 'Overdue', cleared: 'Cleared', bounced: 'Bounced',
      dirAll: 'All cheques', dirOut: 'Issued', dirIn: 'Received',
      dirOutLong: 'Issued', dirInLong: 'Received',
      customer: 'Customer *', customerPh: 'Which customer gave this cheque?',
      tagIn: 'Received',
      receivableLine: 'Receivable {amount} · {n} customer cheques pending',
      receivableOne: 'Receivable {amount} · 1 customer cheque pending',
      cancelled: 'Cancelled', statDueLabel: 'Due 7 days', statOverdueLabel: 'Overdue',
      statClearedLabel: 'Cleared', cashNeeded: 'Cheques coming due', next30: 'Next 30 days',
      next60: 'Next 60 days', next90: 'Next 90 days',
      outstandingNone: 'Nothing outstanding', pendingOne: '1 pending cheque',
      pendingMany: '{n} pending cheques', overdueCount: '{n} overdue', otherCurrencies: '{n} in other currencies',
      chequesOne: '1 cheque', chequesMany: '{n} cheques', due: 'Due', today: 'today',
      tomorrow: 'tomorrow', inDays: 'in {n}d', daysLate: '{n}d late', noBank: 'No bank details',
      noChequesTitle: 'No cheques yet',
      noChequesBody: 'Tap “New cheque” to record the first one. Everything stays on this phone.',
      noMatchesTitle: 'No matches', noMatchesBody: 'Try another search or filter.',
      listMeta: '{shown} of {total} cheques', filterBank: 'Bank',
      anyBank: 'All banks', fromDate: 'From date', toDate: 'To date', minAmount: 'Min amount',
      maxAmount: 'Max amount', apply: 'Apply', reset: 'Reset',
      defaultCurrency: 'Default currency',
      totalsHint: 'Totals at the top only add up cheques in your default currency.',
      reminders: 'Reminders',
      remindersOn: 'Notify me before cheques are due', daysBefore: 'Days before',
      remindersHint: 'You get a notification before the due date and on the day itself.',
      appLock: 'App lock', appLockOn: 'Require a PIN to open', pin: 'PIN', confirmPin: 'Confirm PIN',
      savePin: 'Save PIN', biometricHint: 'Fingerprint unlock works when your phone supports it.',
      useBiometric: 'Use fingerprint', unlock: 'Unlock', lockTitle: 'Cheque Manager is locked',
      lockHint: 'Enter your PIN to continue.', pinPh: 'PIN', wrongPin: 'Wrong PIN, try again.',
      backup: 'Backup & restore', autoBackupOn: 'Automatic daily backup', backupNow: 'Back up now',
      restore: 'Restore', noBackups: 'No backups yet.',       exportJson: 'Export backup (JSON)', exportEncrypted: 'Export encrypted backup',
      backupPassword: 'Backup password',
      exportCsv: 'Export spreadsheet (CSV)', shareStatement: 'Share statement',
      sharePdf: 'Share PDF',
      reportTitle: 'Cheque report', reportEmpty: 'No cheques match this view.',
      toastPdfFail: 'Could not create the PDF',
      importFile: 'Import from file', data: 'Data', deleteAll: 'Delete all cheques',
      storageHint: 'Everything is stored on this phone only. Keep a backup.',
      version: 'Cheque Manager 1.9 · offline',
      errPayee: 'Please enter who the cheque is for.', errAmount: 'Enter an amount greater than zero.',
      errDates: 'The cash date is before the issue date.', totalsNow: 'Totals now in {code}',
      toastAdded: 'Cheque added', toastUpdated: 'Cheque updated', toastDeleted: 'Cheque deleted',
      toastImported: '{n} imported', toastImportNothing: 'Nothing new to import',
      toastInvalid: 'That file is not a valid backup', duplicateNumberWarn: 'Another cheque has the same number and bank. Save anyway?',
      nonNumericWarn: 'Cheque number is not numeric. Save anyway?',       toastBackupDone: 'Backup created', nothingToBackup: 'Add a cheque first',
      toastNoBridge: 'This works on the phone app only', toastRestored: 'Backup restored',
      toastPinSaved: 'PIN saved', toastPinOff: 'App lock turned off', pinMismatch: 'The PINs do not match.',
      pinShort: 'Use at least 4 digits.', confirmDeleteAll: 'Delete all cheques? Export a backup first.',
      confirmDelete: 'Delete this cheque permanently?', toastPhotoFail: 'Could not add that photo',
      shareSubject: 'Cheque statement', statementTitle: 'Cheque statement',
      toastNoShare: 'Sharing is not available here', toastCopied: 'Statement copied',
      sortDueAsc: 'Due date (earlier)', sortDueDesc: 'Due date (later)', sortNumberAsc: 'Cheque # (low to high)', sortNumberDesc: 'Cheque # (high to low)',
      sortAmountAsc: 'Amount (low to high)', sortAmountDesc: 'Amount (high to low)', clearSearch: 'Clear search',
      calendar: 'Calendar', prev: '‹', next: '›', noRatesNeeded: 'No other currencies in use.',
      consolidatedTotal: 'All currencies combined ≈ {amount}', recentlyDeleted: 'Recently deleted',
      exchangeRates: 'Exchange rates (to your default currency)', ratesHint: 'Enter how many units of your default currency equal 1 unit of each currency. Used for the combined total.',
      noChequesDay: 'No cheques due this day.'
    }
  };

  var DEFAULT_SETTINGS = {
    currency: 'USD', sort: 'due-asc', reminders: true, reminderDays: 3,
    autoBackup: true, lock: false, lockHash: '', lockSalt: '', filters: { bank: '', from: '', to: '', min: '', max: '' },
    rates: {}
  };

  // Declared before state, whose calDate is initialised from todayISO().
  var todayCache = { at: 0, iso: '', start: 0 };

  var state = {
    cheques: [],
    trash: [],
    settings: clone(DEFAULT_SETTINGS),
    filter: 'all',
    direction: 'all',
    query: '',
    calDate: todayISO().slice(0, 7),
    editingId: null,
    pendingPhoto: '',
    originalPhoto: '',
    photoRemoved: false
  };

  var $ = function (id) { return document.getElementById(id); };
  var bridge = function () { return (typeof window !== 'undefined' && window.AndroidBridge) ? window.AndroidBridge : null; };
  function hasBridge(method) {
    var b = bridge();
    return !!b && typeof b[method] === 'function';
  }

  /* ---------- helpers ---------- */
  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function materialisePhoto(photo) {
    if (!photo || String(photo).indexOf('data:') !== 0) return photo || '';
    if (hasBridge('savePhotoData')) {
      try {
        var name = bridge().savePhotoData(String(photo));
        if (name) return String(name);
      } catch (e) { /* keep data URI */ }
    }
    return photo;
  }

  function t(key, params) {
    var pack = I18N.en;
    var text = pack[key] != null ? pack[key] : key;
    if (params) {
      text = String(text).replace(/\{(\w+)\}/g, function (m, name) {
        return params[name] != null ? params[name] : m;
      });
    }
    return text;
  }

  function locale() { return undefined; }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function isoOf(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  // The list asks for "today" once per row on every render, so the value is
  // cached for a minute instead of allocating a Date each time.
  function todayISO() {
    var now = Date.now();
    if (!todayCache.iso || now - todayCache.at > 60000) {
      var d = new Date(now);
      d.setHours(0, 0, 0, 0);
      todayCache = { at: now, iso: isoOf(d), start: d.getTime() };
    }
    return todayCache.iso;
  }
  function isoFromTs(ts) { return isoOf(new Date(Number(ts) || Date.now())); }

  function addDaysISO(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return isoOf(d);
  }

  // Building an Intl formatter is expensive on Android WebView, so one is kept
  // per currency and fraction length instead of one per rendered value.
  var moneyFormats = {};
  var dateFormat = null;

  function moneyFormat(code, whole) {
    var key = code + (whole ? '|0' : '|2');
    if (Object.prototype.hasOwnProperty.call(moneyFormats, key)) return moneyFormats[key];
    var fmt = null;
    try {
      fmt = new Intl.NumberFormat(undefined, {
        style: 'currency', currency: code,
        minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2
      });
    } catch (e) {
      fmt = null;
    }
    moneyFormats[key] = fmt;
    return fmt;
  }

  function fmtMoney(value, currency) {
    var amount = Number(value) || 0;
    var code = currency || state.settings.currency;
    var fmt = moneyFormat(code, amount % 1 === 0);
    if (fmt) return fmt.format(amount);
    return code + ' ' + amount.toFixed(2);
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    var parts = String(iso).split('-');
    if (parts.length !== 3) return iso;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return iso;
    if (!dateFormat) {
      dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return dateFormat.format(d);
  }

  function numberToWords(n) {
    n = Math.round((Number(n) || 0) * 100) / 100;
    if (n === 0) return 'zero';
    var ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    var tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    function chunk(num) {
      var out = '';
      if (num >= 100) { out += ones[Math.floor(num / 100)] + ' hundred'; num = num % 100; if (num) out += ' '; }
      if (num >= 20) { out += tens[Math.floor(num / 10)]; num = num % 10; if (num) out += '-' + ones[num]; }
      else if (num > 0) out += ones[num];
      return out;
    }
    var intPart = Math.floor(Math.abs(n));
    var frac = Math.round((Math.abs(n) - intPart) * 100);
    var scales = ['', 'thousand', 'million', 'billion'];
    var groups = [];
    var temp = intPart;
    for (var i = 0; i < 4; i++) { groups.push(temp % 1000); temp = Math.floor(temp / 1000); }
    var words = [];
    for (var i = 3; i >= 0; i--) {
      if (groups[i]) {
        var c = chunk(groups[i]);
        if (scales[i]) c += ' ' + scales[i];
        words.push(c);
      }
    }
    var result = words.join(' ');
    if (frac) result += ' point ' + chunk(frac);
    if (n < 0) result = 'minus ' + result;
    return result;
  }

  function updateAmountWords() {
    var el = $('amountWords');
    if (!el) return;
    var value = parseAmount($('fAmount').value);
    if (isNaN(value) || value <= 0) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = numberToWords(value);
  }

  function daysUntil(iso) {
    if (!iso) return null;
    var target = Date.parse(iso + 'T00:00:00');
    if (isNaN(target)) return null;
    var today = todayCache.start;
    if (!today) { todayISO(); today = todayCache.start; }
    return Math.round((target - today) / 86400000);
  }

  function isOverdue(c) { return c.status === 'pending' && !!c.dueDate && c.dueDate < todayISO(); }
  function effectiveStatus(c) { return isOverdue(c) ? 'overdue' : c.status; }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function statusLabel(status) {
    return status === 'overdue' ? t('overdue') : t(status);
  }

  function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function parseAmount(raw) {
    var cleaned = String(raw || '').replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.');
    var value = parseFloat(cleaned);
    return isNaN(value) ? NaN : value;
  }

  var toastTimer = null;
  function toast(message) {
    var el = $('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  /* ---------- settings / data ---------- */
  function mergeSettings(raw) {
    var out = clone(DEFAULT_SETTINGS);
    if (!raw || typeof raw !== 'object') return out;
    ['currency', 'sort', 'lockHash', 'lockSalt'].forEach(function (k) {
      if (typeof raw[k] === 'string') out[k] = raw[k];
    });
    ['reminders', 'autoBackup', 'lock'].forEach(function (k) {
      if (typeof raw[k] === 'boolean') out[k] = raw[k];
    });
    if (isFinite(Number(raw.reminderDays))) {
      out.reminderDays = Math.max(0, Math.min(30, Math.round(Number(raw.reminderDays))));
    }
    if (raw.filters && typeof raw.filters === 'object') {
      ['bank', 'from', 'to', 'min', 'max'].forEach(function (k) {
        if (typeof raw.filters[k] === 'string') out.filters[k] = raw.filters[k];
      });
    }
    if (['due-asc', 'due-desc', 'number-asc', 'number-desc', 'amount-asc', 'amount-desc'].indexOf(out.sort) === -1) {
      out.sort = 'due-asc';
    }
    // Rates were saved but never read back, which left the combined total
    // ignoring them after every restart.
    if (raw.rates && typeof raw.rates === 'object') {
      Object.keys(raw.rates).forEach(function (code) {
        var rate = Number(raw.rates[code]);
        if (isFinite(rate) && rate > 0) out.rates[code] = rate;
      });
    }
    return out;
  }

  function normaliseCheque(raw, fallbackCurrency) {
    if (!raw || typeof raw !== 'object') return null;
    var payee = String(raw.payee || '').trim();
    var amount = Number(raw.amount);
    if (!payee || !isFinite(amount) || amount <= 0) return null;
    var status = STATUSES.indexOf(raw.status) !== -1 ? raw.status : 'pending';
    var createdAt = Number(raw.createdAt) || Date.now();
    var history = [];
    if (Array.isArray(raw.history)) {
      raw.history.forEach(function (h) {
        if (h && STATUSES.indexOf(h.status) !== -1 && isFinite(Number(h.at))) {
          history.push({ status: h.status, at: Number(h.at), note: h.note ? String(h.note) : '' });
        }
      });
    }
    if (!history.length) history.push({ status: status, at: createdAt });
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
      payee: payee,
      amount: Math.round(amount * 100) / 100,
      currency: typeof raw.currency === 'string' && raw.currency ? raw.currency : fallbackCurrency,
      number: raw.number ? String(raw.number) : '',
      bank: raw.bank ? String(raw.bank) : '',
      issueDate: typeof raw.issueDate === 'string' ? raw.issueDate : '',
      dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : '',
      status: status,
      direction: raw.direction === 'in' ? 'in' : 'out',
      notes: raw.notes ? String(raw.notes) : '',
      bounceReason: raw.bounceReason ? String(raw.bounceReason) : '',
      clearedDate: typeof raw.clearedDate === 'string' ? raw.clearedDate : '',
      photo: materialisePhoto(typeof raw.photo === 'string' ? raw.photo : ''),
      history: history,
      createdAt: createdAt,
      updatedAt: Number(raw.updatedAt) || createdAt
    };
  }

  function applyData(payload, keepSettings) {
    if (!keepSettings && payload && payload.settings) state.settings = mergeSettings(payload.settings);
    var items = payload && Array.isArray(payload.items) ? payload.items : [];
    state.cheques = items.map(function (raw) {
      return normaliseCheque(raw, state.settings.currency);
    }).filter(function (c) { return !!c; });
    var trashItems = payload && Array.isArray(payload.trash) ? payload.trash : [];
    state.trash = trashItems.map(function (raw) {
      return normaliseCheque(raw, state.settings.currency);
    }).filter(function (c) { return !!c; });
  }

  function load() {
    var payload = null;
    if (hasBridge('getData')) {
      try {
        var raw = bridge().getData();
        if (raw) payload = JSON.parse(raw);
      } catch (e) { payload = null; }
    }
    if (!payload) {
      try {
        var items = localStorage.getItem(LS_ITEMS);
        var settings = localStorage.getItem(LS_SETTINGS);
        payload = {
          items: items ? JSON.parse(items) : [],
          settings: settings ? JSON.parse(settings) : null
        };
      } catch (e) { payload = { items: [] }; }
    }
    var oldSort = payload && payload.settings ? payload.settings.sort : null;
    applyData(payload);
    if (oldSort && oldSort !== state.settings.sort) persist();
  }

  function persist() {
    var payload = JSON.stringify({ items: state.cheques, trash: state.trash, settings: state.settings });
    if (hasBridge('setData')) {
      try {
        if (bridge().setData(payload)) return;
      } catch (e) { /* fall through */ }
    }
    try {
      localStorage.setItem(LS_ITEMS, JSON.stringify(state.cheques));
      localStorage.setItem(LS_SETTINGS, JSON.stringify(state.settings));
      browserDailyBackup();
    } catch (e) {
      toast('Storage is full — export a backup and remove old cheques');
    }
  }

  /* ---------- backups ---------- */
  function backupList() {
    if (hasBridge('listBackups')) {
      try {
        var raw = bridge().listBackups();
        var parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) { return []; }
    }
    try {
      var list = JSON.parse(localStorage.getItem(LS_BACKUPS) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function backupStamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' +
      pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
  }

  function makeBackup(manual) {
    if (hasBridge('backupNow')) {
      try {
        var name = bridge().backupNow();
        return name ? String(name) : '';
      } catch (e) { return ''; }
    }
    try {
      var list = backupList().filter(function (b) { return b && b.data; });
      list.unshift({
        name: 'backup-' + backupStamp() + '.json',
        at: Date.now(),
        data: JSON.stringify({ items: state.cheques, settings: state.settings })
      });
      localStorage.setItem(LS_BACKUPS, JSON.stringify(list.slice(0, 5)));
      return list[0].name;
    } catch (e) {
      if (manual) toast(t('toastNoBridge'));
      return '';
    }
  }

  function browserDailyBackup() {
    if (!state.settings.autoBackup) return;
    try {
      var day = todayISO();
      if (localStorage.getItem(LS_BACKUP_DAY) === day) return;
      localStorage.setItem(LS_BACKUP_DAY, day);
      makeBackup(false);
    } catch (e) { /* ignore */ }
  }

  function backupPayload(name) {
    if (hasBridge('restoreBackup')) {
      try { return bridge().restoreBackup(name); } catch (e) { return ''; }
    }
    var list = backupList();
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === name) return list[i].data || '';
    }
    return '';
  }

  function restoreBackup(name) {
    var raw = backupPayload(name);
    if (!raw) { toast(t('toastNoBridge')); return; }
    var payload;
    try { payload = JSON.parse(raw); } catch (e) { toast(t('toastInvalid')); return; }
    var lock = {
      lock: state.settings.lock,
      lockHash: state.settings.lockHash,
      lockSalt: state.settings.lockSalt
    };
    applyData(payload, false);
    state.settings.lock = lock.lock;
    state.settings.lockHash = lock.lockHash;
    state.settings.lockSalt = lock.lockSalt;
    persist();
    applyLanguage();
    renderSettings();
    toast(t('toastRestored'));
  }

  function renderBackups() {
    var box = $('backupList');
    if (!box) return;
    var list = backupList();
    if (!list.length) {
      box.innerHTML = '<p class="hint">' + esc(t('noBackups')) + '</p>';
      return;
    }
    box.innerHTML = list.map(function (b) {
      var when = b.at || b.time || 0;
      var label = when ? new Date(Number(when)).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : b.name;
      return '<div class="backup-item"><span>' + esc(label) + '</span>' +
        '<button type="button" data-backup="' + esc(b.name) + '">' + esc(t('restore')) + '</button></div>';
    }).join('');
  }

  function renderTrash() {
    var box = $('trashList');
    var btn = $('trashBtn');
    if (!box) return;
    var count = state.trash.length;
    if (btn) {
      var span = btn.querySelector('.chev');
      if (span) span.textContent = count ? String(count) : '›';
    }
    if (!count) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = state.trash.map(function (c) {
      return '<div class="backup-item"><span>' + esc(c.payee || '') + ' · ' + esc(fmtMoney(c.amount, c.currency)) + '</span>' +
        '<span><button type="button" data-restore-trash="' + esc(c.id) + '">' + esc(t('restore')) + '</button> ' +
        '<button type="button" data-purge-trash="' + esc(c.id) + '">✕</button></span></div>';
    }).join('');
  }

  function renderRates() {
    var box = $('ratesList');
    if (!box) return;
    var base = state.settings.currency;
    var codes = {};
    state.cheques.forEach(function (c) {
      var code = c.currency || base;
      if (code && code !== base) codes[code] = true;
    });
    var list = Object.keys(codes).sort();
    if (!list.length) {
      box.innerHTML = '<p class="hint">' + esc(t('noRatesNeeded')) + '</p>';
      return;
    }
    box.innerHTML = list.map(function (code) {
      var rate = state.settings.rates && state.settings.rates[code];
      return '<div class="field-row"><label class="field grow"><span>' + esc(code) + ' → ' + esc(base) + '</span>' +
        '<input type="text" inputmode="decimal" data-rate="' + esc(code) + '" value="' + esc(rate != null ? rate : '') + '" placeholder="1" /></label></div>';
    }).join('');
  }

  /* ---------- lock ---------- */
  function hashedPin(pin) {
    var text = state.settings.lockSalt + ':' + pin;
    if (hasBridge('hash')) {
      try { return String(bridge().hash(text)); } catch (e) { /* fall through */ }
    }
    var h = 5381;
    for (var i = 0; i < text.length; i++) h = (((h << 5) + h) ^ text.charCodeAt(i)) >>> 0;
    return 'browser-' + h.toString(16) + '-' + text.length;
  }

  function lockEnabled() { return !!(state.settings.lock && state.settings.lockHash); }

  function showLock() {
    if (!lockEnabled()) return;
    $('lockScreen').hidden = false;
    $('lockPin').value = '';
    $('lockError').hidden = true;
    var bio = hasBridge('authenticate') && (!hasBridge('biometricAvailable') || String(bridge().biometricAvailable()) === 'true');
    $('bioBtn').hidden = !bio;
    setTimeout(function () { $('lockPin').focus(); }, 120);
  }

  function hideLock() { $('lockScreen').hidden = true; }

  function tryUnlock() {
    var pin = $('lockPin').value;
    if (!pin) return;
    if (hashedPin(pin) === state.settings.lockHash) {
      hideLock();
      $('lockPin').value = '';
    } else {
      $('lockError').textContent = t('wrongPin');
      $('lockError').hidden = false;
      $('lockPin').select();
    }
  }

  window.onAuthResult = function (ok) {
    if (ok) hideLock();
  };

  /* ---------- language ---------- */
  function applyLanguage() {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.title = t('appName');

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (key) nodes[i].textContent = t(key);
    }
    var phs = document.querySelectorAll('[data-i18n-ph]');
    for (i = 0; i < phs.length; i++) {
      var ph = phs[i].getAttribute('data-i18n-ph');
      if (ph) phs[i].setAttribute('placeholder', t(ph));
    }
    var arias = document.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < arias.length; i++) {
      var aria = arias[i].getAttribute('data-i18n-aria');
      if (aria) arias[i].setAttribute('aria-label', t(aria));
    }
    render();
    if ($('dirSeg')) syncDirectionUI();
    if ($('formTitle')) {
      $('formTitle').textContent = state.editingId ? t('editCheque') : t('newCheque');
    }
  }

  /* ---------- summary / forecast ---------- */
  function renderForecast() {
    var cur = state.settings.currency;
    var b = { 30: 0, 60: 0, 90: 0 };
    var groups = {};
    var otherCount = 0;

    state.cheques.forEach(function (c) {
      if (c.status !== 'pending' || c.direction === 'in') return;
      var code = c.currency || cur;
      var amount = Number(c.amount) || 0;
      if (!groups[code]) groups[code] = 0;
      groups[code] += amount;
      if (code !== cur) { otherCount += 1; return; }
      var days = daysUntil(c.dueDate);
      if (days === null) return;
      if (days <= 30) b[30] += amount;
      if (days <= 60) b[60] += amount;
      if (days <= 90) b[90] += amount;
    });

    $('fc30').textContent = fmtMoney(b[30], cur);
    $('fc60').textContent = fmtMoney(b[60], cur);
    $('fc90').textContent = fmtMoney(b[90], cur);

    var codes = Object.keys(groups).sort();
    var box = $('currencyBreakdown');
    if (codes.length <= 1) {
      box.innerHTML = '';
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML = codes.map(function (code) {
      return '<button type="button" class="breakdown-chip' + (code === cur ? ' active' : '') +
        '" data-currency="' + esc(code) + '">' + esc(code) + ' · ' +
        esc(fmtMoney(groups[code], code)) + '</button>';
    }).join('');
  }

  function renderSummary() {
    var cur = state.settings.currency;
    var rates = state.settings.rates || {};
    var outstanding = 0;
    var pendingCount = 0;
    var dueSoon = 0;
    var overdue = 0;
    var cleared = 0;
    var receivable = 0;
    var receivableCount = 0;
    var others = 0;
    var consolidated = 0;
    var hasOther = false;

    // One pass over the cheques fills the headline, the sub-line and the
    // combined total instead of three separate loops per render.
    state.cheques.forEach(function (c) {
      var code = c.currency || cur;
      var amount = Number(c.amount) || 0;
      if (code !== cur) others += 1;
      if (c.direction === 'in') {
        if (code === cur && c.status === 'pending') {
          receivable += amount;
          receivableCount += 1;
        }
        return;
      }
      if (c.status === 'pending') {
        var rate = code === cur ? 1 : rates[code];
        if (code !== cur) hasOther = true;
        if (rate) consolidated += amount * Number(rate);
        if (code !== cur) return;
        outstanding += amount;
        pendingCount += 1;
        if (isOverdue(c)) overdue += 1;
        else {
          var d = daysUntil(c.dueDate);
          if (d !== null && d >= 0 && d <= 7) dueSoon += 1;
        }
      } else if (code === cur && c.status === 'cleared') {
        cleared += 1;
      }
    });

    $('outstanding').textContent = fmtMoney(outstanding, cur);

    var receivableEl = $('receivableLine');
    if (receivableCount > 0) {
      receivableEl.hidden = false;
      receivableEl.textContent = receivableCount === 1
        ? t('receivableOne', { amount: fmtMoney(receivable, cur) })
        : t('receivableLine', { amount: fmtMoney(receivable, cur), n: receivableCount });
    } else {
      receivableEl.hidden = true;
    }

    var sub = [];
    sub.push(pendingCount === 0 ? t('outstandingNone') : (pendingCount === 1 ? t('pendingOne') : t('pendingMany', { n: pendingCount })));
    if (overdue > 0) sub.push(t('overdueCount', { n: overdue }));
    if (others > 0) sub.push(t('otherCurrencies', { n: others }));
    $('outstandingSub').textContent = sub.join(' · ');

    $('statDueSoon').textContent = dueSoon === 1 ? t('chequesOne') : t('chequesMany', { n: dueSoon });
    $('statOverdue').textContent = overdue === 1 ? t('chequesOne') : t('chequesMany', { n: overdue });
    $('statCleared').textContent = cleared === 1 ? t('chequesOne') : t('chequesMany', { n: cleared });

    var consLine = $('consolidatedLine');
    if (consLine) {
      if (hasOther) {
        consLine.hidden = false;
        consLine.textContent = t('consolidatedTotal', { amount: fmtMoney(consolidated, cur) });
      } else {
        consLine.hidden = true;
      }
    }
  }

  /* ---------- filters / list ---------- */
  // Filter state is resolved once per pass instead of once per cheque, so
  // typing in search stays cheap even with a long list.
  function buildMatcher() {
    var direction = state.direction;
    var filter = state.filter;
    var f = state.settings.filters || EMPTY_FILTERS;
    var bank = f.bank ? String(f.bank).toLowerCase() : '';
    var from = f.from || '';
    var to = f.to || '';
    var min = f.min ? parseFloat(f.min) : NaN;
    var max = f.max ? parseFloat(f.max) : NaN;
    var query = state.query.trim().toLowerCase();
    return function (c) {
      if (direction !== 'all' && (c.direction || 'out') !== direction) return false;
      if (filter !== 'all') {
        if (filter === 'overdue') {
          if (!isOverdue(c)) return false;
        } else if (c.status !== filter) {
          return false;
        }
      }
      var date = c.dueDate || c.issueDate || '';
      if (bank && String(c.bank || '').toLowerCase() !== bank) return false;
      if (from && (!date || date < from)) return false;
      if (to && (!date || date > to)) return false;
      var amount = Number(c.amount) || 0;
      if (!isNaN(min) && amount < min) return false;
      if (!isNaN(max) && amount > max) return false;
      if (!query) return true;
      return [c.payee, c.bank, c.number, c.notes, String(c.amount), c.currency]
        .join(' ').toLowerCase().indexOf(query) !== -1;
    };
  }

  function statusNote(c) {
    if (!c.history || !c.history.length) return '';
    for (var i = c.history.length - 1; i >= 0; i--) {
      var h = c.history[i];
      if (h.status === 'cleared' || h.status === 'bounced' || h.status === 'cancelled') {
        var note = t(h.status) + ' ' + fmtDate(isoFromTs(h.at));
        if (h.note) note += ' · ' + h.note;
        return note;
      }
    }
    return '';
  }

  function sortedRows() {
    var sortKey = state.settings.sort || 'due-asc';
    if (['due-asc', 'due-desc', 'number-asc', 'number-desc', 'amount-asc', 'amount-desc'].indexOf(sortKey) === -1) {
      sortKey = 'due-asc';
    }
    var dir = sortKey.indexOf('-desc') !== -1 ? -1 : 1;
    var field = sortKey.replace(/-(asc|desc)$/, '');
    var match = buildMatcher();
    return state.cheques.filter(match).slice().sort(function (a, b) {
      var va, vb;
      if (field === 'due') {
        va = a.dueDate || a.issueDate || '';
        vb = b.dueDate || b.issueDate || '';
      } else if (field === 'number') {
        va = a.number || '';
        vb = b.number || '';
      } else if (field === 'amount') {
        va = Number(a.amount) || 0;
        vb = Number(b.amount) || 0;
      } else {
        va = a.createdAt || 0;
        vb = b.createdAt || 0;
      }
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  function photoSrc(photo) {
    if (!photo) return '';
    return photo.indexOf('data:') === 0 ? photo : 'https://cheque.local/photo/' + encodeURIComponent(photo);
  }

  // Search fires on every keystroke; one frame-coalesced list render keeps
  // typing smooth instead of rebuilding the list several times per frame.
  var listFrame = 0;
  function scheduleListRender() {
    if (listFrame) return;
    listFrame = requestAnimationFrame(function () {
      listFrame = 0;
      renderList();
    });
  }

  function renderList() {
    var list = $('list');
    var rows = sortedRows();

    $('listMeta').textContent = state.cheques.length === 0
      ? ''
      : t('listMeta', { shown: rows.length, total: state.cheques.length });

    if (rows.length === 0) {
      list.innerHTML =
        '<div class="empty">' +
        '<div class="empty-icon">' +
        '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">' +
        '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 14h5"/></svg>' +
        '</div>' +
        (state.cheques.length === 0
          ? '<h3>' + esc(t('noChequesTitle')) + '</h3><p>' + esc(t('noChequesBody')) + '</p>'
          : '<h3>' + esc(t('noMatchesTitle')) + '</h3><p>' + esc(t('noMatchesBody')) + '</p>') +
        '</div>';
      return;
    }

    list.innerHTML = rows.map(function (c) {
      var status = effectiveStatus(c);
      var remaining = daysUntil(c.dueDate);
      var dueLabel = fmtDate(c.dueDate || c.issueDate);
      var dueNote = '';
      if (c.status === 'pending' && remaining !== null) {
        if (remaining < 0) dueNote = ' · ' + t('daysLate', { n: Math.abs(remaining) });
        else if (remaining === 0) dueNote = ' · ' + t('today');
        else if (remaining === 1) dueNote = ' · ' + t('tomorrow');
        else dueNote = ' · ' + t('inDays', { n: remaining });
      }
      var bankLine = [c.bank, c.number ? '#' + c.number : '']
        .filter(function (part) { return part && String(part).trim() !== ''; })
        .join(' · ') || t('noBank');
      var note = statusNote(c);

      return '<article class="card s-' + status + '" data-id="' + esc(c.id) + '">' +
        '<div class="card-top">' +
          '<span class="payee">' + esc(c.payee || 'Untitled') + '</span>' +
          '<span class="amount">' + esc(fmtMoney(c.amount, c.currency)) + '</span>' +
        '</div>' +
        '<div class="card-mid">' +
          '<span class="bankline">' +
            (c.direction === 'in' ? '<span class="dir-tag">' + esc(t('tagIn')) + '</span>' : '') +
            esc(bankLine) + '</span>' +
          (c.photo ? '<img class="card-photo" src="' + esc(photoSrc(c.photo)) + '" alt="">' : '') +
        '</div>' +
        '<div class="card-foot">' +
          '<span class="due' + (status === 'overdue' ? ' overdue-text' : '') + '">' +
            esc(t('due')) + ' <strong>' + esc(dueLabel) + '</strong>' + esc(dueNote) + '</span>' +
          '<span class="pill ' + status + '">' + esc(statusLabel(status)) + '</span>' +
        '</div>' +
        (note ? '<p class="card-note">' + esc(note) + '</p>' : '') +
      '</article>';
    }).join('');
  }

  function renderCalendar() {
    var grid = $('calGrid');
    if (!grid) return;
    var month = state.calDate || todayISO().slice(0, 7);
    var parts = month.split('-');
    var year = Number(parts[0]);
    var mon = Number(parts[1]) - 1;
    var first = new Date(year, mon, 1);
    var lastDay = new Date(year, mon + 1, 0).getDate();
    var startWeekday = first.getDay();
    var title = first.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
    if ($('calTitle')) $('calTitle').textContent = title;

    var byDay = {};
    state.cheques.forEach(function (c) {
      if (!c.dueDate || c.dueDate.slice(0, 7) !== month) return;
      var day = Number(c.dueDate.slice(8, 10));
      if (!byDay[day]) byDay[day] = [];
      byDay[day].push(c);
    });

    var html = '<div class="cal-weekdays">' +
      ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (d) { return '<span>' + d + '</span>'; }).join('') +
      '</div><div class="cal-days">';
    for (var i = 0; i < startWeekday; i++) html += '<div class="cal-cell empty"></div>';
    for (var d = 1; d <= lastDay; d++) {
      var items = byDay[d] || [];
      var total = 0;
      items.forEach(function (c) { if (c.status === 'pending') total += Number(c.amount) || 0; });
      html += '<button type="button" class="cal-cell' + (items.length ? ' has' : '') + '" data-cal-day="' + d + '">' +
        '<span class="cal-num">' + d + '</span>' +
        (items.length ? '<span class="cal-dot"></span><span class="cal-amt">' + esc(fmtMoney(total, state.settings.currency)) + '</span>' : '') +
        '</button>';
    }
    html += '</div>';
    grid.innerHTML = html;
  }

  function showCalendarDay(day) {
    var detail = $('calDetail');
    if (!detail) return;
    var month = state.calDate;
    var iso = month + '-' + pad2(day);
    var items = state.cheques.filter(function (c) { return c.dueDate === iso; });
    if (!items.length) { detail.innerHTML = '<p class="hint">' + esc(t('noChequesDay')) + '</p>'; return; }
    detail.innerHTML = items.map(function (c) {
      return '<div class="card s-' + effectiveStatus(c) + '" data-id="' + esc(c.id) + '">' +
        '<div class="card-top"><span class="payee">' + esc(c.payee) + '</span><span class="amount">' + esc(fmtMoney(c.amount, c.currency)) + '</span></div>' +
        '<div class="card-foot"><span class="due">' + esc(statusLabel(effectiveStatus(c))) + '</span></div></div>';
    }).join('');
  }

  function renderActiveFilters() {
    var box = $('activeFilters');
    var f = state.settings.filters || EMPTY_FILTERS;
    var chips = [];
    if (f.bank) chips.push({ key: 'bank', text: t('bank') + ': ' + f.bank });
    if (f.from) chips.push({ key: 'from', text: t('fromDate') + ': ' + fmtDate(f.from) });
    if (f.to) chips.push({ key: 'to', text: t('toDate') + ': ' + fmtDate(f.to) });
    if (f.min) chips.push({ key: 'min', text: '≥ ' + f.min });
    if (f.max) chips.push({ key: 'max', text: '≤ ' + f.max });
    var badge = $('filterBadge');
    badge.hidden = chips.length === 0;
    badge.textContent = chips.length ? String(chips.length) : '';
    if (!chips.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = chips.map(function (chip) {
      return '<button type="button" class="filter-chip" data-clear-filter="' + chip.key + '">' +
        esc(chip.text) + ' ✕</button>';
    }).join('');
  }

  // Payee and bank suggestions only change when a cheque does, so the lists are
  // left alone while the user types in search.
  var datalistKey = '';
  function refreshDatalists() {
    var payees = {};
    var banks = {};
    state.cheques.forEach(function (c) {
      if (c.payee) payees[c.payee.trim()] = true;
      if (c.bank) banks[c.bank.trim()] = true;
    });
    var payeeList = Object.keys(payees).sort();
    var bankList = Object.keys(banks).sort();
    var key = payeeList.join('\n') + '\u0001' + bankList.join('\n');
    if (key === datalistKey) return;
    datalistKey = key;
    $('payeeList').innerHTML = payeeList.map(function (v) {
      return '<option value="' + esc(v) + '"></option>';
    }).join('');
    $('bankList').innerHTML = bankList.map(function (v) {
      return '<option value="' + esc(v) + '"></option>';
    }).join('');
    fillBankFilter();
  }

  function fillBankFilter() {
    var banks = {};
    state.cheques.forEach(function (c) { if (c.bank) banks[c.bank.trim()] = true; });
    var current = ($('fltBank') && $('fltBank').value) || (state.settings.filters || EMPTY_FILTERS).bank || '';
    var options = ['<option value="">' + esc(t('anyBank')) + '</option>'];
    Object.keys(banks).sort().forEach(function (b) {
      options.push('<option value="' + esc(b) + '">' + esc(b) + '</option>');
    });
    $('fltBank').innerHTML = options.join('');
    $('fltBank').value = banks[current] ? current : '';
  }

  function render() {
    if (listFrame) { cancelAnimationFrame(listFrame); listFrame = 0; }
    var ss = $('sortSelect');
    if (ss) ss.value = state.settings.sort || 'due-asc';
    var chips = $('chips').querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('active', chips[i].getAttribute('data-filter') === state.filter);
    }
    renderForecast();
    renderSummary();
    renderList();
    refreshDatalists();
    renderActiveFilters();
  }

  /* ---------- form ---------- */
  function fillCurrencySelects() {
    var options = CURRENCIES.map(function (c) {
      return '<option value="' + c.code + '">' + c.code + ' — ' + c.name + '</option>';
    }).join('');
    $('fCurrency').innerHTML = options;
    $('sCurrency').innerHTML = options;
    $('fCurrency').value = state.settings.currency;
    $('sCurrency').value = state.settings.currency;
  }

  function setPhotoPreview() {
    var photo = state.photoRemoved ? '' : state.pendingPhoto;
    var preview = $('photoPreview');
    if (photo) {
      $('photoImg').src = photoSrc(photo);
      preview.hidden = false;
      $('photoCamera').querySelector('span').textContent = t('retakePhoto');
    } else {
      $('photoImg').removeAttribute('src');
      preview.hidden = true;
      $('photoCamera').querySelector('span').textContent = t('takePhoto');
    }
  }

  function renderHistory(cheque) {
    var block = $('historyBlock');
    if (!cheque || !cheque.history || !cheque.history.length) {
      block.hidden = true;
      $('historyList').innerHTML = '';
      return;
    }
    block.hidden = false;
    $('historyList').innerHTML = cheque.history.slice().reverse().map(function (h) {
      var text = t(h.status) + ' · ' + new Date(h.at).toLocaleString(locale(), {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      if (h.note) text += ' · ' + h.note;
      return '<li>' + esc(text) + '</li>';
    }).join('');
  }

  function toggleBounceField() {
    $('bounceField').hidden = $('fStatus').value !== 'bounced';
  }

  function formDirection() {
    var active = $('dirSeg').querySelector('.seg-btn.active');
    return active && active.getAttribute('data-dir') === 'in' ? 'in' : 'out';
  }

  function syncDirectionUI() {
    var dir = formDirection();
    $('payeeLabel').textContent = dir === 'in' ? t('customer') : t('payee');
    $('fPayee').setAttribute('placeholder', dir === 'in' ? t('customerPh') : t('payeePh'));
  }

  function setFormDirection(dir) {
    var wanted = dir === 'in' ? 'in' : 'out';
    var buttons = $('dirSeg').querySelectorAll('.seg-btn');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('active', buttons[i].getAttribute('data-dir') === wanted);
    }
    syncDirectionUI();
  }

  function openForm(cheque, options) {
    options = options || {};
    state.editingId = cheque && !options.duplicate ? cheque.id : null;
    state.pendingPhoto = cheque ? (cheque.photo || '') : '';
    state.originalPhoto = state.pendingPhoto;
    state.photoRemoved = false;

    $('formTitle').textContent = options.duplicate ? t('newCheque') : (cheque ? t('editCheque') : t('newCheque'));
    $('formError').hidden = true;
    $('duplicateBtn').hidden = !cheque || !!options.duplicate;
    $('deleteBtn').hidden = !cheque || !!options.duplicate;
    $('fBounceReason').value = cheque ? (cheque.bounceReason || '') : '';
    setFormDirection(cheque ? (cheque.direction || 'out') : 'out');

    if (cheque) {
      $('fPayee').value = cheque.payee || '';
      $('fAmount').value = cheque.amount != null ? String(cheque.amount) : '';
      $('fCurrency').value = cheque.currency || state.settings.currency;
      $('fNumber').value = cheque.number || '';
      $('fBank').value = cheque.bank || '';
      $('fIssueDate').value = cheque.issueDate || '';
      $('fDueDate').value = cheque.dueDate || '';
      $('fStatus').value = cheque.status || 'pending';
      $('fNotes').value = cheque.notes || '';
    } else {
      $('fPayee').value = '';
      $('fAmount').value = '';
      $('fCurrency').value = state.settings.currency;
      $('fNumber').value = '';
      $('fBank').value = '';
      $('fIssueDate').value = todayISO();
      $('fDueDate').value = addDaysISO(30);
      $('fStatus').value = 'pending';
      $('fNotes').value = '';
    }

    renderHistory(options.duplicate ? null : cheque);
    toggleBounceField();
    setPhotoPreview();
    updateAmountWords();
    $('formOverlay').hidden = false;
    $('formOverlay').scrollTop = 0;
  }

  function closeForm() {
    if (state.pendingPhoto && state.pendingPhoto !== state.originalPhoto && hasBridge('deletePhoto')) {
      try { bridge().deletePhoto(state.pendingPhoto); } catch (e) { /* ignore */ }
    }
    state.pendingPhoto = '';
    state.originalPhoto = '';
    state.photoRemoved = false;
    $('formOverlay').hidden = true;
    state.editingId = null;
  }

  function saveForm() {
    var payee = $('fPayee').value.trim();
    var amount = parseAmount($('fAmount').value);
    var err = $('formError');

    if (!payee) {
      err.textContent = t('errPayee');
      err.hidden = false;
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      err.textContent = t('errAmount');
      err.hidden = false;
      return;
    }
    var issueDate = $('fIssueDate').value || '';
    var dueDate = $('fDueDate').value || issueDate;
    if (issueDate && dueDate && dueDate < issueDate) {
      err.textContent = t('errDates');
      err.hidden = false;
      return;
    }
    err.hidden = true;

    var status = $('fStatus').value;
    var currency = $('fCurrency').value || state.settings.currency;
    var number = $('fNumber').value.trim();
    var bank = $('fBank').value.trim();

    if (number) {
      var duplicate = state.cheques.some(function (c) {
        return c.id !== state.editingId && c.number === number && (c.bank || '') === bank &&
          (c.currency || currency) === currency && (c.direction || 'out') === formDirection();
      });
      if (duplicate && !confirm(t('duplicateNumberWarn'))) return;
      if (!/^\d+$/.test(number) && !confirm(t('nonNumericWarn'))) return;
    }

    var base = {
      payee: payee,
      amount: Math.round(amount * 100) / 100,
      currency: currency,
      number: number,
      bank: bank,
      issueDate: issueDate,
      dueDate: dueDate,
      status: status,
      direction: formDirection(),
      notes: $('fNotes').value.trim(),
      bounceReason: status === 'bounced' ? $('fBounceReason').value.trim() : '',
      photo: state.photoRemoved ? '' : (state.pendingPhoto || '')
    };

    if (state.originalPhoto && state.originalPhoto !== base.photo && hasBridge('deletePhoto')) {
      try { bridge().deletePhoto(state.originalPhoto); } catch (e) { /* ignore */ }
    }
    state.originalPhoto = base.photo;

    var now = Date.now();
    var wasEditing = !!state.editingId;

    if (wasEditing) {
      for (var i = 0; i < state.cheques.length; i++) {
        if (state.cheques[i].id === state.editingId) {
          var old = state.cheques[i];
          var oldStatus = old.status;
          for (var key in base) old[key] = base[key];
          old.updatedAt = now;
          if (oldStatus !== status) {
            old.history = old.history || [];
            old.history.push({ status: status, at: now, note: base.bounceReason });
          }
          old.clearedDate = status === 'cleared' ? todayISO() : '';
          break;
        }
      }
    } else {
      var item = {};
      for (var k in base) item[k] = base[k];
      item.id = uid();
      item.createdAt = now;
      item.updatedAt = now;
      item.history = [{ status: status, at: now }];
      item.clearedDate = status === 'cleared' ? todayISO() : '';
      state.cheques.push(item);
    }

    persist();
    closeForm();
    render();
    toast(wasEditing ? t('toastUpdated') : t('toastAdded'));
  }

  function duplicateCurrent() {
    if (!state.editingId) return;
    var found = null;
    for (var i = 0; i < state.cheques.length; i++) {
      if (state.cheques[i].id === state.editingId) { found = state.cheques[i]; break; }
    }
    if (!found) return;
    var copy = clone(found);
    copy.photo = '';
    openForm(copy, { duplicate: true });
    $('formTitle').textContent = t('newCheque');
    $('duplicateBtn').hidden = true;
    $('deleteBtn').hidden = true;
  }

  function deleteCurrent() {
    if (!state.editingId) return;
    if (!confirm(t('confirmDelete'))) return;
    var removed = null;
    state.cheques = state.cheques.filter(function (c) {
      if (c.id === state.editingId) { removed = c; return false; }
      return true;
    });
    if (removed) {
      removed.deletedAt = Date.now();
      state.trash.unshift(removed);
      if (state.trash.length > 30) state.trash = state.trash.slice(0, 30);
    }
    persist();
    closeForm();
    render();
    toast(t('toastDeleted'));
  }

  function restoreDeleted(id) {
    var found = null;
    state.trash = state.trash.filter(function (c) {
      if (c.id === id) { found = c; return false; }
      return true;
    });
    if (found) {
      delete found.deletedAt;
      state.cheques.push(found);
      persist();
      render();
      toast(t('toastRestored'));
    }
    renderTrash();
  }

  function purgeDeleted(id) {
    var removed = null;
    state.trash = state.trash.filter(function (c) {
      if (c.id === id) { removed = c; return false; }
      return true;
    });
    if (removed && removed.photo && hasBridge('deletePhoto')) {
      try { bridge().deletePhoto(removed.photo); } catch (e) { /* ignore */ }
    }
    persist();
    renderTrash();
  }

  /* ---------- import / export ---------- */
  function stamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }

  function pdfFileName() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' +
      pad2(d.getHours()) + '-' + pad2(d.getMinutes()) + ' Cheques.pdf';
  }

  function saveTextFile(fileName, content, mime) {
    if (hasBridge('saveFile')) {
      var result = bridge().saveFile(fileName, content, mime);
      if (result && result.indexOf('ERROR') === 0) {
        toast('Could not save: ' + result.replace('ERROR: ', ''));
        return;
      }
      toast('Saved to Downloads');
      return;
    }
    try {
      var blob = new Blob([content], { type: mime + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('Download started');
    } catch (e) {
      toast(t('toastNoBridge'));
    }
  }

  function exportJSON() {
    var payload = {
      app: 'Cheque Manager', version: 2, exportedAt: new Date().toISOString(),
      settings: state.settings, cheques: state.cheques, trash: state.trash
    };
    saveTextFile('cheques-backup-' + stamp() + '.json', JSON.stringify(payload, null, 2), 'application/json');
  }

  function exportEncryptedJSON() {
    var password = prompt(t('backupPassword'));
    if (!password) return;
    if (!window.crypto || !crypto.subtle) { toast(t('toastNoBridge')); return; }
    var payload = {
      app: 'Cheque Manager', version: 2, exportedAt: new Date().toISOString(),
      settings: state.settings, cheques: state.cheques, trash: state.trash
    };
    var plaintext = JSON.stringify(payload);
    var enc = new TextEncoder();
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
    crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']).then(function (baseKey) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    }).then(function (key) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(plaintext));
    }).then(function (ct) {
      var out = 'ENC1:' + b64(salt) + ':' + b64(iv) + ':' + b64(ct);
      saveTextFile('cheques-encrypted-' + stamp() + '.txt', out, 'text/plain');
    }).catch(function () { toast(t('toastInvalid')); });
  }

  function decryptEncrypted(text, password) {
    var parts = String(text || '').trim().split(':');
    if (parts.length !== 4 || parts[0] !== 'ENC1') return Promise.reject(new Error('bad'));
    function unb64(s) {
      var bin = atob(s);
      var out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    var salt = unb64(parts[1]);
    var iv = unb64(parts[2]);
    var ct = unb64(parts[3]);
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']).then(function (baseKey) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
    }).then(function (buf) {
      return new TextDecoder().decode(buf);
    });
  }

  function csvCell(value) {
    var s = String(value == null ? '' : value);
    if (/["\n,]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCSV() {
    var header = ['Payee', 'Amount', 'Currency', 'Cheque number', 'Bank', 'Issue date', 'Due date', 'Status', 'Notes', 'Direction'];
    var lines = [header.join(',')];
    state.cheques.slice().sort(function (a, b) {
      return (a.dueDate || '') < (b.dueDate || '') ? -1 : 1;
    }).forEach(function (c) {
      lines.push([
        c.payee, c.amount, c.currency || state.settings.currency, c.number, c.bank,
        c.issueDate, c.dueDate, effectiveStatus(c), c.notes, c.direction === 'in' ? 'in' : 'out'
      ].map(csvCell).join(','));
    });
    saveTextFile('cheques-' + stamp() + '.csv', lines.join('\r\n'), 'text/csv');
  }

  function shareStatement() {
    var rows = sortedRows();
    var lines = [t('statementTitle') + ' — ' + fmtDate(todayISO()), ''];
    rows.forEach(function (c) {
      lines.push((c.dueDate ? fmtDate(c.dueDate) : '—') + ' · ' + c.payee + ' · ' +
        fmtMoney(c.amount, c.currency) + ' · ' + statusLabel(effectiveStatus(c)));
    });
    lines.push('');
    lines.push(t('next30') + ': ' + $('fc30').textContent);
    var text = lines.join('\n');
    if (hasBridge('shareText')) {
      bridge().shareText(text);
      return;
    }
    if (navigator.share) {
      navigator.share({ title: t('shareSubject'), text: text }).catch(function () { /* cancelled */ });
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(t('toastCopied')); })
        .catch(function () { toast(t('toastNoShare')); });
      return;
    }
    toast(t('toastNoShare'));
  }

  function reportSortKey() {
    var map = {
      'due-asc': 'sortDueAsc', 'due-desc': 'sortDueDesc',
      'number-asc': 'sortNumberAsc', 'number-desc': 'sortNumberDesc',
      'amount-asc': 'sortAmountAsc', 'amount-desc': 'sortAmountDesc'
    };
    return map[state.settings.sort] || 'sortDueAsc';
  }

  function reportContext() {
    var parts = [state.direction === 'in' ? t('dirInLong') : state.direction === 'out' ? t('dirOutLong') : t('dirAll')];
    if (state.filter && state.filter !== 'all') parts.push(statusLabel(state.filter));
    if (state.query) parts.push('“' + state.query + '”');
    var f = state.settings.filters || EMPTY_FILTERS;
    if (f.bank) parts.push(f.bank);
    if (f.from || f.to) parts.push((f.from ? fmtDate(f.from) : '…') + ' – ' + (f.to ? fmtDate(f.to) : '…'));
    parts.push(t('sort') + ': ' + t(reportSortKey()));
    return parts.join(' · ');
  }

  function reportSummary() {
    var rows = sortedRows();
    if (!rows.length) return t('reportEmpty');
    var totals = {};
    rows.forEach(function (c) {
      var code = c.currency || state.settings.currency;
      totals[code] = (totals[code] || 0) + (Number(c.amount) || 0);
    });
    var parts = [rows.length === 1 ? t('chequesOne') : t('chequesMany', { n: rows.length })];
    Object.keys(totals).sort().forEach(function (code) {
      parts.push(fmtMoney(totals[code], code));
    });
    return parts.join(' · ');
  }

  function reportRows() {
    return sortedRows().map(function (c) {
      var bank = [c.bank, c.number ? '#' + c.number : '']
        .filter(function (part) { return part && String(part).trim() !== ''; })
        .join(' · ');
      return [
        fmtDate(c.dueDate || c.issueDate),
        c.payee || 'Untitled',
        fmtMoney(c.amount, c.currency),
        statusLabel(effectiveStatus(c)),
        bank
      ];
    });
  }

  function sharePDF() {
    if (!hasBridge('sharePdfReport')) { toast(t('toastNoBridge')); return; }
    try {
      bridge().sharePdfReport(pdfFileName(), t('reportTitle'), reportContext(), reportSummary(), JSON.stringify(reportRows()));
    } catch (e) {
      toast(t('toastPdfFail'));
    }
  }

  function parseCSV(text) {
    var rows = [];
    var row = [];
    var cell = '';
    var quoted = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { cell += '"'; i++; }
          else quoted = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ',') {
        row.push(cell); cell = '';
      } else if (ch === '\n') {
        row.push(cell); cell = '';
        rows.push(row); row = [];
      } else if (ch !== '\r') {
        cell += ch;
      }
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function normaliseCSVDate(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    var iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[1] + '-' + iso[2] + '-' + iso[3];
    var dmy = raw.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/);
    if (dmy) return dmy[3] + '-' + pad2(Number(dmy[2])) + '-' + pad2(Number(dmy[1]));
    return '';
  }

  function importCSV(text) {
    var rows = parseCSV(text).filter(function (r) {
      return r.some(function (c) { return String(c).trim() !== ''; });
    });
    if (!rows.length) { toast(t('toastInvalid')); return; }

    var header = rows[0].map(function (h) { return String(h).toLowerCase().trim(); });
    var found = {};
    function find(names) {
      for (var i = 0; i < header.length; i++) {
        if (names.indexOf(header[i]) !== -1) return i;
      }
      return -1;
    }
    found.payee = find(['payee', 'beneficiary', 'name']);
    found.amount = find(['amount', 'value']);
    found.currency = find(['currency', 'ccy']);
    found.number = find(['cheque number', 'cheque #', 'cheque no', 'number']);
    found.bank = find(['bank', 'bank name']);
    found.issueDate = find(['issue date', 'date issued', 'issued']);
    found.dueDate = find(['due date', 'cash date', 'due']);
    found.status = find(['status']);
    found.notes = find(['notes', 'note', 'memo']);
    found.direction = find(['direction', 'type']);

    var hasHeader = found.payee !== -1 && found.amount !== -1;
    var order = hasHeader ? null : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    var start = hasHeader ? 1 : 0;
    var added = 0;
    var existing = {};
    state.cheques.forEach(function (c) { existing[c.id] = true; });

    for (var r = start; r < rows.length; r++) {
      var cells = rows[r];
      function cell(key, fallbackIndex) {
        if (hasHeader) return found[key] === -1 ? '' : (cells[found[key]] || '');
        return cells[fallbackIndex] || '';
      }
      var status = String(cell('status', 7)).toLowerCase().trim();
      if (status === 'overdue') status = 'pending';
      if (STATUSES.indexOf(status) === -1) status = 'pending';
      var amount = parseAmount(cell('amount', 1));
      var dirRaw = String(cell('direction', 9)).toLowerCase().trim();
      var raw = {
        payee: String(cell('payee', 0)).trim(),
        amount: amount,
        currency: String(cell('currency', 2)).trim().toUpperCase() || state.settings.currency,
        number: String(cell('number', 3)).trim(),
        bank: String(cell('bank', 4)).trim(),
        issueDate: normaliseCSVDate(cell('issueDate', 5)),
        dueDate: normaliseCSVDate(cell('dueDate', 6)),
        status: status,
        direction: (dirRaw === 'in' || dirRaw === 'received' || dirRaw === 'credit') ? 'in' : 'out',
        notes: String(cell('notes', 8)).trim()
      };
      var cheque = normaliseCheque(raw, state.settings.currency);
      if (!cheque) continue;
      while (existing[cheque.id]) cheque.id = uid();
      existing[cheque.id] = true;
      state.cheques.push(cheque);
      added += 1;
    }

    if (!added) { toast(t('toastImportNothing')); return; }
    persist();
    render();
    toast(t('toastImported', { n: added }));
  }

  function importJSON(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { toast(t('toastInvalid')); return; }
    var items = Array.isArray(data) ? data : (data && Array.isArray(data.cheques) ? data.cheques : null);
    if (!items) { toast(t('toastInvalid')); return; }
    var currency = (data && data.settings && data.settings.currency) || state.settings.currency;
    var existing = {};
    state.cheques.forEach(function (c) { existing[c.id] = true; });
    var added = 0;
    items.forEach(function (raw) {
      var cheque = normaliseCheque(raw, currency);
      if (!cheque) return;
      if (existing[cheque.id]) cheque.id = uid();
      existing[cheque.id] = true;
      state.cheques.push(cheque);
      added += 1;
    });
    if (added === 0) { toast(t('toastImportNothing')); return; }
    persist();
    render();
    toast(t('toastImported', { n: added }));
  }

  function importText(text) {
    var trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!trimmed) { toast(t('toastInvalid')); return; }
    if (trimmed.indexOf('ENC1:') === 0) {
      var password = prompt(t('backupPassword'));
      if (!password) return;
      decryptEncrypted(trimmed, password).then(function (decrypted) {
        importText(decrypted);
      }).catch(function () { toast(t('toastInvalid')); });
      return;
    }
    if (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[') importJSON(trimmed);
    else importCSV(trimmed);
  }

  window.onImportFile = importText;
  window.onPhotoPicked = function (name) {
    if (!name) return;
    state.pendingPhoto = String(name);
    state.photoRemoved = false;
    setPhotoPreview();
  };

  window.onAndroidBack = function () {
    if (!$('lockScreen').hidden) return true;
    if (!$('formOverlay').hidden) { closeForm(); return true; }
    if (!$('settingsOverlay').hidden) { $('settingsOverlay').hidden = true; return true; }
    if (!$('filterOverlay').hidden) { $('filterOverlay').hidden = true; return true; }
    if (!$('calendarOverlay').hidden) { $('calendarOverlay').hidden = true; return true; }
    return false;
  };

  /* ---------- settings sheet ---------- */
  function setSwitch(el, on) { el.setAttribute('aria-checked', on ? 'true' : 'false'); }

  function renderSettings() {
    $('sCurrency').value = state.settings.currency;
    if (document.activeElement !== $('sReminderDays')) $('sReminderDays').value = String(state.settings.reminderDays);
    setSwitch($('sReminders'), state.settings.reminders);
    setSwitch($('sAutoBackup'), state.settings.autoBackup);
    setSwitch($('sLock'), state.settings.lock);
    $('sReminderDays').disabled = !state.settings.reminders;
    $('pinPanel').hidden = true;
    $('sPin').value = '';
    $('sPin2').value = '';
    if (hasBridge('biometricAvailable')) {
      try {
        var ok = String(bridge().biometricAvailable()) === 'true';
        $('bioStatus').textContent = ok ? t('useBiometric') + ' ✓' : t('biometricHint');
      } catch (e) { /* ignore */ }
    }
    renderBackups();
    renderTrash();
    renderRates();
  }

  function openSettings() {
    renderSettings();
    $('settingsOverlay').hidden = false;
    $('settingsOverlay').scrollTop = 0;
  }

  function savePin() {
    var pin = $('sPin').value.trim();
    var pin2 = $('sPin2').value.trim();
    var wantOn = $('sLock').getAttribute('aria-checked') === 'true';

    if (wantOn) {
      if (pin.length < 4) { toast(t('pinShort')); return; }
      if (pin !== pin2) { toast(t('pinMismatch')); return; }
      var salt = String(Date.now()) + Math.random().toString(36).slice(2, 8);
      state.settings.lockSalt = salt;
      state.settings.lockHash = hashedPin(pin);
      state.settings.lock = true;
      persist();
      toast(t('toastPinSaved'));
    } else {
      if (!state.settings.lockHash || hashedPin(pin) !== state.settings.lockHash) {
        toast(t('wrongPin'));
        return;
      }
      state.settings.lock = false;
      state.settings.lockHash = '';
      state.settings.lockSalt = '';
      persist();
      toast(t('toastPinOff'));
    }
    renderSettings();
  }

  /* ---------- events ---------- */
  function bind() {
    $('addBtn').addEventListener('click', function () { openForm(null); });
    $('dirFilter').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.seg-btn') : null;
      if (!btn) return;
      state.direction = btn.getAttribute('data-dir') || 'all';
      var buttons = $('dirFilter').querySelectorAll('.seg-btn');
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('active', buttons[i].getAttribute('data-dir') === state.direction);
      }
      render();
    });
    $('dirSeg').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.seg-btn') : null;
      if (!btn) return;
      setFormDirection(btn.getAttribute('data-dir'));
    });
    $('formCancel').addEventListener('click', closeForm);
    $('formSave').addEventListener('click', saveForm);
    $('deleteBtn').addEventListener('click', deleteCurrent);
    $('duplicateBtn').addEventListener('click', duplicateCurrent);
    $('fStatus').addEventListener('change', toggleBounceField);

    $('photoCamera').addEventListener('click', function () {
      if (hasBridge('takePhoto')) {
        bridge().takePhoto();
      } else {
        var input = $('photoInput');
        input.setAttribute('capture', 'environment');
        input.click();
      }
    });
    $('photoRemove').addEventListener('click', function () {
      state.pendingPhoto = '';
      state.photoRemoved = true;
      setPhotoPreview();
    });
    $('photoInput').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 2000000) { toast(t('toastPhotoFail')); e.target.value = ''; return; }
      var reader = new FileReader();
      reader.onload = function () {
        state.pendingPhoto = String(reader.result || '');
        state.photoRemoved = false;
        setPhotoPreview();
      };
      reader.onerror = function () { toast(t('toastPhotoFail')); };
      reader.readAsDataURL(file);
      e.target.value = '';
    });

    $('formOverlay').addEventListener('click', function (e) {
      if (e.target === $('formOverlay')) closeForm();
    });

    $('list').addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('.card') : null;
      if (!card) return;
      var id = card.getAttribute('data-id');
      var found = state.cheques.filter(function (c) { return c.id === id; })[0];
      if (found) openForm(found);
    });

    $('chips').addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.chip') : null;
      if (!chip) return;
      state.filter = chip.getAttribute('data-filter');
      render();
    });

    $('search').addEventListener('input', function (e) {
      state.query = e.target.value;
      $('clearSearch').hidden = !state.query;
      scheduleListRender();
    });

    $('sortSelect').addEventListener('change', function (e) {
      state.settings.sort = e.target.value;
      persist();
      render();
    });

    $('clearSearch').addEventListener('click', function () {
      $('search').value = '';
      state.query = '';
      $('clearSearch').hidden = true;
      scheduleListRender();
    });

    $('currencyBreakdown').addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.breakdown-chip') : null;
      if (!chip) return;
      state.settings.currency = chip.getAttribute('data-currency');
      persist();
      $('sCurrency').value = state.settings.currency;
      render();
      toast(t('totalsNow', { code: state.settings.currency }));
    });

    $('filtersBtn').addEventListener('click', function () {
      var f = state.settings.filters || EMPTY_FILTERS;
      fillBankFilter();
      $('fltBank').value = f.bank || '';
      $('fltFrom').value = f.from || '';
      $('fltTo').value = f.to || '';
      $('fltMin').value = f.min || '';
      $('fltMax').value = f.max || '';
      $('filterOverlay').hidden = false;
    });
    $('filterOverlay').addEventListener('click', function (e) {
      if (e.target === $('filterOverlay')) $('filterOverlay').hidden = true;
    });
    $('filterApply').addEventListener('click', function () {
      state.settings.filters = {
        bank: $('fltBank').value || '',
        from: $('fltFrom').value || '',
        to: $('fltTo').value || '',
        min: $('fltMin').value.trim(),
        max: $('fltMax').value.trim()
      };
      persist();
      $('filterOverlay').hidden = true;
      render();
    });
    $('filterReset').addEventListener('click', function () {
      state.settings.filters = clone(EMPTY_FILTERS);
      persist();
      $('fltBank').value = '';
      $('fltFrom').value = '';
      $('fltTo').value = '';
      $('fltMin').value = '';
      $('fltMax').value = '';
      render();
    });
    $('activeFilters').addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.filter-chip') : null;
      if (!chip) return;
      var key = chip.getAttribute('data-clear-filter');
      state.settings.filters[key] = '';
      persist();
      render();
    });

    $('calendarBtn').addEventListener('click', function () {
      state.calDate = (state.calDate || todayISO().slice(0, 7));
      renderCalendar();
      if ($('calDetail')) $('calDetail').innerHTML = '';
      $('calendarOverlay').hidden = false;
    });
    $('calendarOverlay').addEventListener('click', function (e) {
      if (e.target === $('calendarOverlay')) $('calendarOverlay').hidden = true;
    });
    $('calPrev').addEventListener('click', function () {
      var p = state.calDate.split('-');
      var d = new Date(Number(p[0]), Number(p[1]) - 2, 1);
      state.calDate = d.getFullYear() + '-' + pad2(d.getMonth() + 1);
      renderCalendar();
      if ($('calDetail')) $('calDetail').innerHTML = '';
    });
    $('calNext').addEventListener('click', function () {
      var p = state.calDate.split('-');
      var d = new Date(Number(p[0]), Number(p[1]), 1);
      state.calDate = d.getFullYear() + '-' + pad2(d.getMonth() + 1);
      renderCalendar();
      if ($('calDetail')) $('calDetail').innerHTML = '';
    });
    $('calGrid').addEventListener('click', function (e) {
      var cell = e.target.closest ? e.target.closest('[data-cal-day]') : null;
      if (!cell) return;
      showCalendarDay(Number(cell.getAttribute('data-cal-day')));
    });
    $('calDetail').addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('.card') : null;
      if (!card) return;
      var id = card.getAttribute('data-id');
      var found = state.cheques.filter(function (c) { return c.id === id; })[0];
      if (found) { $('calendarOverlay').hidden = true; openForm(found); }
    });

    $('settingsBtn').addEventListener('click', openSettings);
    $('settingsClose').addEventListener('click', function () {
      $('settingsOverlay').hidden = true;
      render();
    });
    $('settingsOverlay').addEventListener('click', function (e) {
      if (e.target === $('settingsOverlay')) {
        $('settingsOverlay').hidden = true;
        render();
      }
    });

    $('sCurrency').addEventListener('change', function (e) {
      state.settings.currency = e.target.value;
      persist();
      render();
      toast(t('totalsNow', { code: state.settings.currency }));
    });

    $('sReminders').addEventListener('click', function () {
      state.settings.reminders = !state.settings.reminders;
      setSwitch($('sReminders'), state.settings.reminders);
      $('sReminderDays').disabled = !state.settings.reminders;
      persist();
    });
    $('sReminderDays').addEventListener('change', function (e) {
      var value = parseInt(e.target.value, 10);
      state.settings.reminderDays = isNaN(value) ? 3 : Math.max(0, Math.min(30, value));
      e.target.value = String(state.settings.reminderDays);
      persist();
    });

    $('sAutoBackup').addEventListener('click', function () {
      state.settings.autoBackup = !state.settings.autoBackup;
      setSwitch($('sAutoBackup'), state.settings.autoBackup);
      persist();
    });

    $('sLock').addEventListener('click', function () {
      var on = $('sLock').getAttribute('aria-checked') === 'true';
      setSwitch($('sLock'), !on);
      $('pinPanel').hidden = false;
      $('sPin').value = '';
      $('sPin2').value = '';
      $('sPin').focus();
    });
    $('pinSave').addEventListener('click', savePin);

    $('backupNow').addEventListener('click', function () {
      var name = makeBackup(true);
      renderBackups();
      toast(name ? t('toastBackupDone') : (hasBridge('backupNow') ? t('nothingToBackup') : t('toastNoBridge')));
    });
    $('backupList').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-backup]') : null;
      if (!btn) return;
      var name = btn.getAttribute('data-backup');
      if (!confirm(t('restore') + ': ' + name + '?')) return;
      restoreBackup(name);
    });

    $('trashBtn').addEventListener('click', function () {
      var box = $('trashList');
      if (box) box.hidden = !box.hidden;
    });
    $('trashList').addEventListener('click', function (e) {
      var restore = e.target.closest ? e.target.closest('[data-restore-trash]') : null;
      var purge = e.target.closest ? e.target.closest('[data-purge-trash]') : null;
      if (restore) restoreDeleted(restore.getAttribute('data-restore-trash'));
      if (purge) purgeDeleted(purge.getAttribute('data-purge-trash'));
    });

    $('ratesList').addEventListener('change', function (e) {
      var input = e.target.closest ? e.target.closest('[data-rate]') : null;
      if (!input) return;
      var code = input.getAttribute('data-rate');
      var value = parseFloat(input.value);
      if (!state.settings.rates) state.settings.rates = {};
      if (isNaN(value) || value <= 0) delete state.settings.rates[code];
      else state.settings.rates[code] = value;
      persist();
      render();
    });

    $('exportJson').addEventListener('click', exportJSON);
    $('exportEncrypted').addEventListener('click', exportEncryptedJSON);
    $('exportCsv').addEventListener('click', exportCSV);
    $('shareStatement').addEventListener('click', shareStatement);
    $('sharePdf').addEventListener('click', sharePDF);

    $('importBtn').addEventListener('click', function () {
      if (hasBridge('importFile')) {
        bridge().importFile();
      } else {
        $('fileInput').click();
      }
    });

    $('fileInput').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { importText(String(reader.result || '')); };
      reader.readAsText(file);
      e.target.value = '';
    });

    $('clearAll').addEventListener('click', function () {
      if (state.cheques.length === 0) { toast(t('toastImportNothing')); return; }
      if (!confirm(t('confirmDeleteAll'))) return;
      state.cheques.forEach(function (c) {
        if (c.photo && hasBridge('deletePhoto')) {
          try { bridge().deletePhoto(c.photo); } catch (e) { /* ignore */ }
        }
      });
      state.cheques = [];
      persist();
      render();
      $('settingsOverlay').hidden = true;
      toast(t('toastDeleted'));
    });

    $('fAmount').addEventListener('blur', function (e) {
      var value = parseAmount(e.target.value);
      if (!isNaN(value) && value > 0) e.target.value = String(Math.round(value * 100) / 100);
      updateAmountWords();
    });
    $('fAmount').addEventListener('input', updateAmountWords);

    $('unlockBtn').addEventListener('click', tryUnlock);
    $('lockPin').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') tryUnlock();
    });
    $('bioBtn').addEventListener('click', function () {
      if (!hasBridge('authenticate')) return;
      try { bridge().authenticate(); } catch (e) { /* ignore */ }
    });

    var lockTimer = null;
    document.addEventListener('visibilitychange', function () {
      clearTimeout(lockTimer);
      if (document.hidden && lockEnabled()) {
        lockTimer = setTimeout(showLock, 10000);
      }
    });
  }

  function init() {
    load();
    fillCurrencySelects();
    bind();
    // applyLanguage renders the dashboard; the settings sheet fills itself on open.
    applyLanguage();
    if (lockEnabled()) showLock();
    else hideLock();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

'use strict';
/* Web account glue: shows the signed-in user, merges changes with the server
   per cheque, and makes the PDF buttons work in a browser. */
(function () {
  var user = window.__CM_USER__ || null;
  if (!user) return;

  // Use the account name as the business name when none is set yet.
  document.addEventListener('DOMContentLoaded', function () {
    if (state.settings && !String(state.settings.businessName || '').trim() && user.name) {
      state.settings.businessName = user.name;
      state.settingsAt = Math.max(Number(state.settingsAt) || 0, Date.now());
      if (typeof window.cmCloudPush === 'function') window.cmCloudPush();
      if (typeof updateEyebrow === 'function') updateEyebrow();
      if (typeof render === 'function') render();
    }
  });

  /* ---------- web wording on the shared client ---------- */
  if (window.I18N && I18N.en) {
    I18N.en.remindersHint = 'Each cheque shows the days left until its due date.';
    I18N.en.storageHint = 'Your cheques are saved to your account. Keep a backup too.';
    I18N.en.version = 'Cheque Manager Web · version 1.0';
    I18N.en.noChequesBody =
      'Tap the + button at the top right to record the first one. Everything stays in your account.';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var copy = {
      footerCopy: 'Cheque Manager · your cheques sync to every device you sign in on',
      guideIntro:
        'Cheque Manager is a web app for tracking issued and received cheques. Your cheques are saved to your account and appear on every device you sign in on. You can export or back up your data at any time.',
      guideReminders:
        'The dashboard shows what is due in the next 7, 30, 60 and 90 days. Tap a box to see those cheques. Each cheque card shows the days left until its due date.',
      guideBackup:
        'Automatic daily backups are always on. You can also back up now, export as JSON, encrypted backup or CSV, share a statement, or import from a file. Deleted cheques are kept in “Recently deleted” for recovery. Your data is saved to your account.',
      guideData: 'In your account on this server. Only you can see it after you log in.'
    };
    Object.keys(copy).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (id === 'guideData') {
        el.innerHTML = '<strong>Where is my data?</strong> ' + copy[id];
      } else {
        el.textContent = copy[id];
      }
    });
    // Baseline for the settings merge: what the page loaded with.
    lastSettings = JSON.stringify(state.settings);
  });

  /* ---------- account line in the footer ---------- */
  var emailEl = document.getElementById('accountEmail');
  var syncEl = document.getElementById('syncState');
  var signOutBtn = document.getElementById('signOut');
  var accountLine = document.getElementById('accountLine');

  if (accountLine) accountLine.hidden = false;
  if (emailEl) emailEl.textContent = user.email;
  if (signOutBtn) {
    signOutBtn.addEventListener('click', function () {
      if (!window.confirm('Sign out of ' + user.email + '?')) return;
      signOutBtn.disabled = true;
      fetch('/api/auth/logout', { method: 'POST' }).then(function () {
        window.location.replace('/login.html');
      }).catch(function () {
        window.location.replace('/login.html');
      });
    });
  }

  function setSync(text) {
    if (syncEl) syncEl.textContent = text ? '· ' + text : '';
  }

  /* ---------- account data in Settings (web only) ---------- */
  function accountButton(id, text, danger) {
    var btn = document.createElement('button');
    btn.className = 'list-btn';
    btn.id = id;
    btn.type = 'button';
    var label = document.createElement('span');
    label.textContent = text;
    if (danger) label.style.color = 'var(--danger)';
    var chev = document.createElement('span');
    chev.className = 'chev';
    chev.textContent = '›';
    btn.appendChild(label);
    btn.appendChild(chev);
    return btn;
  }

  function addAccountSection() {
    var body = document.querySelector('#settingsOverlay .sheet-body');
    if (!body) return;
    var head = document.createElement('p');
    head.className = 'group-label';
    head.textContent = 'Account';
    body.insertBefore(head, body.querySelector('.hint'));
    body.insertBefore(accountButton('cmExportData', 'Download my data (JSON)', false), body.querySelector('.hint'));
    body.insertBefore(accountButton('cmExportCsv', 'Download cheques (CSV)', false), body.querySelector('.hint'));
    body.insertBefore(accountButton('cmRevokeTokens', 'Sign out all phones and apps', false), body.querySelector('.hint'));
    body.insertBefore(accountButton('cmDeleteAccount', 'Delete my account', true), body.querySelector('.hint'));

    var exportBtn = document.getElementById('cmExportData');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        window.location.href = '/api/account/export';
      });
    }

    var csvBtn = document.getElementById('cmExportCsv');
    if (csvBtn) {
      csvBtn.addEventListener('click', function () {
        window.location.href = '/api/account/export.csv';
      });
    }

    var revokeBtn = document.getElementById('cmRevokeTokens');
    if (revokeBtn) {
      revokeBtn.addEventListener('click', function () {
        var sure = window.confirm(
          'Sign out every phone and app that uses this account? They will need your password again.'
        );
        if (!sure) return;
        revokeBtn.disabled = true;
        fetch('/api/account/revoke-tokens', { method: 'POST' })
          .then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (body) {
              if (!res.ok) throw new Error(body.error || 'Could not sign out the phones.');
              var n = Number(body.revoked) || 0;
              window.alert(
                n === 0
                  ? 'No phones or apps were signed in.'
                  : n + (n === 1 ? ' phone or app' : ' phones or apps') + ' signed out.'
              );
            });
          })
          .catch(function (err) {
            window.alert(err && err.message ? err.message : 'Could not sign out the phones.');
          })
          .then(function () {
            revokeBtn.disabled = false;
          });
      });
    }

    var deleteBtn = document.getElementById('cmDeleteAccount');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', function () {
        var sure = window.confirm(
          'Delete the account for ' + user.email + ' and all of its cheques? This cannot be undone.'
        );
        if (!sure) return;
        var password = window.prompt('Type your password to confirm. Your data will be deleted now.');
        if (!password) return;
        deleteBtn.disabled = true;
        fetch('/api/account/delete', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ password: password })
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (body) {
            if (!res.ok) throw new Error(body.error || 'Could not delete the account.');
            try {
              Object.keys(localStorage).forEach(function (key) {
                if (key.indexOf('cheque.') === 0) localStorage.removeItem(key);
              });
            } catch (e) {}
            window.alert('Your account and all of its cheques were deleted.');
            window.location.replace('/login.html');
          });
        }).catch(function (err) {
          deleteBtn.disabled = false;
          var msg = err && err.message ? err.message : 'Could not delete the account.';
          if (msg.indexOf('Failed to fetch') !== -1) msg = 'No connection. Nothing was deleted.';
          window.alert(msg);
        });
      });
    }
  }

  addAccountSection();

  /* ---------- merge per cheque (logic lives in sync-core.js) ---------- */
  var mergeData = window.ChequeSync.mergeData;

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

  function applyMerged(merged) {
    state.cheques = merged.items;
    state.trash = merged.trash;
    state.settings = merged.settings || state.settings;
    state.deletions = merged.deletions || {};
    state.purges = merged.purges || {};
    state.settingsAt = merged.settingsAt || 0;
    lastSettings = JSON.stringify(state.settings);
    if (typeof render === 'function') render();
  }

  /* ---------- save ---------- */
  var version = Number(window.__CM_VERSION__);
  if (!isFinite(version) || version < 0) version = 0;

  var timer = null;
  var sending = false;
  var dirty = false;
  var lastSettings = null;

  function snapshot() {
    var settingsJson = JSON.stringify(state.settings);
    if (lastSettings === null) lastSettings = settingsJson;
    else if (settingsJson !== lastSettings) {
      lastSettings = settingsJson;
      state.settingsAt = Date.now();
    }
    return {
      items: state.cheques,
      trash: state.trash,
      settings: state.settings,
      settingsAt: state.settingsAt || 0,
      deletions: state.deletions || {},
      purges: state.purges || {}
    };
  }

  async function push() {
    if (sending) {
      dirty = true;
      return;
    }
    sending = true;
    dirty = false;
    setSync('Saving…');
    var merged = false;
    try {
      for (var attempt = 0; attempt < 5; attempt++) {
        var res = await fetch('/api/data', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ data: snapshot(), baseVersion: version })
        });
        if (res.status === 409) {
          var clash = await res.json();
          if (typeof clash.version === 'number') version = clash.version;
          applyMerged(mergeData(localView(), clash.data || { items: [], trash: [], settings: null }));
          merged = true;
          continue;
        }
        if (!res.ok) throw new Error('save failed');
        var body = await res.json();
        if (typeof body.version === 'number') version = body.version;
        setSync('Saved');
        if (merged) toast(t('toastMerged'));
        return;
      }
      setSync('Not saved — will retry');
      setTimeout(function () { window.cmCloudPush(); }, 5000);
    } catch (e) {
      setSync('Not saved — will retry');
      setTimeout(function () { window.cmCloudPush(); }, 5000);
    } finally {
      sending = false;
      if (dirty) push();
    }
  }

  window.cmCloudPush = function () {
    clearTimeout(timer);
    timer = setTimeout(push, 350);
  };

  /* ---------- PDF report in the browser ---------- */
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function reportHtml() {
    var rows = reportRows();
    var summary = reportSummary();
    var business = state.settings.businessName || '';
    var body = rows.map(function (row, index) {
      return '<tr><td>' + (index + 1) + '</td><td>' + escapeHtml(row[0]) + '</td><td>' +
        escapeHtml(row[1]) + '</td><td class="num">' + escapeHtml(row[2]) + '</td><td>' +
        escapeHtml(row[3]) + '</td><td>' + escapeHtml(row[4]) + '</td></tr>';
    }).join('');
    if (!body) body = '<tr><td colspan="6" class="empty">' + escapeHtml(t('reportEmpty')) + '</td></tr>';

    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<title>' + escapeHtml(pdfFileName()) + '</title><style>' +
      'body{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#101826;margin:32px;}' +
      'h1{font-size:20px;margin:0 0 4px;}h2{font-size:13px;font-weight:600;color:#5C6B7D;margin:18px 0 0;}' +
      '.meta{font-size:12px;color:#5C6B7D;margin:0 0 14px;}' +
      '.totals{display:flex;gap:22px;flex-wrap:wrap;border-top:1px solid #DCE3EC;border-bottom:1px solid #DCE3EC;padding:10px 0;margin-bottom:16px;}' +
      '.totals div{font-size:12px;color:#5C6B7D;}.totals strong{display:block;font-size:15px;color:#101826;}' +
      'table{width:100%;border-collapse:collapse;font-size:12px;}' +
      'th{text-align:left;color:#5C6B7D;font-size:11px;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #DCE3EC;padding:6px 6px;}' +
      'td{padding:7px 6px;border-bottom:1px solid #EEF2F7;}' +
      '.num{text-align:right;font-variant-numeric:tabular-nums;}' +
      '.empty{text-align:center;color:#5C6B7D;padding:24px;}' +
      '@page{size:A5;margin:10mm;} @media print{body{margin:0;} .totals{page-break-inside:avoid;} tr{page-break-inside:avoid;}}' +
      '</style></head><body>' +
      (business ? '<h1>' + escapeHtml(business) + '</h1>' : '') +
      '<h2>' + escapeHtml(t('reportTitle')) + '</h2>' +
      '<p class="meta">' + escapeHtml(reportContext()) + '</p>' +
      '<div class="totals">' +
      '<div>Cheques<strong>' + escapeHtml(summary.total) + '</strong></div>' +
      '<div>Total<strong>' + escapeHtml(summary.amounts.total) + '</strong></div>' +
      '<div>Outstanding<strong>' + escapeHtml(summary.amounts.outstanding) + '</strong></div>' +
      '<div>Overdue<strong>' + escapeHtml(summary.amounts.overdue) + '</strong></div>' +
      '</div>' +
      '<table><thead><tr><th>#</th><th>Date</th><th>Partner</th><th class="num">Amount</th><th>Status</th><th>Bank</th></tr></thead>' +
      '<tbody>' + body + '</tbody></table>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script>' +
      '</body></html>';
  }

  function openReport() {
    var win = window.open('', '_blank');
    if (!win) {
      toast(t('toastPdfFail'));
      return;
    }
    win.document.open();
    win.document.write(reportHtml());
    win.document.close();
  }

  function reportText() {
    var lines = [t('reportTitle')];
    if (state.settings.businessName) lines.push(state.settings.businessName);
    lines.push(reportContext(), '');
    reportRows().forEach(function (row) {
      lines.push(row[1] + ' · ' + row[2] + ' · ' + row[0] + ' · ' + row[3]);
    });
    return lines.join('\n');
  }

  window.savePDF = openReport;
  window.sharePDF = function () {
    var text = reportText();
    if (navigator.share) {
      navigator.share({ title: t('reportTitle'), text: text }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast(t('toastCopied'));
      }).catch(openReport);
      return;
    }
    openReport();
  };
})();

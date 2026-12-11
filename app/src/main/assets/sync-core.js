'use strict';
/* Merge rules shared by the web app and the Android app.
   Both sides keep the same store shape:
   items, trash, settings, settingsAt, deletions, purges.
   These functions change nothing on the page; the caller applies the result. */
(function (root) {
  function mergeTimes(local, remote, key) {
    var out = {};
    [local[key], remote[key]].forEach(function (map) {
      if (!map || typeof map !== 'object') return;
      Object.keys(map).forEach(function (id) {
        var at = Number(map[id]) || 0;
        if (at > (out[id] || 0)) out[id] = at;
      });
    });
    return out;
  }

  function mergeData(local, remote) {
    var deletions = mergeTimes(local, remote, 'deletions');
    var purges = mergeTimes(local, remote, 'purges');

    var best = {};
    function take(list, trashed) {
      if (!Array.isArray(list)) return;
      list.forEach(function (item) {
        if (!item || !item.id) return;
        var at = Number(item.updatedAt) || 0;
        var current = best[item.id];
        // On a tie keep the deleted copy, so a cheque does not come back.
        if (!current || at > current.at || (at === current.at && trashed && !current.trashed)) {
          best[item.id] = { item: item, at: at, trashed: trashed };
        }
      });
    }
    take(remote.items, false);
    take(local.items, false);
    take(remote.trash, true);
    take(local.trash, true);

    var out = {
      items: [],
      trash: [],
      settings: local.settings,
      settingsAt: 0,
      deletions: deletions,
      purges: purges
    };
    Object.keys(best).forEach(function (id) {
      var row = best[id];
      var purged = purges[id];
      if (purged && purged >= row.at) return;
      if (row.trashed) {
        out.trash.push(row.item);
        return;
      }
      var gone = deletions[id];
      if (gone && gone >= row.at) return;
      out.items.push(row.item);
    });

    var localAt = Number(local.settingsAt) || 0;
    var remoteAt = Number(remote.settingsAt) || 0;
    out.settings = remoteAt > localAt ? remote.settings : local.settings;
    out.settingsAt = Math.max(localAt, remoteAt);
    return out;
  }

  root.ChequeSync = { mergeTimes: mergeTimes, mergeData: mergeData };
})(typeof window !== 'undefined' ? window : this);

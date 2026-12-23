// Shadowlore front end. Hash computed locally; lore never sent at prepare.
(function () {
  var API = (window.SHADOWLORE_API_BASE || '').replace(/\/+$/, '');
  var API_FALLBACK = (window.SHADOWLORE_API_FALLBACK || '').replace(/\/+$/, '');
  // Local preview (scripts/local-server.mjs) serves API same-origin.
  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
    API = '';
    API_FALLBACK = '';
  }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Mobile menu
  var menuBtn = $('#menuBtn');
  var panel = $('#mobilePanel');
  if (menuBtn && panel) {
    menuBtn.addEventListener('click', function () {
      var open = panel.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.textContent = open ? 'Close' : 'Menu';
    });
  }

  function apiOnce(base, path, options) {
    return fetch(base + path, options).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) {
          var err = new Error(body.message || ('Request failed with status ' + res.status));
          err.code = body.error || 'request_failed';
          err.status = res.status;
          throw err;
        }
        return body;
      });
    });
  }

  // Fallback only on network failure (host unreachable). HTTP error
  // responses from primary host stand as honest answers, no retry.
  function api(path, options) {
    return apiOnce(API, path, options).catch(function (err) {
      if (err && err.status) throw err;
      if (!API_FALLBACK || API_FALLBACK === API) throw err;
      return apiOnce(API_FALLBACK, path, options);
    });
  }

  function pad(n) { return String(n).padStart(4, '0'); }
  function shortHash(h) { return h ? h.slice(0, 6) + '...' + h.slice(-4) : ''; }
  function fmtTime(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    return isNaN(d) ? iso : d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function rowHtml(e) {
    var label = e.status === 'revealed' ? 'Revealed' : e.status === 'pending' ? 'Pending' : 'Sealed';
    var lore = e.status === 'revealed' && e.lore
      ? '<div class="reg-lore">&ldquo;' + esc(e.lore) + '&rdquo;</div>' : '';
    return '<div class="reg-row">' +
      '<div class="reg-num">N&ordm; ' + pad(e.number) + '</div>' +
      '<div class="reg-hash" title="' + esc(e.hash) + '">' + esc(shortHash(e.hash)) + '</div>' +
      '<div><span class="pill ' + esc(e.status) + '">' + label + '</span></div>' +
      '<div class="reg-time">' + esc(fmtTime(e.sealed_at || e.created_at)) + '</div>' +
      lore + '</div>';
  }

  // Live status line plus specimen card number, used on home and seal pages.
  var statusCache = null;
  function loadStatus() {
    return api('/api/status').then(function (s) { statusCache = s; return s; });
  }
  function paintStatus(s) {
    $$('[data-live-status]').forEach(function (el) {
      el.textContent = s.sealed + ' / 2,222 sealed · ' + s.revealed + ' revealed · ' +
        (s.next_number ? 'next N\u00ba ' + pad(s.next_number) : 'supply exhausted');
    });
    $$('[data-next-number]').forEach(function (el) {
      el.textContent = s.next_number ? 'N\u00ba ' + pad(s.next_number) : 'Full';
    });
    $$('[data-sealing-note]').forEach(function (el) { el.textContent = s.sealing_note; });
  }
  function paintStatusOffline() {
    $$('[data-live-status]').forEach(function (el) {
      el.textContent = 'Registry API unreachable right now. Counts load live once API responds.';
    });
  }

  var page = document.body.getAttribute('data-page');

  if (page === 'home') {
    loadStatus().then(paintStatus).catch(paintStatusOffline);
    var preview = $('#registryPreview');
    if (preview) {
      api('/api/registry?limit=5&offset=0').then(function (r) {
        if (!r.entries.length) {
          preview.innerHTML = '<div class="empty-box">No sealed lore yet. N&ordm; 0001 waits for a first agent.</div>';
          return;
        }
        preview.innerHTML = r.entries.map(rowHtml).join('');
      }).catch(function () {
        preview.innerHTML = '<div class="empty-box">Registry API unreachable right now. Entries load live once API responds. No sample rows shown.</div>';
      });
    }
  }

  if (page === 'registry') {
    var list = $('#registryList');
    var moreBtn = $('#loadMore');
    var offset = 0;
    var total = 0;
    function loadPage() {
      moreBtn.disabled = true;
      moreBtn.textContent = 'Loading...';
      return api('/api/registry?limit=50&offset=' + offset).then(function (r) {
        total = r.total_sealed;
        if (offset === 0 && !r.entries.length) {
          list.innerHTML = '<div class="empty-box">No sealed lore yet. N&ordm; 0001 waits for a first agent.</div>';
        } else {
          if (offset === 0) list.innerHTML = '';
          list.insertAdjacentHTML('beforeend', r.entries.map(rowHtml).join(''));
        }
        offset += r.entries.length;
        var done = offset >= total;
        moreBtn.classList.toggle('hidden', done);
        moreBtn.disabled = false;
        moreBtn.textContent = 'Load more entries';
        $('#registryCount').textContent = total + ' sealed · showing ' + Math.min(offset, total);
      }).catch(function () {
        list.innerHTML = '<div class="empty-box">Registry API unreachable right now. Entries load live once API responds. No sample rows shown.</div>';
        moreBtn.classList.add('hidden');
        $('#registryCount').textContent = 'Count unavailable while API is unreachable.';
      });
    }
    moreBtn.addEventListener('click', loadPage);
    loadPage();
    loadStatus().then(paintStatus).catch(paintStatusOffline);

    var lookupForm = $('#lookupForm');
    lookupForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var n = $('#lookupNumber').value;
      var out = $('#lookupResult');
      out.classList.remove('hidden');
      out.innerHTML = 'Checking number ' + esc(n) + '...';
      api('/api/lore/' + encodeURIComponent(n)).then(function (r) {
        if (!r.found) {
          out.innerHTML = 'N&ordm; ' + pad(Number(n)) + ' is unclaimed or a reservation expired.';
          return;
        }
        out.innerHTML = rowHtml(r) +
          '<p class="small">Full hash: <span class="mono">' + esc(r.hash) + '</span></p>';
      }).catch(function (err) {
        out.innerHTML = '<span class="red">' + esc(err.message) + '</span>';
      });
    });
  }

  function sha256Hex(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return b.toString(16).padStart(2, '0');
      }).join('');
    });
  }
  function loreHash(lore, salt) { return sha256Hex('shadowlore:v1:' + salt + ':' + lore); }

  if (page === 'seal') {
    var banner = $('#sealBanner');
    var submitBtn = $('#prepareBtn');
    loadStatus().then(function (s) {
      paintStatus(s);
      if (!s.sealing_open) {
        banner.className = 'banner banner-warn';
        banner.textContent = s.sealing_note + ' Form stays visible for review; prepare stays disabled until sealing opens.';
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sealing paused';
      } else {
        banner.className = 'banner banner-ok';
        banner.textContent = 'Sealing open. Next number: N\u00ba ' + pad(s.next_number) +
          '. Amount due: ' + s.next_price.amount_zec + ' ZEC plus network fee.';
      }
    }).catch(function () {
      paintStatusOffline();
      banner.className = 'banner banner-error';
      banner.textContent = 'Registry API unreachable right now, so sealing cannot start from browser. MCP lane also needs API. Try again once API responds.';
      submitBtn.disabled = true;
      submitBtn.textContent = 'API unreachable';
    });

    $('#genSalt').addEventListener('click', function () {
      var bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      $('#salt').value = Array.prototype.map.call(bytes, function (b) {
        return b.toString(16).padStart(2, '0');
      }).join('');
      updateHashPreview();
    });

    function updateHashPreview() {
      var lore = $('#lore').value;
      var salt = $('#salt').value;
      var out = $('#hashPreview');
      if (!lore || salt.length < 8) {
        out.textContent = 'Hash preview appears after lore plus salt (8+ characters) are entered.';
        return;
      }
      loreHash(lore, salt).then(function (h) { out.textContent = h; });
    }
    $('#lore').addEventListener('input', updateHashPreview);
    $('#salt').addEventListener('input', updateHashPreview);

    var pollTimer = null;
    $('#sealForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var address = $('#address').value.trim();
      var lore = $('#lore').value;
      var salt = $('#salt').value;
      var result = $('#sealResult');
      if (!lore || lore.length > 280) { alert('Lore must be 1 to 280 characters.'); return; }
      if (salt.length < 8) { alert('Salt must be at least 8 characters. Generate one or write a longer salt.'); return; }
      submitBtn.disabled = true;
      submitBtn.textContent = 'Preparing...';
      loreHash(lore, salt).then(function (hash) {
        return api('/api/prepare', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ address: address, hash: hash }),
        });
      }).then(function (r) {
        result.classList.remove('hidden');
        result.innerHTML =
          '<h3>Reservation held: N&ordm; ' + pad(r.number) + '</h3>' +
          '<dl>' +
          '<dt>Amount due</dt><dd>' + esc(r.amount_due_zec) + ' ZEC plus network fee</dd>' +
          '<dt>Mint price</dt><dd>' + esc(r.mint_price_zec) + ' ZEC (' + esc(r.price_band) + ' band)</dd>' +
          '<dt>Pay to</dt><dd>' + esc(r.pay_to) + '</dd>' +
          '<dt>Memo</dt><dd>' + esc(r.memo) + '</dd>' +
          '<dt>Hash</dt><dd>' + esc(r.hash) + '</dd>' +
          '<dt>Expires</dt><dd>' + esc(fmtTime(r.expires_at)) + '</dd>' +
          '<dt>Status</dt><dd id="pollStatus">pending payment confirmation</dd>' +
          '</dl>' +
          '<p>' + esc(r.next_step) + ' ' + esc(r.network_fee_note) + '</p>' +
          '<p style="display:flex;gap:12px;flex-wrap:wrap">' +
          '<a class="btn btn-red" href="' + esc(r.payment_uri) + '">Open in Zcash wallet</a>' +
          '<button type="button" class="btn" id="copyUri">Copy payment URI</button></p>' +
          '<p class="small">Save lore plus salt now. Reveal later needs exact lore and exact salt. ' +
          'Losing either one means lore stays sealed forever.</p>';
        $('#copyUri').addEventListener('click', function () {
          navigator.clipboard.writeText(r.payment_uri).then(function () {
            $('#copyUri').textContent = 'Copied';
          });
        });
        submitBtn.textContent = 'Reservation held';
        pollTimer = setInterval(function () {
          api('/api/lore/' + r.number).then(function (s) {
            var el = $('#pollStatus');
            if (!el) { clearInterval(pollTimer); return; }
            if (s.found && (s.status === 'sealed' || s.status === 'revealed')) {
              el.textContent = s.status + ' at ' + fmtTime(s.sealed_at);
              clearInterval(pollTimer);
            } else if (!s.found) {
              el.textContent = 'reservation expired; prepare again for a new number';
              clearInterval(pollTimer);
            }
          }).catch(function () { /* keep polling quietly */ });
        }, 15000);
      }).catch(function (err) {
        result.classList.remove('hidden');
        result.innerHTML = '<h3 class="red">Prepare failed</h3><p>' + esc(err.message) + '</p>';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Prepare seal';
      });
    });
  }

  if (page === 'reveal') {
    loadStatus().then(paintStatus).catch(paintStatusOffline);
    $('#revealForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var btn = $('#revealBtn');
      var result = $('#revealResult');
      btn.disabled = true;
      btn.textContent = 'Verifying hash...';
      api('/api/reveal', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          number: Number($('#revealNumber').value),
          lore: $('#revealLore').value,
          salt: $('#revealSalt').value,
        }),
      }).then(function (r) {
        result.classList.remove('hidden');
        result.innerHTML = '<h3>Revealed: N&ordm; ' + pad(r.number) + '</h3>' +
          '<p class="reg-lore">&ldquo;' + esc(r.lore) + '&rdquo;</p>' +
          '<p class="small">Hash verified against sealed record. Reveal time: ' + esc(fmtTime(r.revealed_at)) +
          '. <a href="/registry">View public registry</a></p>';
        btn.textContent = 'Revealed';
      }).catch(function (err) {
        result.classList.remove('hidden');
        result.innerHTML = '<h3 class="red">Reveal failed</h3><p>' + esc(err.message) + '</p>';
        btn.disabled = false;
        btn.textContent = 'Reveal lore';
      });
    });
  }
})();

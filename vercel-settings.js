(() => {
  'use strict';

  // Central contact policy: one canonical Telegram account, one canonical HTTPS WhatsApp link.
  const CANONICAL_TELEGRAM = 'https://t.me/smokweedx';
  const CANONICAL_WHATSAPP = 'https://wa.me/33757753687';
  const canonicalTelegram = (value) => {
    try {
      const url = new URL(String(value || '').trim().replace(/^http:\/\//i, 'https://'));
      const allowed = ['t.me', 'www.t.me', 'telegram.me', 'www.telegram.me'];
      if (url.protocol !== 'https:' || !allowed.includes(url.hostname.toLowerCase())) return '';
      const handle = url.pathname.split('/').filter(Boolean)[0] || '';
      return /^smokweedx$/i.test(handle) || /^smokwecok$/i.test(handle) ? CANONICAL_TELEGRAM : '';
    } catch {
      return '';
    }
  };
  const canonicalWhatsApp = (value) => {
    try {
      if (!value) return '';
      const url = new URL(String(value).trim().replace(/^http:\/\//i, 'https://'));
      const allowed = ['wa.me', 'www.wa.me', 'api.whatsapp.com', 'www.api.whatsapp.com'];
      if (url.protocol !== 'https:' || !allowed.includes(url.hostname.toLowerCase())) return '';
      const digits = decodeURIComponent(url.pathname).replace(/\D/g, '');
      // 33757753687 is the complete central number; 3357753687 is the legacy truncated value.
      return ['33757753687', '3357753687'].includes(digits) ? CANONICAL_WHATSAPP : '';
    } catch {
      return '';
    }
  };


  const isValidUrl = (value, hosts) => {
    try {
      const url = new URL(value);
      return ['https:', 'http:'].includes(url.protocol) && hosts.includes(url.hostname.toLowerCase());
    } catch {
      return false;
    }
  };

  if (['localhost', '127.0.0.1'].includes(window.location.hostname)) return;

  fetch('/api/public-settings', {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
    .then((response) => {
      if (!response.ok) throw new Error(`Contact settings request failed (${response.status}).`);
      return response.json();
    })
    .then((settings) => {
      const telegram = canonicalTelegram(settings.telegram_url);
      const whatsapp = canonicalWhatsApp(settings.whatsapp_url);

      document.querySelectorAll('.telegram-card, .telegram-button, .contact-bubble--telegram').forEach((link) => {
        if (telegram) link.href = telegram;
      });

      document.querySelectorAll('.whatsapp-card, .whatsapp-button').forEach((link) => {
        if (whatsapp) {
          link.href = whatsapp;
          link.removeAttribute('aria-disabled');
          link.setAttribute('target', '_blank');
          link.setAttribute('rel', 'noopener noreferrer');
        } else {
          link.href = '#';
          link.setAttribute('aria-disabled', 'true');
          link.removeAttribute('target');
          link.removeAttribute('rel');
        }
      });

      document.querySelectorAll('.contact-bubble--whatsapp').forEach((link) => {
        if (link.tagName === 'A' && whatsapp) {
          link.href = whatsapp;
          link.classList.remove('is-unavailable');
          link.removeAttribute('aria-disabled');
          link.setAttribute('target', '_blank');
          link.setAttribute('rel', 'noopener noreferrer');
        } else if (link.tagName !== 'A' && whatsapp) {
          const replacement = document.createElement('a');
          replacement.className = 'contact-bubble contact-bubble--whatsapp';
          replacement.href = whatsapp;
          replacement.target = '_blank';
          replacement.rel = 'noopener noreferrer';
          replacement.setAttribute('aria-label', link.getAttribute('aria-label') || 'WhatsApp');
          replacement.setAttribute('title', link.getAttribute('title') || 'WhatsApp');
          replacement.innerHTML = link.innerHTML;
          link.replaceWith(replacement);
        }
      });

      document.querySelectorAll('footer a').forEach((link) => {
        if (/telegram/i.test(link.textContent) && telegram) link.href = telegram;
        if (/whatsapp/i.test(link.textContent)) {
          link.href = whatsapp || '#';
          if (whatsapp) {
            link.removeAttribute('aria-disabled');
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
          } else {
            link.setAttribute('aria-disabled', 'true');
            link.removeAttribute('target');
            link.removeAttribute('rel');
          }
        }
      });
    })
    .catch((error) => {
      console.error('Unable to load this site’s public contact settings.', error);
    });
})();

(() => {
  'use strict';

  if (window.__keezLocalPickerLoaded || /^\/admin(?:\/|$)/.test(window.location.pathname)) return;
  window.__keezLocalPickerLoaded = true;

  const STORAGE_KEY = 'keez_local_city_id_v1';
  const init = () => {
    if (!document.body || document.querySelector('[data-keez-loc]')) return;

    const language = String(document.documentElement.lang || navigator.language || 'en').toLowerCase().split('-')[0];
    const text = language === 'fr'
      ? {
          choose: 'Choisir ma ville', title: 'Choisir ma ville', close: 'Fermer',
          locate: 'Utiliser ma position', search: 'Rechercher une ville…',
          noResult: 'Aucune ville trouvée.', nearest: 'Ville la plus proche :',
          chosen: 'Ma ville', privacy: 'Votre position reste dans ce navigateur.',
          locating: 'Recherche de votre position…', unsupported: 'La géolocalisation n’est pas disponible dans ce navigateur.',
          denied: 'Accès à votre position refusé. Vous pouvez choisir une ville manuellement.',
          unavailable: 'Votre position est momentanément indisponible. Choisissez une ville manuellement.',
          timeout: 'La recherche de position a expiré. Choisissez une ville manuellement.',
          loading: 'Chargement des villes…', loadError: 'Les villes ne sont pas disponibles pour le moment.',
        }
      : {
          choose: 'Choose my city', title: 'Choose my city', close: 'Close',
          locate: 'Use my location', search: 'Search for a city…',
          noResult: 'No city found.', nearest: 'Nearest city:',
          chosen: 'My city', privacy: 'Your location stays in this browser.',
          locating: 'Finding your location…', unsupported: 'Geolocation is not available in this browser.',
          denied: 'Location access was denied. You can choose a city manually.',
          unavailable: 'Your location is temporarily unavailable. Choose a city manually.',
          timeout: 'Location lookup timed out. Choose a city manually.',
          loading: 'Loading cities…', loadError: 'Cities are not available right now.',
        };
    const numberFormat = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
    const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const haversineKm = (lat1, lon1, lat2, lon2) => {
      const rad = Math.PI / 180;
      const p1 = lat1 * rad;
      const p2 = lat2 * rad;
      const dp = (lat2 - lat1) * rad;
      const dl = (lon2 - lon1) * rad;
      const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
      return 6371.0088 * 2 * Math.asin(Math.sqrt(a));
    };

    const style = document.createElement('style');
    style.textContent = `
      .kloc{position:fixed;left:16px;bottom:16px;z-index:2147483000;font:14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a}
      .kloc *{box-sizing:border-box}
      .kloc-toggle{max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;border-radius:999px;padding:10px 14px;background:#166534;color:#fff;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 6px 20px rgba(15,23,42,.25)}
      .kloc-toggle:focus-visible,.kloc-close:focus-visible,.kloc-locate:focus-visible,.kloc-item:focus-visible,.kloc-search:focus-visible{outline:3px solid #facc15;outline-offset:2px}
      .kloc-panel{position:absolute;left:0;bottom:calc(100% + 10px);width:min(340px,calc(100vw - 32px));max-height:min(70vh,520px);display:flex;flex-direction:column;padding:14px;border:1px solid #cbd5e1;border-radius:16px;background:#fff;color:#0f172a;box-shadow:0 14px 40px rgba(15,23,42,.24)}
      .kloc-panel[hidden]{display:none}
      .kloc-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .kloc-title{font-size:16px;font-weight:700;margin:0}
      .kloc-close{border:0;background:transparent;color:#334155;font-size:22px;line-height:1;padding:4px 8px;border-radius:8px;cursor:pointer}
      .kloc-locate{width:100%;margin:10px 0 8px;padding:10px;border:1px solid #86efac;border-radius:10px;background:#dcfce7;color:#14532d;font:inherit;font-weight:700;cursor:pointer}
      .kloc-locate:disabled{opacity:.65;cursor:wait}
      .kloc-status{font-size:12px;line-height:1.4;color:#475569;margin:0 0 8px;overflow-wrap:anywhere}
      .kloc-status:empty{display:none}
      .kloc-search{width:100%;padding:9px 10px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#0f172a;font:inherit}
      .kloc-list{list-style:none;margin:8px 0 0;padding:0;flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:4px}
      .kloc-item{width:100%;text-align:left;padding:9px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;color:#0f172a;font:inherit;cursor:pointer}
      .kloc-item:hover{background:#ecfdf5;border-color:#86efac}
      .kloc-item[aria-current="true"]{background:#dcfce7;border-color:#22c55e;font-weight:700}
      .kloc-empty{font-size:13px;color:#64748b;padding:8px 0}
      .kloc-privacy{font-size:11px;line-height:1.4;color:#64748b;margin:8px 0 0}
      @media(max-width:480px){.kloc{left:12px;bottom:12px}.kloc-toggle{font-size:13px;padding:9px 12px}}
    `;
    document.head.appendChild(style);

    const root = document.createElement('div');
    root.className = 'kloc';
    root.setAttribute('data-keez-loc', '');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'kloc-toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'kloc-panel');
    const panel = document.createElement('section');
    panel.id = 'kloc-panel';
    panel.className = 'kloc-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', text.title);
    panel.hidden = true;
    const head = document.createElement('div');
    head.className = 'kloc-head';
    const title = document.createElement('h2');
    title.className = 'kloc-title';
    title.textContent = text.title;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'kloc-close';
    close.setAttribute('aria-label', text.close);
    close.textContent = '×';
    head.append(title, close);
    const locate = document.createElement('button');
    locate.type = 'button';
    locate.className = 'kloc-locate';
    locate.textContent = text.locate;
    locate.disabled = true;
    const status = document.createElement('p');
    status.className = 'kloc-status';
    status.setAttribute('aria-live', 'polite');
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'kloc-search';
    search.placeholder = text.search;
    search.setAttribute('aria-label', text.search);
    search.autocomplete = 'off';
    const list = document.createElement('ul');
    list.className = 'kloc-list';
    const privacy = document.createElement('p');
    privacy.className = 'kloc-privacy';
    privacy.textContent = text.privacy;
    panel.append(head, locate, status, search, list, privacy);
    root.append(toggle, panel);
    document.body.appendChild(root);

    let rows = null;
    let loading = null;
    let chosen = null;
    const loadRows = () => {
      if (rows) return Promise.resolve(rows);
      if (!loading) {
        loading = fetch('/api/localities', { headers: { Accept: 'application/json' } })
          .then((response) => {
            if (!response.ok) throw new Error(`Locality request failed (${response.status}).`);
            return response.json();
          })
          .then((payload) => {
            const received = Array.isArray(payload?.localities) ? payload.localities : [];
            if (!received.length) throw new Error('No locality available.');
            rows = received;
            try {
              const stored = window.localStorage.getItem(STORAGE_KEY);
              if (stored) chosen = rows.find((row) => String(row.geoname_id) === stored) || null;
            } catch {
              // Storage may be disabled; manual and device-only geolocation still work.
            }
            toggle.textContent = chosen ? `${text.chosen} : ${chosen.city}` : text.choose;
            locate.disabled = false;
            status.textContent = '';
            return rows;
          })
          .catch(() => {
            loading = null;
            locate.disabled = true;
            status.textContent = text.loadError;
            renderList();
            return null;
          });
      }
      return loading;
    };
    window.__keezLocalPickerLoaded = true;
    const remember = (row) => {
      chosen = row;
      try { window.localStorage.setItem(STORAGE_KEY, String(row.geoname_id)); } catch { /* optional preference */ }
      toggle.textContent = `${text.chosen} : ${row.city}`;
    };
    toggle.textContent = text.choose;

    const renderList = () => {
      if (!rows) { list.replaceChildren(); return; }
      const term = normalize(search.value);
      const found = term ? rows.filter((row) => normalize(row.city).includes(term)) : rows.slice(0, 12);
      list.replaceChildren();
      if (!found.length) {
        const empty = document.createElement('li');
        empty.className = 'kloc-empty';
        empty.textContent = text.noResult;
        list.appendChild(empty);
        return;
      }
      for (const row of found) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'kloc-item';
        button.textContent = row.city;
        if (chosen && chosen.geoname_id === row.geoname_id) button.setAttribute('aria-current', 'true');
        button.addEventListener('click', () => {
          remember(row);
          status.textContent = `${text.chosen} : ${row.city}`;
          panel.hidden = true;
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        });
        item.appendChild(button);
        list.appendChild(item);
      }
    };
    const setOpen = (open) => {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        if (rows) renderList();
        else {
          status.textContent = text.loading;
          loadRows().then((loaded) => { if (loaded) renderList(); });
        }
        search.focus();
      }
    };
    toggle.addEventListener('click', () => setOpen(panel.hidden));
    close.addEventListener('click', () => { setOpen(false); toggle.focus(); });
    search.addEventListener('input', renderList);
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !panel.hidden) { setOpen(false); toggle.focus(); }
    });

    locate.addEventListener('click', () => {
      if (!navigator.geolocation) { status.textContent = text.unsupported; return; }
      locate.disabled = true;
      loadRows().then((available) => {
        if (!available) return;
        status.textContent = text.locating;
        navigator.geolocation.getCurrentPosition((position) => {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;
          let best = null;
          let bestDistance = Infinity;
          for (const row of rows) {
            if (!Number.isFinite(row.latitude) || !Number.isFinite(row.longitude)) continue;
            const distance = haversineKm(latitude, longitude, row.latitude, row.longitude);
            if (distance < bestDistance) { best = row; bestDistance = distance; }
          }
          locate.disabled = false;
          if (!best) { status.textContent = text.unavailable; return; }
          remember(best);
          status.textContent = `${text.nearest} ${best.city} (${numberFormat.format(bestDistance)} km)`;
          renderList();
        }, (error) => {
          locate.disabled = false;
          if (error.code === 1) status.textContent = text.denied;
          else if (error.code === 3) status.textContent = text.timeout;
          else status.textContent = text.unavailable;
        }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
      });
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();

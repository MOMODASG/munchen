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

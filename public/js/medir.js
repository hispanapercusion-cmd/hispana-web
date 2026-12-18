/* Hispana Percusión · medición de visitas y ventas
 *
 * 1. Guarda de dónde viene cada visitante (utm_* de los links marcados, o la red
 *    desde la que llega) y se lo pasa a los botones de compra de Polar. Polar lo
 *    guarda en cada venta: así se sabe si vino de la bio, de una publicidad, etc.
 * 2. Con permiso (aviso de cookies), carga Microsoft Clarity (mapa de calor y
 *    grabaciones), Google Analytics 4 y el píxel de Meta. Si un ID está vacío, esa
 *    herramienta no se carga.
 * 3. Avisa a Analytics y a Meta cuando alguien toca «Comprar» y, en /gracias/, la compra.
 */
(function () {
  'use strict';

  // ── IDs (públicos, no son claves secretas) ────────────────────────────────
  var CFG = {
    CLARITY_ID: 'zurtbbb89q',   // Microsoft Clarity → Settings → Overview → Project ID
    GA4_ID: 'G-6Q5YLQFGLY',       // Google Analytics → Admin → Data streams → G-XXXXXXX
    META_PIXEL_ID: '4526755920871004' // Meta → Administrador de eventos → ID del conjunto de datos
  };

  var LS = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var DIAS = 30 * 864e5;
  var lang = (document.documentElement.lang || 'es').slice(0, 2);
  var es = lang === 'es';

  // ── 1. Origen de la visita ────────────────────────────────────────────────
  var q = new URLSearchParams(location.search);
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function origenDeEstaVisita() {
    var o = {};
    KEYS.forEach(function (k) { var v = q.get(k); if (v) o[k] = v.slice(0, 100); });
    if (o.utm_source) return o;
    if (q.get('fbclid')) return { utm_source: 'meta', utm_medium: 'click' };
    var r = '';
    try { r = new URL(document.referrer).hostname; } catch (e) {}
    if (!r || r.indexOf('hispanapercusion.com') >= 0) return null;
    var redes = [['instagram', 'instagram'], ['facebook', 'facebook'], ['fb.', 'facebook'], ['tiktok', 'tiktok'],
      ['youtube', 'youtube'], ['youtu.be', 'youtube'], ['whatsapp', 'whatsapp'], ['wa.me', 'whatsapp'],
      ['patreon', 'patreon'], ['google', 'google'], ['bing', 'bing'], ['t.co', 'twitter'], ['x.com', 'twitter']];
    for (var i = 0; i < redes.length; i++) if (r.indexOf(redes[i][0]) >= 0) return { utm_source: redes[i][1], utm_medium: 'referral' };
    return { utm_source: r.replace(/^www\./, ''), utm_medium: 'referral' };
  }
  var ahora = Date.now();
  var nuevo = origenDeEstaVisita();
  var ultimo = LS.get('hp_origen');
  if (ultimo && ahora - ultimo.t > DIAS) ultimo = null;
  if (nuevo) { nuevo.t = ahora; LS.set('hp_origen', nuevo); ultimo = nuevo; }
  if (!LS.get('hp_primero') && ultimo) LS.set('hp_primero', ultimo);
  var visitante = LS.get('hp_id');
  if (!visitante) { visitante = 'v' + ahora.toString(36) + Math.random().toString(36).slice(2, 8); LS.set('hp_id', visitante); }

  // Origen que viaja a Polar: el último conocido (o «directo»).
  function origenParaCompra(lugar) {
    var o = ultimo || { utm_source: 'directo', utm_medium: 'none' };
    var p = {};
    KEYS.forEach(function (k) { if (o[k]) p[k] = o[k]; });
    // utm_content: el anuncio si vino de uno; si no, el botón de la web que tocó.
    if (!p.utm_content && lugar) p.utm_content = 'web-' + lugar;
    p.reference_id = visitante;
    return p;
  }

  // ── 2. Herramientas de medición (con permiso) ─────────────────────────────
  var cargado = false;
  function cargar() {
    if (cargado) return; cargado = true;
    if (CFG.CLARITY_ID) {
      (function (c, l, a, r, i, t, y) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
        y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
      })(window, document, 'clarity', 'script', CFG.CLARITY_ID);
      if (ultimo) window.clarity('set', 'origen', ultimo.utm_source + ' / ' + (ultimo.utm_medium || ''));
    }
    if (CFG.GA4_ID) {
      var s = document.createElement('script'); s.async = 1;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + CFG.GA4_ID; document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', CFG.GA4_ID);
    }
    if (CFG.META_PIXEL_ID) {
      (function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
        t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', CFG.META_PIXEL_ID); window.fbq('track', 'PageView');
    }
    pendientes.forEach(function (f) { f(); }); pendientes = [];
  }
  var pendientes = [];
  function evento(f) { if (cargado) f(); else pendientes.push(f); }
  var hayAlgo = CFG.CLARITY_ID || CFG.GA4_ID || CFG.META_PIXEL_ID;

  // Aviso de cookies: en Europa se pide permiso antes de medir; en el resto se mide
  // y se avisa (se puede rechazar).
  var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  var europa = /^Europe\//.test(tz) || tz === 'Atlantic/Canary';
  var permiso = LS.get('hp_cookies'); // 'si' | 'no' | null
  function aviso() {
    var d = document.createElement('div');
    d.id = 'hp-cookies';
    d.setAttribute('role', 'dialog');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:560px;margin:0 auto;' +
      'background:#171a21;color:#e8e9ee;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:14px 16px;' +
      'font:14px/1.45 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)';
    var link = '/cookies/' + (es ? '' : '?lang=en');
    d.innerHTML = (es
      ? 'Usamos cookies para entender cómo se usa la página y medir nuestras campañas (Clarity, Google Analytics y Meta). <a href="' + link + '" style="color:#FF6A47">Más info</a>'
      : 'We use cookies to understand how the site is used and to measure our campaigns (Clarity, Google Analytics and Meta). <a href="' + link + '" style="color:#FF6A47">More info</a>') +
      '<div style="display:flex;gap:8px;margin-top:10px;justify-content:flex-end">' +
      '<button type="button" data-c="no" style="background:transparent;color:#c9ccd6;border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:8px 16px;font:inherit;cursor:pointer">' + (es ? 'Rechazar' : 'Decline') + '</button>' +
      '<button type="button" data-c="si" style="background:#E84A27;color:#fff;border:0;border-radius:999px;padding:8px 18px;font:inherit;font-weight:700;cursor:pointer">' + (es ? 'Aceptar' : 'Accept') + '</button></div>';
    d.addEventListener('click', function (ev) {
      var c = ev.target.getAttribute && ev.target.getAttribute('data-c'); if (!c) return;
      LS.set('hp_cookies', c); d.remove();
      if (c === 'si') cargar(); else if (cargado) location.reload();
    });
    document.body.appendChild(d);
  }
  if (hayAlgo) {
    if (permiso === 'si') cargar();
    else if (permiso !== 'no') {
      if (!europa) cargar();
      if (document.body) aviso(); else document.addEventListener('DOMContentLoaded', aviso);
    }
  }
  window.hpCookies = function () { try { localStorage.removeItem('hp_cookies'); } catch (e) {} location.reload(); };

  // ── 3. Botones de compra ──────────────────────────────────────────────────
  function marcar(a) {
    var href = a.getAttribute('href') || '';
    if (href.indexOf('buy.polar.sh/') < 0 && href.indexOf('hispanapp.hispanapercusion.com') < 0) return;
    var lugar = (a.closest('[id]') || {}).id || '';
    var u; try { u = new URL(a.href); } catch (e) { return; }
    var p = origenParaCompra(lugar);
    Object.keys(p).forEach(function (k) { if (!u.searchParams.get(k)) u.searchParams.set(k, p[k]); });
    a.href = u.toString();
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
    var href = a.href;
    var lugar = (a.closest('[id]') || {}).id || '';
    if (href.indexOf('buy.polar.sh/') >= 0) {
      marcar(a);
      evento(function () {
        if (window.gtag) window.gtag('event', 'begin_checkout', { item_list_name: lugar, link_url: href });
        if (window.fbq) window.fbq('track', 'InitiateCheckout', { content_name: lugar || 'polar' });
      });
    } else if (href.indexOf('mpago.la') >= 0) {
      evento(function () {
        if (window.gtag) window.gtag('event', 'begin_checkout', { item_list_name: 'duna', link_url: href });
        if (window.fbq) window.fbq('track', 'InitiateCheckout', { content_name: 'duna' });
      });
    } else if (href.indexOf('wa.me') >= 0) {
      evento(function () {
        if (window.gtag) window.gtag('event', 'contacto_whatsapp', { item_list_name: lugar });
        if (window.fbq) window.fbq('track', 'Contact', { content_name: lugar || 'whatsapp' });
      });
    } else if (href.indexOf('hispanapp.hispanapercusion.com') >= 0) {
      marcar(a);
      evento(function () { if (window.gtag) window.gtag('event', 'abrir_hispanapp', { item_list_name: lugar }); });
    }
  }, true);
  // También marca los links al pasar el dedo/ratón, por si se abren en otra pestaña.
  document.addEventListener('pointerdown', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]'); if (a) marcar(a);
  }, true);

  // ── Página de gracias: registrar la compra una sola vez ──────────────────
  if (/^\/gracias\/?$/.test(location.pathname)) {
    var cid = q.get('checkout_id');
    var hechas = LS.get('hp_compras') || [];
    if (cid && hechas.indexOf(cid) < 0) {
      hechas.push(cid); LS.set('hp_compras', hechas.slice(-20));
      // Precio del método: 59,99 USD en la promo de Navidad (diciembre), 99,90 USD el resto.
      var d = new Date(), valor = d.getMonth() === 11 ? 59.99 : 99.9;
      evento(function () {
        if (window.gtag) window.gtag('event', 'purchase', { transaction_id: cid, value: valor, currency: 'USD', items: [{ item_name: 'Metodo Los Ritmos del Flamenco', item_variant: q.get('lang') || 'es' }] });
        if (window.fbq) window.fbq('track', 'Purchase', { value: valor, currency: 'USD', content_name: 'metodo' }, { eventID: cid });
      });
    }
  }
})();

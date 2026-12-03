// Link nel corpo dell'email: dove portano davvero, rispetto a quello che mostrano.
import { eIndirizzoIp, haPunycode, inUnicode, stessoDominio, dominioImitato, somiglianza, IMITATI } from './domini.js';

const ENTITA = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', egrave: 'è', eacute: 'é', agrave: 'à', ograve: 'ò', ugrave: 'ù', igrave: 'ì', euro: '€' };

export function decodificaEntita(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tutto, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : tutto;
    }
    return ENTITA[e.toLowerCase()] ?? tutto;
  });
}

const testoDaHtml = html => decodificaEntita(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Il testo leggibile di un corpo HTML, per cercare parole e indirizzi. */
export const testoLeggibile = testoDaHtml;

export const ABBREVIATORI = new Set(['bit.ly', 'tinyurl.com', 't.ly', 'goo.gl', 'ow.ly', 'is.gd', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 't.co', 'buff.ly', 'tiny.cc', 'rb.gy', 'shorte.st', 'bl.ink', 'lnkd.in', 'qrco.de', 's.id', 'v.gd', 'tiny.one', 'urlz.fr', 'x.gd', 'short.io', 'bitly.com']);

const ESTENSIONI_FILE = /^(pdf|docx?|xlsx?|pptx?|zip|rar|7z|jpe?g|png|gif|html?|exe|txt|csv|xml|eml|msg|p7m|js)$/i;

/** Il dominio che il testo di un link fa vedere, se ne mostra uno («www.banca.it», «https://banca.it/accedi»). */
export function dominioMostrato(testo) {
  const m = testo.match(/(?:https?:\/\/)?(?:[^\s/@]+@)?((?:[a-z0-9¡-￿-]+\.)+([a-z¡-￿]{2,24}))(?=[/:?#\s]|$)/i);
  if (!m || ESTENSIONI_FILE.test(m[2])) return '';
  return m[1].toLowerCase();
}

// Outlook e Google «avvolgono» i link: si guarda dentro.
function svolgi(url) {
  try {
    const u = new URL(url);
    const dentro = /safelinks\.protection\.outlook\.com$/i.test(u.hostname) ? u.searchParams.get('url')
      : /^(www\.)?google\.[a-z.]+$/i.test(u.hostname) && u.pathname === '/url' ? (u.searchParams.get('q') || u.searchParams.get('url'))
      : null;
    return dentro && /^https?:/i.test(dentro) ? dentro : url;
  } catch { return url; }
}

/** I link di un corpo HTML: { href, testo }. */
export function linkDaHtml(html) {
  const out = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
  for (const m of html.matchAll(re)) {
    const attr = m[1].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!attr) continue;
    const href = decodificaEntita((attr[1] ?? attr[2] ?? attr[3] ?? '').trim());
    out.push({ href, testo: testoDaHtml(m[2]) });
  }
  // Moduli che spediscono i dati altrove: un classico delle pagine di accesso finte allegate o nel corpo.
  for (const m of html.matchAll(/<form\b[^>]*\baction\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) out.push({ href: decodificaEntita(m[1] ?? m[2]), testo: '', modulo: true });
  return out;
}

/** I link scritti in chiaro in un testo semplice. */
export function linkDaTesto(testo) {
  return [...testo.matchAll(/\b(?:https?:\/\/|www\.)[^\s<>"'\])]+/gi)].map(m => {
    const href = m[0].replace(/[.,;:!?]+$/, '');
    return { href: /^www\./i.test(href) ? `http://${href}` : href, testo: '' };
  });
}

/**
 * Ogni link con il suo giudizio. `contesto.dominioFrom` serve a capire quando un link finge di portare al mittente stesso.
 * esito: 'pericolo', 'avviso' o 'ok'; motivi: chiavi spiegate nella pagina.
 */
export function controllaLink(elenco, contesto = {}) {
  const visti = new Map();
  for (const l of elenco) {
    const chiave = `${l.href}\u0000${l.testo}`;
    if (!visti.has(chiave)) visti.set(chiave, l);
  }
  const risultati = [];
  for (const l of visti.values()) {
    const href = l.href.trim();
    if (/^(mailto|tel|sms|cid|#)/i.test(href) || href === '' || href.startsWith('#')) continue;
    const motivi = [];
    let host = '';
    if (/^(javascript|data|vbscript|file):/i.test(href)) motivi.push('script');
    else {
      let url;
      try { url = new URL(svolgi(href)); } catch { continue; }
      if (!/^https?:$/.test(url.protocol)) continue;
      host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
      if (url.username || /^[^/]*\/\/[^/]*@/.test(href)) motivi.push('chiocciola');
      if (eIndirizzoIp(host)) motivi.push('ip');
      if (haPunycode(host)) motivi.push('punycode');
      if (ABBREVIATORI.has(host.replace(/^www\./, ''))) motivi.push('abbreviato');
      const mostrato = dominioMostrato(l.testo);
      if (mostrato && host && !stessoDominio(mostrato, host)) {
        const finto = dominioImitato(mostrato) || (contesto.dominioFrom && stessoDominio(mostrato, contesto.dominioFrom));
        motivi.push(finto ? 'mascherato' : 'diverso');
      }
      if (!dominioImitato(host)) {
        const sosia = IMITATI.flatMap(x => x.domini.map(d => [x, d])).find(([, d]) => somiglianza(host, d));
        if (sosia) motivi.push(`sosia:${sosia[0].nome}`);
      }
      if (l.modulo) motivi.push('modulo');
    }
    const gravi = ['script', 'chiocciola', 'ip', 'punycode', 'mascherato', 'modulo'];
    const esito = motivi.some(m => gravi.includes(m) || m.startsWith('sosia:')) ? 'pericolo' : motivi.length ? 'avviso' : 'ok';
    risultati.push({ href, testo: l.testo, host, hostLeggibile: host ? inUnicode(host) : '', mostrato: dominioMostrato(l.testo), motivi, esito });
  }
  const peso = { pericolo: 0, avviso: 1, ok: 2 };
  return risultati.sort((a, b) => peso[a.esito] - peso[b.esito]);
}

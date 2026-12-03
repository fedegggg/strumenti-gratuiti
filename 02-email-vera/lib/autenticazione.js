// SPF, DKIM e DMARC: si leggono i risultati scritti dal server che ha ricevuto la posta.
// Niente DNS e niente rete: mi fido del server di arrivo, e lo dico.
import { dominioDi } from './indirizzi.js';
import { stessoDominio } from './domini.js';

function dividiSegmenti(valore) {
  const parti = [];
  let corrente = '', tonde = 0, virgolette = false;
  for (const c of valore) {
    if (c === '"') virgolette = !virgolette;
    if (!virgolette && c === '(') tonde++;
    if (!virgolette && c === ')') tonde = Math.max(0, tonde - 1);
    if (c === ';' && !tonde && !virgolette) { parti.push(corrente); corrente = ''; } else corrente += c;
  }
  parti.push(corrente);
  return parti.map(p => p.trim()).filter(Boolean);
}

const senzaCommenti = s => {
  let out = '', tonde = 0;
  for (const c of s) {
    if (c === '(') tonde++;
    else if (c === ')') tonde = Math.max(0, tonde - 1);
    else if (!tonde) out += c;
  }
  return out;
};

/** Un'intestazione Authentication-Results (o ARC-Authentication-Results) in { server, metodi: [{ metodo, esito, prop, commento }] }. */
export function leggiRisultati(valore) {
  const segmenti = dividiSegmenti(valore.replace(/^\s*i=\d+\s*;/i, ''));
  let server = '';
  if (segmenti.length && !/^[a-z0-9.-]+\s*=/i.test(senzaCommenti(segmenti[0]).trim())) {
    server = senzaCommenti(segmenti.shift()).trim().split(/\s+/)[0];
  }
  const metodi = [];
  for (const seg of segmenti) {
    const pulito = senzaCommenti(seg);
    const m = pulito.match(/^\s*([a-z0-9-]+)\s*=\s*([a-z]+)/i);
    if (!m) continue;
    const prop = {};
    for (const p of pulito.matchAll(/\b([a-z]+\.[a-z0-9-]+)\s*=\s*("[^"]*"|[^\s;]+)/gi)) prop[p[1].toLowerCase()] = p[2].replace(/^"|"$/g, '');
    for (const p of pulito.matchAll(/\b(action|reason)\s*=\s*([^\s;]+)/gi)) prop[p[1].toLowerCase()] = p[2];
    const commento = (seg.match(/\(([^)]*)\)/) ?? [])[1] ?? '';
    metodi.push({ metodo: m[1].toLowerCase(), esito: m[2].toLowerCase(), prop, commento });
  }
  return { server, metodi };
}

/** Received-SPF: «Pass (mx.esempio.it: domain of ...) client-ip=...; envelope-from=a@b.it» */
export function leggiReceivedSpf(valore) {
  const m = valore.match(/^\s*([a-z]+)/i);
  if (!m) return null;
  const from = valore.match(/envelope-from=("?)([^";\s]+)\1/i)?.[2] ?? valore.match(/domain of (?:transitioning )?(?:[^\s@]+@)?([a-z0-9.-]+\.[a-z]{2,})/i)?.[1] ?? '';
  return { esito: m[1].toLowerCase(), dominio: from ? dominioDi(from) : '' };
}

const ESITI = new Set(['pass', 'fail', 'softfail', 'neutral', 'none', 'temperror', 'permerror', 'policy', 'bestguesspass', 'hardfail']);

/**
 * I risultati che contano: le prime Authentication-Results (le più vicine a chi legge),
 * completate con ARC-Authentication-Results e Received-SPF se mancano.
 */
export function risultati(intestazioni) {
  const ar = intestazioni.filter(h => h.nome === 'authentication-results').map(h => leggiRisultati(h.valore));
  const arc = intestazioni.filter(h => h.nome === 'arc-authentication-results')
    .map(h => ({ i: Number(h.valore.match(/^\s*i=(\d+)/i)?.[1] ?? 0), ...leggiRisultati(h.valore) }))
    .sort((a, b) => b.i - a.i);
  const rspf = intestazioni.filter(h => h.nome === 'received-spf').map(h => leggiReceivedSpf(h.valore)).filter(Boolean);

  let fonte = null, server = '', metodi = [];
  const utili = ar.filter(r => r.metodi.length);
  if (utili.length) {
    fonte = 'authentication-results';
    server = utili[0].server;
    metodi = utili.filter(r => r.server === server).flatMap(r => r.metodi);
  }
  if (arc.length && arc[0].metodi.length) {
    const presenti = new Set(metodi.map(x => x.metodo));
    const aggiunti = arc[0].metodi.filter(x => !presenti.has(x.metodo));
    if (aggiunti.length) { metodi = [...metodi, ...aggiunti]; fonte ??= 'arc'; server ||= arc[0].server; }
  }

  const spfAr = metodi.find(x => x.metodo === 'spf');
  let spf = null;
  if (spfAr) {
    const da = spfAr.prop['smtp.mailfrom'] || spfAr.prop['smtp.helo'] || '';
    spf = { esito: spfAr.esito, dominio: da ? dominioDi(da) : '' };
  } else if (rspf.length) {
    spf = rspf[0];
    fonte ??= 'received-spf';
  }
  if (spf && !ESITI.has(spf.esito)) spf.esito = 'none';

  const dkim = metodi.filter(x => x.metodo === 'dkim').map(x => ({
    esito: x.esito,
    dominio: (x.prop['header.d'] || (x.prop['header.i'] ? dominioDi(x.prop['header.i']) : '')).toLowerCase()
  }));

  const dm = metodi.find(x => x.metodo === 'dmarc');
  const dmarc = dm ? {
    esito: dm.esito === 'bestguesspass' ? 'pass' : dm.esito,
    dominio: (dm.prop['header.from'] || '').toLowerCase(),
    politica: (dm.commento.match(/\bp=([a-z]+)/i)?.[1] ?? '').toLowerCase(),
    azione: (dm.prop.action || '').toLowerCase()
  } : null;

  const firme = intestazioni.filter(h => h.nome === 'dkim-signature')
    .map(h => h.grezzo.replace(/\s+/g, '').match(/(?:^|;)d=([^;]+)/i)?.[1]?.toLowerCase())
    .filter(Boolean);

  return { fonte, server, spf, dkim, dmarc, firme, nessuno: !spf && !dkim.length && !dmarc };
}

/**
 * Il dominio del mittente visibile coincide con chi ha firmato (DKIM) e con chi ha spedito (SPF)?
 * «Allineato» vuol dire stesso dominio principale: mail.esempio.it e esempio.it vanno bene insieme.
 */
export function allineamento(dominioFrom, ris, returnPath = '') {
  const dkimPass = ris.dkim.filter(x => x.esito === 'pass' && x.dominio);
  const spfDominio = ris.spf?.dominio || (returnPath ? dominioDi(returnPath) : '');
  return {
    dkim: dkimPass.length ? dkimPass.some(x => stessoDominio(x.dominio, dominioFrom)) : null,
    dkimDomini: [...new Set((dkimPass.length ? dkimPass.map(x => x.dominio) : ris.firme))],
    spf: spfDominio ? stessoDominio(spfDominio, dominioFrom) : null,
    spfPassa: ris.spf?.esito === 'pass',
    spfDominio
  };
}

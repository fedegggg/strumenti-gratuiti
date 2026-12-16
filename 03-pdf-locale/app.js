// La pagina: apre i PDF, mostra le miniature, sposta, ruota, toglie, unisce e divide.
// I file restano nel browser: niente rete, niente salvataggi.
import { vuoto, aggiungiFonte, sposta, ruota, ruotaTutte, togli, togliFonte, paginePerFonte, storia } from './lib/pagine.js';
import { leggiIntervalli, ogniN, descriviGruppo, IntervalliError } from './lib/intervalli.js';
import { pagine as nPagine, file as nFile, dimensione, nomeRisultato, nomeArchivio, messaggioErrore } from './lib/testi.js';

const $ = s => document.querySelector(s);

function el(tag, classe, testo) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = testo;
  return e;
}

const ICONE = {
  ruota: '<path d="M19 12a7 7 0 11-2.1-5"/><path d="M17.5 3.5v4h-4"/>',
  togli: '<path d="M5 7h14"/><path d="M10 7V5h4v2"/><path d="M7 7l1 12h8l1-12"/>',
  chiudi: '<path d="M7 7l10 10M17 7L7 17"/>'
};

function icona(nome) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icona');
  svg.innerHTML = ICONE[nome];
  return svg;
}

// I moduli pesanti (pdf-lib e pdf.js) arrivano solo con il primo file.
let moduli = null;
async function carica() {
  if (!moduli) {
    const [pdf, anteprime] = await Promise.all([import('./lib/pdf.js'), import('./lib/anteprime.js')]);
    moduli = { pdf, anteprime };
  }
  return moduli;
}

let stato = vuoto();
const passi = storia();
const docs = new Map();        // id del file -> documento pdf-lib
const anteprime = new Map();   // id del file -> documento pdf.js (promessa)
const miniature = new Map();   // "file:indice" -> canvas con la pagina dritta
const carte = new Map();       // id della pagina -> elemento <li>
let contaFonti = 0;

const LETTERE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const fonte = id => stato.fonti.find(f => f.id === id);

// Aprire --------------------------------------------------------------------------

function mostraErrori(testi) {
  $('#errori').replaceChildren(...testi.map(t => el('li', null, t)));
}

async function occupato(si) {
  document.body.classList.toggle('occupato', si);
  $('#lettura').hidden = !si;
  if (si) await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0)));
}

async function apriFile(elenco) {
  const daAprire = [...elenco];
  if (!daAprire.length) return;
  mostraErrori([]);
  await occupato(true);
  const errori = [];
  const prima = stato;
  let aggiunti = 0;
  try {
    const { pdf, anteprime: ant } = await carica();
    for (const f of daAprire) {
      let bytes;
      try {
        bytes = new Uint8Array(await f.arrayBuffer());
        const r = await pdf.apri(bytes, f.name);
        const id = `f${++contaFonti}`;
        docs.set(id, r.doc);
        anteprime.set(id, ant.apriAnteprime(bytes).catch(e => { console.error(e); return null; }));
        stato = aggiungiFonte(stato, { id, nome: f.name, pagine: r.pagine, lettera: LETTERE[(contaFonti - 1) % LETTERE.length], byte: bytes.length });
        aggiunti++;
      } catch (e) {
        let tipo = e instanceof pdf.PdfError ? e.tipo : (e instanceof RangeError ? 'troppo' : 'rovinato');
        if (tipo === 'cifrato' && bytes) tipo = await ant.tipoProtezione(bytes);
        errori.push(messaggioErrore(tipo, f.name));
        if (!(e instanceof pdf.PdfError)) console.error(e);
      }
    }
  } catch (e) {
    console.error(e);
    errori.push('Non sono riuscito a preparare la pagina. Ricaricala e riprova.');
  } finally {
    await occupato(false);
  }
  mostraErrori(errori);
  if (aggiunti) {
    if (prima.pagine.length) passi.ricorda(prima, aggiunti === 1 ? 'File aggiunto' : 'File aggiunti');
    const eraVuoto = $('#lavoro').hidden;
    disegnaTutto();
    if (eraVuoto) {
      $('#carica').hidden = true;
      $('#lavoro').hidden = false;
      document.body.classList.add('al-lavoro');
      window.scrollTo({ top: 0 });
      $('#lavoro-titolo').focus({ preventScroll: true });
    } else {
      esito(`${aggiunti === 1 ? 'Aggiunto un file' : `Aggiunti ${aggiunti} file`}: le pagine nuove sono in fondo.`, true);
    }
  }
}

function ricomincia() {
  stato = vuoto();
  passi.svuota();
  docs.clear();
  for (const p of anteprime.values()) p.then(d => moduli.anteprime.chiudi(d)).catch(() => {});
  anteprime.clear();
  miniature.clear();
  carte.clear();
  $('#pagine').replaceChildren();
  chiudiDividi();
  esito('');
  mostraErrori([]);
  $('#lavoro').hidden = true;
  document.body.classList.remove('al-lavoro');
  $('#carica').hidden = false;
  window.scrollTo({ top: 0 });
  $('#scegli').focus();
}

// Mostrare -----------------------------------------------------------------------------

function disegnaTutto({ fuoco } = {}) {
  const tante = stato.fonti.length > 1;
  document.body.classList.toggle('piu-file', tante);

  $('#fonti').replaceChildren(...stato.fonti.map(f => {
    const li = el('li', 'fonte-file');
    li.append(el('span', 'lettera', f.lettera));
    const testo = el('span', 'fonte-testo');
    testo.append(el('span', 'fonte-nome', f.nome), el('span', 'fonte-info', infoFonte(f)));
    li.append(testo);
    const b = el('button', 'tasto');
    b.type = 'button';
    b.dataset.azione = 'togli-file';
    b.dataset.fonte = f.id;
    b.setAttribute('aria-label', `Togli tutte le pagine di ${f.nome}`);
    b.append(icona('chiudi'));
    li.append(b);
    return li;
  }));

  const ordinate = stato.pagine.map((p, i) => aggiornaCarta(p, i, tante));
  const vive = new Set(stato.pagine.map(p => p.id));
  for (const [id, li] of carte) if (!vive.has(id)) { osservatore.unobserve(li); carte.delete(id); }
  $('#pagine').replaceChildren(...ordinate);

  const n = stato.pagine.length;
  $('#conto').textContent = n ? `${nPagine(n)}${tante ? ` da ${nFile(stato.fonti.length)}` : ''}` : 'Nessuna pagina';
  $('[data-azione="scarica"]').disabled = !n;
  $('[data-azione="apri-dividi"]').disabled = n < 2;
  $('[data-azione="ruota-tutte"]').disabled = !n;
  $('[data-azione="annulla"]').disabled = !passi.lunghezza;
  if (n < 2) chiudiDividi();
  else if (!$('#dividi').hidden) anteprimaDivisione();
  $('#vuote').hidden = n > 0;

  if (fuoco) carte.get(fuoco.id)?.querySelector(fuoco.sel)?.focus({ preventScroll: false });
}

function infoFonte(f) {
  const usate = paginePerFonte(stato, f.id);
  return `${usate === f.pagine ? nPagine(f.pagine) : `${usate} pagine su ${f.pagine}`.replace(/^1 pagine/, '1 pagina')} (${dimensione(f.byte)})`;
}

function aggiornaCarta(p, i, tante) {
  let li = carte.get(p.id);
  if (!li) {
    li = creaCarta(p);
    carte.set(p.id, li);
    osservatore.observe(li);
  }
  const f = fonte(p.fonte);
  const n = i + 1;
  li.dataset.pos = i;
  li.querySelector('.numero').textContent = n;
  li.querySelector('.lettera').textContent = f.lettera;
  li.querySelector('.foglio').setAttribute('aria-label', `Pagina ${n}${tante ? `, da ${f.nome}` : ''}, pagina ${p.indice + 1} del file${p.rotazione ? `, ruotata di ${p.rotazione} gradi` : ''}. Per spostarla usa le frecce.`);
  li.querySelector('[data-azione="ruota"]').setAttribute('aria-label', `Ruota la pagina ${n}`);
  li.querySelector('[data-azione="togli"]').setAttribute('aria-label', `Togli la pagina ${n}`);
  if (li.dataset.rotazione !== String(p.rotazione)) {
    li.dataset.rotazione = p.rotazione;
    mostraMiniatura(li, p);
  }
  return li;
}

function creaCarta(p) {
  const li = el('li', 'pagina');
  li.dataset.id = p.id;
  const foglio = el('button', 'foglio');
  foglio.type = 'button';
  const carta = el('span', 'carta');
  carta.append(el('canvas', 'miniatura'));
  foglio.append(carta);
  const piede = el('div', 'piede');
  const chi = el('span', 'chi');
  chi.append(el('span', 'numero'), el('span', 'lettera'));
  piede.append(chi);
  for (const [azione, nome] of [['ruota', 'ruota'], ['togli', 'togli']]) {
    const b = el('button', 'tasto');
    b.type = 'button';
    b.dataset.azione = azione;
    b.append(icona(nome));
    piede.append(b);
  }
  li.append(foglio, piede);
  return li;
}

// Miniature: si disegnano quando la carta entra nello schermo, due alla volta.
const coda = [];
let inCorso = 0;
const osservatore = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver(voci => {
    for (const v of voci) {
      if (!v.isIntersecting) continue;
      osservatore.unobserve(v.target);
      v.target.dataset.vista = '1';
      const p = stato.pagine.find(x => x.id === v.target.dataset.id);
      if (p) mostraMiniatura(v.target, p);
    }
  }, { rootMargin: '400px 0px' })
  : { observe() {}, unobserve() {} };

function mostraMiniatura(li, p) {
  if (!li.dataset.vista) return;
  const chiave = `${p.fonte}:${p.indice}`;
  if (miniature.has(chiave)) { ruotaSuTela(li, miniature.get(chiave), p.rotazione); return; }
  li.classList.add('in-attesa');
  coda.push({ li, p, chiave });
  prossima();
}

async function prossima() {
  if (inCorso >= 2 || !coda.length) return;
  const { li, p, chiave } = coda.shift();
  inCorso++;
  try {
    if (!miniature.has(chiave)) {
      const doc = await anteprime.get(p.fonte);
      if (doc) miniature.set(chiave, await moduli.anteprime.disegna(doc, p.indice, Math.round(260 * Math.min(2, window.devicePixelRatio || 1))));
    }
    const attuale = stato.pagine.find(x => x.id === li.dataset.id);
    if (miniature.has(chiave) && attuale) ruotaSuTela(li, miniature.get(chiave), attuale.rotazione);
    else li.classList.add('senza-anteprima');
  } catch (e) {
    console.error(e);
    li.classList.add('senza-anteprima');
  } finally {
    li.classList.remove('in-attesa');
    inCorso--;
    prossima();
  }
}

function ruotaSuTela(li, sorgente, gradi) {
  const tela = li.querySelector('.miniatura');
  const storta = gradi % 180 !== 0;
  tela.width = storta ? sorgente.height : sorgente.width;
  tela.height = storta ? sorgente.width : sorgente.height;
  const ctx = tela.getContext('2d');
  ctx.save();
  ctx.translate(tela.width / 2, tela.height / 2);
  ctx.rotate(gradi * Math.PI / 180);
  ctx.drawImage(sorgente, -sorgente.width / 2, -sorgente.height / 2);
  ctx.restore();
  li.classList.add('pronta');
  li.classList.toggle('orizzontale', tela.width > tela.height);
}

function esito(testo, conAnnulla = false) {
  const p = $('#esito');
  p.replaceChildren();
  if (!testo) return;
  p.append(testo);
  if (conAnnulla && passi.lunghezza) {
    const b = el('button', 'link', 'Annulla');
    b.type = 'button';
    b.dataset.azione = 'annulla';
    p.append(' ', b);
  }
}

// Modificare ---------------------------------------------------------------------------

function cambia(nuovo, cosa, { fuoco, annullabile = true } = {}) {
  if (nuovo === stato) return;
  passi.ricorda(stato, cosa);
  stato = nuovo;
  disegnaTutto({ fuoco });
  esito(`${cosa}.`, annullabile);
}

function annulla() {
  const ultimo = passi.annulla();
  if (!ultimo) return;
  stato = ultimo.stato;
  disegnaTutto();
  esito(`Annullato: ${ultimo.cosa.charAt(0).toLowerCase()}${ultimo.cosa.slice(1)}.`);
}

function posizione(nodo) {
  return Number(nodo.closest('.pagina').dataset.pos);
}

function spostaConTastiera(e) {
  const foglio = e.target.closest('.foglio');
  if (!foglio) return;
  const da = posizione(foglio);
  const n = stato.pagine.length;
  const colonne = Math.max(1, Math.round($('#pagine').clientWidth / foglio.closest('.pagina').offsetWidth));
  const verso = { ArrowLeft: da - 1, ArrowRight: da + 1, ArrowUp: da - colonne, ArrowDown: da + colonne, Home: 0, End: n - 1 }[e.key];
  if (verso == null) return;
  e.preventDefault();
  const a = Math.max(0, Math.min(n - 1, verso));
  if (a === da) return;
  const id = stato.pagine[da].id;
  cambia(sposta(stato, da, a), `Pagina ${da + 1} spostata in posizione ${a + 1}`, { fuoco: { id, sel: '.foglio' } });
}

// Trascinare le pagine: subito con il mouse, con una pressione lunga sul telefono.
let presa = null;

function iniziaPresa(e) {
  const foglio = e.target.closest('.foglio');
  if (!foglio || e.button > 0 || stato.pagine.length < 2) return;
  const li = foglio.closest('.pagina');
  presa = { li, id: li.dataset.id, x: e.clientX, y: e.clientY, tocco: e.pointerType !== 'mouse', attiva: false, timer: null, puntatore: e.pointerId };
  if (presa.tocco) presa.timer = setTimeout(() => { if (presa) attivaPresa(presa.x, presa.y); }, 350);
}

function attivaPresa(x, y) {
  const { li } = presa;
  presa.attiva = true;
  const r = li.getBoundingClientRect();
  presa.dx = x - r.left;
  presa.dy = y - r.top;
  const fantasma = li.cloneNode(true);
  const tela = li.querySelector('.miniatura');
  fantasma.querySelector('.miniatura').getContext('2d')?.drawImage(tela, 0, 0);
  fantasma.classList.add('fantasma');
  fantasma.style.width = `${r.width}px`;
  fantasma.setAttribute('aria-hidden', 'true');
  document.body.append(fantasma);
  presa.fantasma = fantasma;
  li.classList.add('in-volo');
  document.body.classList.add('trascina');
  muoviFantasma(x, y);
  if (navigator.vibrate && presa.tocco) navigator.vibrate(10);
}

function muoviFantasma(x, y) {
  presa.fantasma.style.transform = `translate(${x - presa.dx}px, ${y - presa.dy}px) rotate(-2deg)`;
  presa.ultimo = { x, y };
}

function muoviPresa(e) {
  if (!presa || e.pointerId !== presa.puntatore) return;
  const dist = Math.hypot(e.clientX - presa.x, e.clientY - presa.y);
  if (!presa.attiva) {
    if (presa.tocco) { if (dist > 10) annullaPresa(); return; }
    if (dist < 6) return;
    attivaPresa(presa.x, presa.y);
  }
  e.preventDefault();
  muoviFantasma(e.clientX, e.clientY);
  collocaSotto(e.clientX, e.clientY);
  scorriSeAlBordo();
}

// La carta presa si sposta nell'elenco mentre la trascini: l'ordine si vede prima di lasciarla.
function collocaSotto(x, y) {
  const lista = $('#pagine');
  let sotto = null;
  for (const li of lista.children) {
    if (li === presa.li) continue;
    const r = li.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { sotto = { li, r }; break; }
  }
  if (!sotto) return;
  const dopo = x > sotto.r.left + sotto.r.width / 2;
  const rif = dopo ? sotto.li.nextSibling : sotto.li;
  if (rif !== presa.li && rif !== presa.li.nextSibling) lista.insertBefore(presa.li, rif);
}

function scorriSeAlBordo() {
  if (presa.scorre) return;
  const passo = () => {
    if (!presa?.attiva) return;
    const y = presa.ultimo.y;
    const bordo = 72;
    const v = y < bordo ? -(bordo - y) / 4 : y > window.innerHeight - bordo ? (y - window.innerHeight + bordo) / 4 : 0;
    if (!v) { presa.scorre = false; return; }
    window.scrollBy(0, v);
    collocaSotto(presa.ultimo.x, presa.ultimo.y);
    requestAnimationFrame(passo);
  };
  presa.scorre = true;
  requestAnimationFrame(passo);
}

function finePresa(e) {
  if (!presa || (e && e.pointerId !== presa.puntatore)) return;
  clearTimeout(presa.timer);
  if (presa.attiva) {
    const { li, id } = presa;
    const da = stato.pagine.findIndex(p => p.id === id);
    const a = [...$('#pagine').children].indexOf(li);
    pulisciPresa();
    if (a >= 0 && a !== da) cambia(sposta(stato, da, a), `Pagina ${da + 1} spostata in posizione ${a + 1}`);
    else disegnaTutto();
    presa = null;
    return;
  }
  presa = null;
}

function annullaPresa() {
  if (!presa) return;
  clearTimeout(presa.timer);
  if (presa.attiva) { pulisciPresa(); disegnaTutto(); }
  presa = null;
}

function pulisciPresa() {
  presa.fantasma?.remove();
  presa.li.classList.remove('in-volo');
  document.body.classList.remove('trascina');
}

// Scaricare ---------------------------------------------------------------------------

function scarica(bytes, nome, tipo) {
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  const a = el('a');
  a.href = url;
  a.download = nome;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function lavora(bottone, testo, fn) {
  const prima = bottone.textContent;
  bottone.disabled = true;
  bottone.setAttribute('aria-busy', 'true');
  bottone.textContent = testo;
  await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0)));
  try {
    await fn();
  } catch (e) {
    console.error(e);
    esito('Qualcosa è andato storto mentre preparavo il file. Riprova; se succede ancora, prova con meno pagine alla volta.');
  } finally {
    bottone.textContent = prima;
    bottone.removeAttribute('aria-busy');
    bottone.disabled = false;
  }
}

async function scaricaTutto(bottone) {
  await lavora(bottone, 'Sto preparando il PDF…', async () => {
    const unica = stato.fonti.length === 1 ? stato.fonti[0].id : null;
    const bytes = await moduli.pdf.componi(docs, stato.pagine, { metadatiDa: unica });
    const nome = nomeRisultato(stato.fonti);
    scarica(bytes, nome, 'application/pdf');
    esito(`Scaricato «${nome}»: ${nPagine(stato.pagine.length)}, ${dimensione(bytes.length)}.`);
  });
}

// Dividere -----------------------------------------------------------------------------

function modo() {
  return document.querySelector('input[name="modo"]:checked').value;
}

function gruppiScelti() {
  const n = stato.pagine.length;
  try {
    if (modo() === 'una') return { gruppi: ogniN(1, n) };
    if (modo() === 'ogni') return { gruppi: ogniN($('#ogni').value, n) };
    return { gruppi: leggiIntervalli($('#gruppi').value, n) };
  } catch (e) {
    if (e instanceof IntervalliError) return { errore: e.message };
    throw e;
  }
}

function anteprimaDivisione() {
  $('#gruppi-campo').hidden = modo() !== 'gruppi';
  const r = gruppiScelti();
  const riga = $('#anteprima-divisione');
  const bottone = $('[data-azione="scarica-parti"]');
  riga.classList.toggle('sbagliata', Boolean(r.errore));
  if (r.errore) {
    riga.textContent = modo() === 'gruppi' && !$('#gruppi').value.trim() ? 'Scrivi i gruppi di pagine, per esempio 1-3, 5, 8-12.' : r.errore;
    if (modo() === 'gruppi' && !$('#gruppi').value.trim()) riga.classList.remove('sbagliata');
    bottone.disabled = true;
    bottone.textContent = 'Scarica i file';
    return;
  }
  const g = r.gruppi;
  const descritti = g.length > 8 ? [...g.slice(0, 6).map(descriviGruppo), '…', descriviGruppo(g.at(-1))] : g.map(descriviGruppo);
  riga.textContent = g.length === 1 ? `Esce un file solo, con ${g[0].length === 1 ? 'la pagina' : 'le pagine'} ${descriviGruppo(g[0])}.` : `Escono ${g.length} file: ${descritti.join(', ').replace(', …,', ' …')}.`;
  bottone.disabled = false;
  bottone.textContent = g.length === 1 ? 'Scarica il PDF' : `Scarica ${g.length} file in uno zip`;
}

function apriDividi() {
  const sez = $('#dividi');
  sez.hidden = false;
  $('[data-azione="apri-dividi"]').setAttribute('aria-expanded', 'true');
  anteprimaDivisione();
  sez.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('#dividi-titolo').focus({ preventScroll: true });
}

function chiudiDividi() {
  $('#dividi').hidden = true;
  $('[data-azione="apri-dividi"]').setAttribute('aria-expanded', 'false');
}

async function scaricaParti(bottone) {
  const r = gruppiScelti();
  if (r.errore) { anteprimaDivisione(); return; }
  const nome = stato.fonti[0].nome;
  const molti = r.gruppi.length > 1;
  await lavora(bottone, molti ? `Sto preparando ${r.gruppi.length} file…` : 'Sto preparando il PDF…', async () => {
    const parti = await moduli.pdf.dividi(docs, stato.pagine, r.gruppi, nome);
    if (!molti) {
      scarica(parti[0].bytes, parti[0].nome, 'application/pdf');
      esito(`Scaricato «${parti[0].nome}»: ${nPagine(parti[0].pagine)}.`);
      return;
    }
    const zip = moduli.pdf.impacchetta(parti);
    const nomeZip = nomeArchivio(nome);
    scarica(zip, nomeZip, 'application/zip');
    esito(`Scaricato «${nomeZip}»: ${parti.length} PDF, ${dimensione(zip.length)}.`);
  });
  if (!bottone.disabled) anteprimaDivisione();
}

// Eventi -------------------------------------------------------------------------------

async function caricaEsempi(bottone) {
  bottone.setAttribute('aria-busy', 'true');
  try {
    const { esempi } = await import('./lib/esempio.js');
    const file = (await esempi()).map(e => new File([e.bytes], e.nome, { type: 'application/pdf' }));
    await apriFile(file);
  } finally {
    bottone.removeAttribute('aria-busy');
  }
}

function collega() {
  $('#scegli').addEventListener('change', e => { apriFile(e.target.files).finally(() => { e.target.value = ''; }); });
  $('#aggiungi').addEventListener('change', e => { apriFile(e.target.files).finally(() => { e.target.value = ''; }); });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-azione]');
    if (!b || b.disabled) return;
    const azione = b.dataset.azione;
    if (azione === 'esempio') caricaEsempi(b);
    else if (azione === 'ruota') {
      const i = posizione(b);
      cambia(ruota(stato, i, 90), `Pagina ${i + 1} ruotata`, { fuoco: { id: stato.pagine[i].id, sel: '[data-azione="ruota"]' } });
    } else if (azione === 'togli') {
      const i = posizione(b);
      const vicina = stato.pagine[i + 1] ?? stato.pagine[i - 1];
      cambia(togli(stato, i), `Pagina ${i + 1} tolta`, { fuoco: vicina ? { id: vicina.id, sel: '[data-azione="togli"]' } : null });
    } else if (azione === 'togli-file') {
      const f = fonte(b.dataset.fonte);
      cambia(togliFonte(stato, f.id), `Tolte le pagine di «${f.nome}»`);
    } else if (azione === 'ruota-tutte') cambia(ruotaTutte(stato, 90), 'Tutte le pagine ruotate');
    else if (azione === 'annulla') annulla();
    else if (azione === 'ricomincia') ricomincia();
    else if (azione === 'scarica') scaricaTutto(b);
    else if (azione === 'apri-dividi') ($('#dividi').hidden ? apriDividi() : chiudiDividi());
    else if (azione === 'chiudi-dividi') { chiudiDividi(); $('[data-azione="apri-dividi"]').focus(); }
    else if (azione === 'scarica-parti') scaricaParti(b);
  });

  $('#pagine').addEventListener('keydown', spostaConTastiera);
  $('#pagine').addEventListener('pointerdown', iniziaPresa);
  $('#pagine').addEventListener('contextmenu', e => { if (e.target.closest('.foglio')) e.preventDefault(); });
  document.addEventListener('pointermove', muoviPresa, { passive: false });
  document.addEventListener('pointerup', finePresa);
  document.addEventListener('pointercancel', annullaPresa);
  // Durante la presa il dito sposta la pagina, non la pagina web.
  document.addEventListener('touchmove', e => { if (presa?.attiva) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && presa?.attiva) annullaPresa(); });

  $('#dividi').addEventListener('input', anteprimaDivisione);
  $('#ogni').addEventListener('focus', () => { document.querySelector('input[name="modo"][value="ogni"]').checked = true; anteprimaDivisione(); });
  $('#gruppi').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); scaricaParti($('[data-azione="scarica-parti"]')); } });

  // Trascinare i file su tutta la pagina
  let dentro = 0;
  const conFile = e => [...(e.dataTransfer?.types ?? [])].includes('Files');
  const chiudi = () => { dentro = 0; $('#rilascia').hidden = true; document.body.classList.remove('sopra'); };
  document.addEventListener('dragenter', e => { if (!conFile(e)) return; e.preventDefault(); dentro++; $('#rilascia').hidden = false; document.body.classList.add('sopra'); });
  document.addEventListener('dragover', e => { if (conFile(e)) e.preventDefault(); });
  document.addEventListener('dragleave', e => { if (conFile(e) && --dentro <= 0) chiudi(); });
  document.addEventListener('drop', e => {
    if (!conFile(e)) return;
    e.preventDefault();
    chiudi();
    apriFile(e.dataTransfer.files);
  });
}

if (typeof document !== 'undefined') collega();

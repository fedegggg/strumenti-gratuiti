// La pagina: legge il file, mostra cosa è cambiato, scarica il file pulito. Niente esce dal browser.
import { leggiFile, leggiTesto, FileError } from './lib/leggi.js';
import { pulisci, TIPI } from './lib/pulisci.js';
import { creaXlsx, creaCsv, nomeUscita, motivo } from './lib/esporta.js';
import { riassunto, sintesiColonna } from './lib/testi.js';
import { ESEMPIO, ESEMPIO_NOME } from './lib/esempio.js';

const MAX_ANTEPRIMA = 200;
const $ = s => document.querySelector(s);

const stato = { nome: '', fogli: [], foglio: 0, tipi: {}, titoli: 'auto', doppioni: true, controlli: true, solo: false, r: null, scelta: null };

function el(tag, classe, testo) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = testo;
  return e;
}

const prossimoFrame = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0)));

// Caricare -------------------------------------------------------------------

function errore(testo) {
  $('#errore').textContent = testo;
}

async function occupato(si) {
  $('#carica').classList.toggle('occupato', si);
  $('#lettura').hidden = !si;
  if (si) await prossimoFrame();
}

async function caricaFile(file) {
  if (!file) return;
  errore('');
  await occupato(true);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { fogli } = leggiFile(bytes, file.name);
    avvia(file.name, fogli);
  } catch (e) {
    errore(e instanceof FileError ? e.message : `Non sono riuscito a leggere «${file.name}». Se è un file Excel, aprilo, salvalo di nuovo e riprova.`);
    if (!(e instanceof FileError)) console.error(e);
  } finally {
    await occupato(false);
    $('#scegli').value = '';
  }
}

function avvia(nome, fogli) {
  const pieno = fogli.findIndex(f => f.righe.some(r => r.some(v => v !== '' && v != null)));
  if (pieno < 0) { errore(`«${nome}» non ha celle piene: non c'è niente da pulire.`); return; }
  Object.assign(stato, { nome, fogli, foglio: pieno, tipi: {}, titoli: 'auto', solo: false, scelta: null });
  $('#solo-problemi').checked = false;
  esegui();
  $('#carica').hidden = true;
  const ris = $('#risultato');
  ris.hidden = false;
  ris.classList.remove('appare');
  void ris.offsetWidth;
  ris.classList.add('appare');
  window.scrollTo({ top: 0 });
  $('#risultato-titolo').focus({ preventScroll: true });
}

function ricomincia() {
  Object.assign(stato, { nome: '', fogli: [], r: null, scelta: null });
  $('#risultato').hidden = true;
  $('#carica').hidden = false;
  $('#incollato').value = '';
  errore('');
  window.scrollTo({ top: 0 });
  $('.scegli').focus();
}

// Pulire e mostrare ----------------------------------------------------------

function esegui() {
  const righe = stato.fogli[stato.foglio].righe;
  stato.r = pulisci(righe, { titoli: stato.titoli, doppioni: stato.doppioni, tipi: stato.tipi });
  stato.scelta = null;
  mostra();
}

function mostra() {
  const r = stato.r;
  $('#risultato-titolo').textContent = stato.nome;
  $('#risultato-titolo').tabIndex = -1;

  const scelta = $('#scelta-foglio');
  scelta.hidden = stato.fogli.length < 2;
  const sel = $('#foglio');
  sel.replaceChildren(...stato.fogli.map((f, i) => { const o = el('option', null, f.nome); o.value = i; return o; }));
  sel.value = String(stato.foglio);

  const parti = riassunto(r).map(p => {
    const s = el('span', null, p);
    if (/da controllare/.test(p)) s.className = 'rosso';
    if (/ripetut/.test(p)) s.className = 'giallo';
    return s;
  });
  $('#stato').replaceChildren(...parti);

  $('#opz-titoli').checked = r.conTitoli;
  $('#opz-doppioni').checked = stato.doppioni;
  $('#opz-controlli').checked = stato.controlli;
  $('#opz-controlli').closest('label').hidden = r.problemi + r.avvisi === 0;

  mostraColonne();
  mostraTabella();
}

function mostraColonne() {
  const tpl = $('#tpl-colonna');
  const voci = stato.r.colonne.map(col => {
    const li = tpl.content.firstElementChild.cloneNode(true);
    const id = `tipo-${col.indice}`;
    const nome = li.querySelector('.colonna-nome');
    nome.textContent = col.nome;
    nome.htmlFor = id;
    const sel = li.querySelector('.colonna-tipo');
    sel.id = id;
    sel.dataset.indice = col.indice;
    sel.replaceChildren(...Object.entries(TIPI).map(([k, v]) => { const o = el('option', null, v); o.value = k; return o; }));
    sel.value = col.tipo;
    li.querySelector('.colonna-sintesi').textContent = sintesiColonna(col);
    return li;
  });
  $('#colonne').replaceChildren(...voci);
}

const segnata = c => c.problema || c.avviso;

function mostraTabella() {
  const r = stato.r;
  const testa = el('tr');
  testa.append(el('th', null, 'Riga'), ...r.intestazioni.map(t => { const th = el('th', null, t); th.scope = 'col'; return th; }));
  testa.firstChild.scope = 'col';
  $('#tabella thead').replaceChildren(testa);

  const scelte = stato.solo ? r.righe.filter(x => x.celle.some(segnata)) : r.righe;
  const mostrate = scelte.slice(0, MAX_ANTEPRIMA);
  const righe = mostrate.map(riga => {
    const tr = el('tr');
    tr.append(el('td', null, String(riga.numero)));
    riga.celle.forEach((c, j) => {
      const td = el('td');
      if (c.t === 'n') td.className = 'num';
      const classe = c.problema ? 'problema' : c.avviso ? 'avviso' : c.prima !== undefined ? 'sistemata' : '';
      if (classe) {
        const b = el('button', `cella ${classe}`, c.mostra || ' ');
        b.type = 'button';
        b.dataset.riga = riga.numero;
        b.dataset.colonna = j;
        b.title = motivo(c, r.colonne[j].tipo);
        b.setAttribute('aria-pressed', 'false');
        td.append(b);
      } else {
        td.append(el('span', c.mostra ? null : 'vuota', c.mostra));
      }
      tr.append(td);
    });
    return tr;
  });
  $('#tabella tbody').replaceChildren(...righe);

  $('#nessuna').hidden = !(stato.solo && scelte.length === 0);
  $('.tab-scorri').hidden = stato.solo && scelte.length === 0;
  const limite = $('#limite');
  limite.hidden = scelte.length <= MAX_ANTEPRIMA;
  limite.textContent = `Qui vedi le prime ${MAX_ANTEPRIMA} righe su ${scelte.length.toLocaleString('it-IT')}: nel file scaricato ci sono tutte.`;
  chiudiDettaglio();
}

function apriDettaglio(b) {
  const r = stato.r;
  const riga = r.righe.find(x => x.numero === Number(b.dataset.riga));
  const j = Number(b.dataset.colonna);
  const c = riga.celle[j];
  $('#tabella').querySelectorAll('.cella[aria-pressed="true"]').forEach(x => x.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', 'true');
  const box = $('#dettaglio');
  box.querySelector('.dettaglio-dove').textContent = `Riga ${riga.numero}, ${r.intestazioni[j]}`;
  const cosa = box.querySelector('.dettaglio-cosa');
  const parti = [];
  if (c.prima !== undefined) {
    const qp = el('q', null, c.prima || '(vuota)');
    const qd = el('q', null, c.mostra || '(vuota)');
    parti.push('Era ', qp, ', ora è ', qd, '. ');
  } else {
    parti.push(el('q', null, c.mostra), '. ');
  }
  const perche = motivo(c, r.colonne[j].tipo);
  const frase = el('span', c.problema ? 'rosso' : c.avviso ? 'giallo' : null, perche.charAt(0).toUpperCase() + perche.slice(1) + '.');
  parti.push(frase);
  cosa.replaceChildren(...parti);
  box.hidden = false;
}

function chiudiDettaglio() {
  $('#dettaglio').hidden = true;
  $('#tabella').querySelectorAll('.cella[aria-pressed="true"]').forEach(x => x.setAttribute('aria-pressed', 'false'));
}

// Scaricare ------------------------------------------------------------------

async function scarica(bottone, tipo) {
  bottone.setAttribute('aria-busy', 'true');
  bottone.disabled = true;
  await prossimoFrame();
  try {
    const opzioni = { colonnaControlli: stato.controlli };
    const contenuto = tipo === 'xlsx' ? creaXlsx(stato.r, opzioni) : creaCsv(stato.r, opzioni);
    const blob = new Blob([contenuto], { type: tipo === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = el('a');
    a.href = url;
    a.download = nomeUscita(stato.nome, tipo);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) {
    console.error(e);
    errore('Non sono riuscito a creare il file. Riprova; se succede ancora, scarica in CSV.');
  } finally {
    bottone.removeAttribute('aria-busy');
    bottone.disabled = false;
  }
}

// Eventi ---------------------------------------------------------------------

function collega() {
  $('#scegli').addEventListener('change', e => caricaFile(e.target.files[0]));

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-azione], .cella');
    if (!b) return;
    if (b.classList.contains('cella')) { b.getAttribute('aria-pressed') === 'true' ? chiudiDettaglio() : apriDettaglio(b); return; }
    const azione = b.dataset.azione;
    if (azione === 'esempio') avvia(ESEMPIO_NOME, [{ nome: 'Soci', righe: ESEMPIO }]);
    if (azione === 'incolla') {
      const testo = $('#incollato').value;
      if (!testo.trim()) { errore('Prima incolla le celle copiate da Excel nel riquadro.'); $('#incollato').focus(); return; }
      errore('');
      avvia('Celle incollate', [{ nome: 'Celle incollate', righe: leggiTesto(testo) }]);
    }
    if (azione === 'ricomincia') ricomincia();
    if (azione === 'xlsx' || azione === 'csv') scarica(b, azione);
    if (azione === 'chiudi-dettaglio') chiudiDettaglio();
  });

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#dettaglio').hidden) chiudiDettaglio(); });

  $('#foglio').addEventListener('change', e => { stato.foglio = Number(e.target.value); stato.tipi = {}; stato.titoli = 'auto'; esegui(); });
  $('#colonne').addEventListener('change', e => {
    const sel = e.target.closest('.colonna-tipo');
    if (!sel) return;
    stato.tipi[sel.dataset.indice] = sel.value;
    esegui();
    $(`#tipo-${sel.dataset.indice}`)?.focus();
  });
  $('#opz-titoli').addEventListener('change', e => { stato.titoli = e.target.checked; stato.tipi = {}; esegui(); });
  $('#opz-doppioni').addEventListener('change', e => { stato.doppioni = e.target.checked; esegui(); });
  $('#opz-controlli').addEventListener('change', e => { stato.controlli = e.target.checked; });
  $('#solo-problemi').addEventListener('change', e => { stato.solo = e.target.checked; mostraTabella(); });

  // Trascinare un file su tutta la pagina
  let dentro = 0;
  const conFile = e => [...(e.dataTransfer?.types ?? [])].includes('Files');
  document.addEventListener('dragenter', e => { if (!conFile(e)) return; e.preventDefault(); dentro++; $('#rilascia').hidden = false; $('#carica').classList.add('sopra'); });
  document.addEventListener('dragover', e => { if (conFile(e)) e.preventDefault(); });
  document.addEventListener('dragleave', () => { if (--dentro <= 0) { dentro = 0; $('#rilascia').hidden = true; $('#carica').classList.remove('sopra'); } });
  document.addEventListener('drop', e => {
    if (!conFile(e)) return;
    e.preventDefault();
    dentro = 0;
    $('#rilascia').hidden = true;
    $('#carica').classList.remove('sopra');
    caricaFile(e.dataTransfer.files[0]);
  });
}

if (typeof document !== 'undefined') collega();

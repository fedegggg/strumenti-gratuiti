// La pagina: legge l'email, mostra verdetto e prove. Niente esce dal browser.
// Tutto il testo dell'email entra nella pagina con textContent: mai come HTML.
import { analizza, controllaFile, EmailError, VERDETTI } from './lib/analizza.js';
import { ESEMPI } from './lib/esempi.js';
import { motivoLink, motivoAllegato, dataOra, ora, attesa, dimensione, ESITI, VOCI_SERVER, esitoVoce } from './lib/testi.js';

const $ = s => document.querySelector(s);

function el(tag, classe, testo) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = testo;
  return e;
}

const prossimoFrame = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0)));

// Segni disegnati, uno per esito: stesso tratto ovunque.
const SEGNI = {
  ok: '<path d="M6.5 12.5l3.5 3.5 7.5-8"/>',
  avviso: '<path d="M12 4.5l8.5 15h-17z"/><path d="M12 10.5v4"/><path d="M12 17.2v.1"/>',
  pericolo: '<circle cx="12" cy="12" r="8.5"/><path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4"/>',
  manca: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 7.8v.1"/>'
};
const SEGNO_VERDETTO = { truffa: 'pericolo', sospetta: 'avviso', affidabile: 'ok', incompleta: 'manca' };

function segno(esito, dimensione = 20) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', dimensione);
  svg.setAttribute('height', dimensione);
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('segno', `segno-${esito}`);
  svg.innerHTML = SEGNI[esito];
  return svg;
}

// Leggere ------------------------------------------------------------------------

function errore(testo) {
  $('#errore').textContent = testo;
}

async function occupato(si, bottone) {
  $('#carica').classList.toggle('occupato', si);
  $('#lettura').hidden = !si;
  if (bottone) {
    bottone.disabled = si;
    si ? bottone.setAttribute('aria-busy', 'true') : bottone.removeAttribute('aria-busy');
  }
  if (si) await prossimoFrame();
}

async function controlla(input, bottone) {
  errore('');
  await occupato(true, bottone);
  try {
    mostra(analizza(input));
  } catch (e) {
    errore(e instanceof EmailError ? e.message : "Non sono riuscito a leggere quest'email. Prova a copiare di nuovo le intestazioni, tutte, dall'inizio.");
    if (!(e instanceof EmailError)) console.error(e);
  } finally {
    await occupato(false, bottone);
  }
}

async function caricaFile(file) {
  if (!file) return;
  errore('');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    controllaFile(bytes, file.name);
    await controlla(bytes);
  } catch (e) {
    errore(e instanceof EmailError ? e.message : `Non sono riuscito a leggere «${file.name}».`);
  } finally {
    $('#scegli').value = '';
  }
}

function ricomincia() {
  $('#risultato').hidden = true;
  $('#carica').hidden = false;
  errore('');
  window.scrollTo({ top: 0 });
  $('#incollato').focus();
}

// Mostrare ------------------------------------------------------------------------

function mostra(r) {
  const v = VERDETTI[r.verdetto];
  const box = $('#verdetto');
  box.dataset.esito = r.verdetto;
  box.querySelector('.verdetto-segno').replaceChildren(segno(SEGNO_VERDETTO[r.verdetto], 40));
  $('#verdetto-titolo').textContent = v.titolo;
  $('#verdetto-frase').textContent = r.verdetto === 'affidabile' ? `Arriva davvero da ${r.mittente.dominioLeggibile} e non ho trovato trucchi.` : v.frase;
  $('#verdetto-consiglio').replaceChildren(el('strong', null, 'Cosa fare: '), v.consiglio);

  mostraMittente(r.mittente);
  $('#prove').replaceChildren(...r.prove.map(voceProva));
  mostraLink(r.link);
  mostraAllegati(r.allegati);
  mostraPercorso(r.percorso);

  $('#carica').hidden = true;
  const ris = $('#risultato');
  ris.hidden = false;
  ris.classList.remove('appare');
  void ris.offsetWidth;
  ris.classList.add('appare');
  window.scrollTo({ top: 0 });
  $('#verdetto-titolo').focus({ preventScroll: true });
}

function mostraMittente(m) {
  const righe = [
    ['Da', m.nome ? `${m.nome} <${m.email}>` : m.email],
    ['Risposte a', m.risposta.join(', ')],
    ['A', m.destinatari.join(', ')],
    ['Oggetto', m.oggetto],
    ['Data', Number.isNaN(Date.parse(m.data)) ? m.data : dataOra(Date.parse(m.data))],
    ['Firmata da', m.firmatoDa.join(', ')],
    ['Controlli di', m.server]
  ].filter(([, v]) => v);
  const nodi = righe.flatMap(([k, v]) => {
    const div = el('div');
    div.append(el('dt', null, k), el('dd', null, v));
    return div;
  });
  $('#mittente').replaceChildren(...nodi);
}

function voceProva(p) {
  const li = el('li', `prova prova-${p.esito}`);
  const testa = el('div', 'prova-testa');
  const titolo = el('h3', 'prova-titolo');
  titolo.append(el('span', 'vh', `${ESITI[p.esito]}: `), p.titolo);
  testa.append(segno(p.esito), titolo);
  li.append(testa, el('p', 'prova-testo', p.testo));
  if (p.voci) {
    const ul = el('ul', 'voci');
    ul.setAttribute('aria-label', 'Risultati dei controlli');
    for (const v of p.voci) {
      const e = esitoVoce(v.esito);
      const voce = el('li', `voce voce-${e}`);
      voce.append(segno(e, 16), el('span', 'voce-nome', v.nome), el('span', 'voce-esito', VOCI_SERVER[v.esito] ?? v.esito));
      ul.append(voce);
    }
    li.append(ul);
  }
  if (p.tecnico?.length) {
    const d = el('details', 'tecnico');
    d.append(el('summary', null, 'Dettagli tecnici'));
    const pre = el('ul', 'tecnico-righe');
    pre.append(...p.tecnico.map(t => el('li', null, t)));
    d.append(pre);
    li.append(d);
  }
  return li;
}

function mostraLink(link) {
  $('#blocco-link').hidden = !link.length;
  $('#link-titolo').textContent = link.length === 1 ? 'Il link nel testo' : `I ${link.length} link nel testo`;
  $('#link').replaceChildren(...link.map(l => {
    const li = el('li', `voce-elenco elenco-${l.esito}`);
    li.append(segno(l.esito));
    const corpo = el('div', 'elenco-corpo');
    if (l.testo) corpo.append(el('p', 'elenco-titolo', `«${l.testo.length > 90 ? `${l.testo.slice(0, 90)}…` : l.testo}»`));
    const dest = el('p', 'indirizzo');
    dest.append(el('span', 'muted', 'porta a '), el('span', 'indirizzo-host', l.hostLeggibile || l.href.slice(0, 60)));
    corpo.append(dest);
    for (const m of l.motivi) corpo.append(el('p', 'motivo', motivoLink(m, l)));
    const intero = el('p', 'indirizzo-intero', l.href.length > 300 ? `${l.href.slice(0, 300)}…` : l.href);
    corpo.append(intero);
    li.append(corpo);
    return li;
  }));
}

function mostraAllegati(allegati) {
  $('#blocco-allegati').hidden = !allegati.length;
  $('#allegati').replaceChildren(...allegati.map(a => {
    const li = el('li', `voce-elenco elenco-${a.esito}`);
    li.append(segno(a.esito));
    const corpo = el('div', 'elenco-corpo');
    corpo.append(el('p', 'elenco-titolo nome-file', a.nome));
    corpo.append(el('p', 'muted piccolo', [a.tipo, dimensione(a.byte)].filter(Boolean).join(', ')));
    for (const m of a.motivi) corpo.append(el('p', 'motivo', motivoAllegato(m, a)));
    li.append(corpo);
    return li;
  }));
}

function mostraPercorso({ passi, durata }) {
  $('#blocco-percorso').hidden = !passi.length;
  const primo = passi.find(p => p.quando != null);
  let nota = passi.length === 1 ? 'Un solo passaggio' : `${passi.length} passaggi`;
  if (durata != null && primo) nota += ` in ${attesa(durata)}, il ${dataOra(primo.quando)}`;
  $('#percorso-nota').textContent = `${nota}. I primi passaggi li scrive chi spedisce, quindi possono essere inventati: contano di più gli ultimi.`;
  $('#percorso').replaceChildren(...passi.map(p => {
    const li = el('li', 'passo');
    li.append(el('span', 'passo-ora', p.quando != null ? ora(p.quando) : 'senza ora'));
    const corpo = el('div', 'passo-corpo');
    const da = p.nomeVero && p.nomeVero !== p.da ? `${p.da} (${p.nomeVero})` : p.da;
    const riga = el('p', 'passo-riga');
    if (da) riga.append(el('span', 'muted', 'da '), el('span', 'host', da), ' ');
    riga.append(el('span', 'muted', da ? 'a ' : 'arriva a '), el('span', 'host', p.verso || 'server senza nome'));
    corpo.append(riga);
    const dettagli = [p.ip ? `IP ${p.ip}` : '', p.attesa != null ? `dopo ${attesa(p.attesa)}` : ''].filter(Boolean).join(', ');
    if (dettagli) corpo.append(el('p', 'muted piccolo', dettagli));
    li.append(corpo);
    return li;
  }));
}

// Eventi --------------------------------------------------------------------------

function collega() {
  $('#scegli').addEventListener('change', e => caricaFile(e.target.files[0]));

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-azione], [data-esempio]');
    if (!b) return;
    if (b.dataset.esempio) {
      const es = ESEMPI.find(x => x.chiave === b.dataset.esempio);
      $('#incollato').value = es.testo;
      controlla(es.testo, b);
      return;
    }
    if (b.dataset.azione === 'controlla') {
      const testo = $('#incollato').value;
      if (!testo.trim()) { errore("Prima incolla le intestazioni dell'email nel riquadro."); $('#incollato').focus(); return; }
      controlla(testo, b);
    }
    if (b.dataset.azione === 'ricomincia') ricomincia();
  });

  // Trascinare un file su tutta la pagina
  let dentro = 0;
  const conFile = e => [...(e.dataTransfer?.types ?? [])].includes('Files');
  const chiudi = () => { dentro = 0; $('#rilascia').hidden = true; $('#carica').classList.remove('sopra'); };
  document.addEventListener('dragenter', e => { if (!conFile(e)) return; e.preventDefault(); dentro++; $('#rilascia').hidden = false; $('#carica').classList.add('sopra'); });
  document.addEventListener('dragover', e => { if (conFile(e)) e.preventDefault(); });
  document.addEventListener('dragleave', () => { if (--dentro <= 0) chiudi(); });
  document.addEventListener('drop', e => {
    if (!conFile(e)) return;
    e.preventDefault();
    chiudi();
    caricaFile(e.dataTransfer.files[0]);
  });
}

if (typeof document !== 'undefined') collega();

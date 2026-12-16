// L'elenco delle pagine come lo vede chi usa la pagina: da quale file vengono, in che
// ordine stanno, di quanto sono girate. Funzioni pure: ogni modifica restituisce un
// elenco nuovo, così «Annulla» deve solo ricordare quello di prima.

let contatore = 0;
const nuovoId = () => `p${++contatore}`;

export const vuoto = () => ({ fonti: [], pagine: [] });

// fonte: { id, nome, pagine: numero di pagine }
export function aggiungiFonte(stato, fonte) {
  const nuove = Array.from({ length: fonte.pagine }, (_, indice) => ({ id: nuovoId(), fonte: fonte.id, indice, rotazione: 0 }));
  return { fonti: [...stato.fonti, fonte], pagine: [...stato.pagine, ...nuove] };
}

export function sposta(stato, da, a) {
  const n = stato.pagine.length;
  if (da === a || da < 0 || da >= n) return stato;
  const pagine = [...stato.pagine];
  const [p] = pagine.splice(da, 1);
  pagine.splice(Math.max(0, Math.min(a, n - 1)), 0, p);
  return { ...stato, pagine };
}

const gira = (r, delta) => (((r + delta) % 360) + 360) % 360;

export function ruota(stato, pos, delta = 90) {
  return { ...stato, pagine: stato.pagine.map((p, i) => (i === pos ? { ...p, rotazione: gira(p.rotazione, delta) } : p)) };
}

export function ruotaTutte(stato, delta = 90) {
  return { ...stato, pagine: stato.pagine.map(p => ({ ...p, rotazione: gira(p.rotazione, delta) })) };
}

export function togli(stato, pos) {
  return pulisciFonti({ ...stato, pagine: stato.pagine.filter((_, i) => i !== pos) });
}

export function togliFonte(stato, idFonte) {
  return pulisciFonti({ ...stato, pagine: stato.pagine.filter(p => p.fonte !== idFonte) });
}

// Un file di cui non resta nessuna pagina esce dall'elenco dei file.
function pulisciFonti(stato) {
  const usate = new Set(stato.pagine.map(p => p.fonte));
  return { ...stato, fonti: stato.fonti.filter(f => usate.has(f.id)) };
}

export function paginePerFonte(stato, idFonte) {
  return stato.pagine.filter(p => p.fonte === idFonte).length;
}

export function modificato(stato) {
  if (stato.fonti.length !== 1) return stato.fonti.length > 1;
  const f = stato.fonti[0];
  return stato.pagine.length !== f.pagine || stato.pagine.some((p, i) => p.indice !== i || p.rotazione !== 0);
}

// Annulla: una pila di elenchi precedenti, con la descrizione di cosa si è fatto.
export function storia() {
  const pila = [];
  return {
    ricorda(stato, cosa) { pila.push({ stato, cosa }); if (pila.length > 50) pila.shift(); },
    annulla() { return pila.pop() ?? null; },
    get ultima() { return pila.at(-1)?.cosa ?? null; },
    svuota() { pila.length = 0; },
    get lunghezza() { return pila.length; }
  };
}

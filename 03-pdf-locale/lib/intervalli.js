// Intervalli di pagine scritti a mano: «1-3, 5, 8-» diventa [[1,2,3],[5],[8,...,fine]].
// Ogni pezzo separato da virgola diventa un file. I numeri sono le posizioni che si
// vedono sulle miniature, da 1 in su.

export class IntervalliError extends Error {}

const TRATTINI = /[‐-―−]/g;

export function leggiIntervalli(testo, totale) {
  const pulito = String(testo ?? '').replace(TRATTINI, '-').trim();
  if (!pulito) throw new IntervalliError('Scrivi quali pagine vuoi, per esempio 1-3, 5.');
  // «1 - 3» e «1-3» sono la stessa cosa; virgole, punti e virgola e spazi separano i pezzi.
  const pezzi = pulito.replace(/\s*-\s*/g, '-').split(/[\s,;]+/).filter(Boolean);
  const gruppi = [];
  for (const pezzo of pezzi) {
    const m = pezzo.match(/^(\d*)(?:(-)(\d*|fine))?$/i);
    if (!m || (!m[1] && !m[3])) throw new IntervalliError(`Non capisco «${pezzo}». Scrivi i numeri delle pagine così: 1-3, 5, 8-12.`);
    const da = m[1] ? Number(m[1]) : 1;
    const a = !m[2] ? da : (m[3] && m[3].toLowerCase() !== 'fine' ? Number(m[3]) : totale);
    for (const n of [da, a]) {
      if (n < 1) throw new IntervalliError('Le pagine si contano da 1.');
      if (n > totale) throw new IntervalliError(`La pagina ${n} non c'è: ${totale === 1 ? "c'è una pagina sola" : `le pagine sono ${totale}`}.`);
    }
    if (a < da) throw new IntervalliError(`In «${pezzo}» il primo numero è più grande del secondo. Forse volevi ${a}-${da}?`);
    gruppi.push(Array.from({ length: a - da + 1 }, (_, i) => da + i));
  }
  return gruppi;
}

export function ogniN(n, totale) {
  const passo = Number(n);
  if (!Number.isInteger(passo) || passo < 1) throw new IntervalliError('Scrivi un numero intero di pagine, da 1 in su.');
  const gruppi = [];
  for (let i = 1; i <= totale; i += passo) gruppi.push(Array.from({ length: Math.min(passo, totale - i + 1) }, (_, k) => i + k));
  return gruppi;
}

// [3,4,5] -> «3-5», [7] -> «7»
export function descriviGruppo(g) {
  return g.length === 1 ? String(g[0]) : `${g[0]}-${g[g.length - 1]}`;
}

// Indirizzi email nelle intestazioni: «"Rossi, Mario" <mario@esempio.it>», «mario@esempio.it (Mario)», elenchi con la virgola.

const EMAIL = /[^\s<>()",;:@]+@[^\s<>()",;:@]+\.[^\s<>()",;:@]+/;

function dividi(valore) {
  const parti = [];
  let corrente = '', virgolette = false, angolo = 0, tonde = 0;
  for (let i = 0; i < valore.length; i++) {
    const c = valore[i];
    if (c === '"' && valore[i - 1] !== '\\') virgolette = !virgolette;
    else if (!virgolette && c === '<') angolo++;
    else if (!virgolette && c === '>') angolo = Math.max(0, angolo - 1);
    else if (!virgolette && c === '(') tonde++;
    else if (!virgolette && c === ')') tonde = Math.max(0, tonde - 1);
    if (c === ',' && !virgolette && !angolo && !tonde) { parti.push(corrente); corrente = ''; } else corrente += c;
  }
  parti.push(corrente);
  return parti.map(p => p.trim()).filter(Boolean);
}

const togliVirgolette = s => s.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/\\(.)/g, '$1').trim();

/** Un indirizzo: { nome, email, dominio }. `email` è vuota se non c'è un indirizzo valido. */
export function leggiIndirizzo(testo = '') {
  const t = testo.trim();
  const angolo = t.lastIndexOf('<');
  let nome = '', email = '';
  if (angolo >= 0 && t.indexOf('>', angolo) > angolo) {
    email = t.slice(angolo + 1, t.indexOf('>', angolo)).trim();
    nome = togliVirgolette(t.slice(0, angolo));
  } else {
    const m = t.match(EMAIL);
    email = m ? m[0] : '';
    const commento = t.match(/\(([^)]*)\)/);
    nome = commento ? commento[1].trim() : '';
  }
  email = email.replace(/^mailto:/i, '').trim();
  if (!EMAIL.test(email)) email = '';
  const dominio = email ? email.slice(email.lastIndexOf('@') + 1).toLowerCase().replace(/\.+$/, '') : '';
  return { nome, email: email.toLowerCase(), dominio };
}

/** Tutti gli indirizzi di un'intestazione (To, Cc). */
export const leggiIndirizzi = valore => dividi(valore || '').map(leggiIndirizzo).filter(x => x.email);

/** Gli indirizzi email scritti dentro un testo qualsiasi (per esempio il nome mostrato). */
export const indirizziNelTesto = testo => [...(testo || '').matchAll(new RegExp(EMAIL.source, 'g'))].map(m => m[0].toLowerCase().replace(/[.)]+$/, ''));

export const dominioDi = email => (email.includes('@') ? email.slice(email.lastIndexOf('@') + 1) : email).toLowerCase().replace(/[>\s]+$/, '').replace(/\.+$/, '');

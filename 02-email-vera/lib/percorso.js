// Il percorso dell'email: le intestazioni Received, dalla prima all'ultima.
// Ogni server aggiunge la sua riga in cima: per leggerle in ordine si parte dal fondo.

function senzaCommenti(s) {
  return s.replace(/\([^()]*\)/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Una riga Received in { da, ip, verso, protocollo, quando (ms dal 1970 o null) }. */
export function leggiReceived(valore) {
  const i = valore.lastIndexOf(';');
  const parte = i >= 0 ? valore.slice(0, i) : valore;
  const dataTesto = i >= 0 ? valore.slice(i + 1).trim() : '';
  const quando = dataTesto ? Date.parse(senzaCommenti(dataTesto).replace(/\s+[A-Z]{2,5}$/, '')) : NaN;
  const da = parte.match(/\bfrom\s+([^\s;()]+)/i)?.[1] ?? '';
  const dentro = parte.match(/\bfrom\s+[^\s;()]+\s*\(([^)]*)\)/i)?.[1] ?? '';
  const nomeVero = dentro.match(/^\s*([a-z0-9-]+(?:\.[a-z0-9-]+)+)\s/i)?.[1] ?? '';
  const ip = (dentro.match(/\[(?:ipv6:)?([0-9a-f.:]+)\]/i) ?? parte.split(/\bby\b/i)[0].match(/\[(?:ipv6:)?([0-9a-f.:]+)\]/i) ?? dentro.match(/^\s*([0-9a-f]*:[0-9a-f:]+|\d{1,3}(?:\.\d{1,3}){3})\s*$/i) ?? [])[1] ?? '';
  const verso = parte.match(/\bby\s+([^\s;()]+)/i)?.[1] ?? '';
  const protocollo = parte.match(/\bwith\s+([^\s;()]+)/i)?.[1] ?? '';
  return { da, nomeVero, ip, verso, protocollo, quando: Number.isNaN(quando) ? null : quando };
}

/** I passaggi in ordine di tempo, con l'attesa tra uno e l'altro in secondi. */
export function percorso(intestazioni) {
  const passi = intestazioni.filter(h => h.nome === 'received').map(h => leggiReceived(h.valore)).reverse();
  let prima = null;
  for (const p of passi) {
    p.attesa = p.quando != null && prima != null ? Math.round((p.quando - prima) / 1000) : null;
    if (p.quando != null) prima = p.quando;
  }
  const tempi = passi.map(p => p.quando).filter(x => x != null);
  return { passi, durata: tempi.length > 1 ? Math.round((tempi.at(-1) - tempi[0]) / 1000) : null };
}

// Controlli automatici sui caroselli: node scripts/controlli.mjs
import { readFile } from 'node:fs/promises';
const ed = JSON.parse(await readFile('edizioni/ultima.json', 'utf8'));
const parole = (...t) => t.filter(Boolean).join(' ').replaceAll('**', '').split(/\s+/).filter(Boolean).length;
const errori = [];
for (const r of ed.rubriche) {
  const no = (n, msg) => errori.push(`${r.id} card ${n}: ${msg}`);
  const notizia = r.id.startsWith('news');
  if (notizia && (r.card.length < 5 || r.card.length > 7)) no('-', `${r.card.length} slide, ne servono da 5 a 7`);
  if (!r.card.some((c) => c.fonti?.length)) no('-', 'mancano le fonti');
  if (r.hashtag.length > 3) no('-', 'più di 3 hashtag');
  if (r.hashtag.some((h) => h.startsWith('#'))) no('-', 'hashtag con il cancelletto: lo aggiunge già l’app');
  if (['stima', 'voce'].includes(r.tipo_notizia) && !r.card.some((c) => /stima|voce|rumor|leak/i.test(`${c.testo} ${c.sotto}`))) no('-', 'stima o voce non dichiarata in nessuna slide');
  r.card.forEach((c, i) => {
    const n = i + 1;
    if (notizia && i === 0 && parole(c.titolo, c.sotto) > 16) no(n, 'copertina oltre 16 parole');
    if (c.tipo === 'flash') {
      if (parole(c.testo) > 30) no(n, `${parole(c.testo)} parole, massimo 30`);
      if (parole(c.titoletto) < 1 || parole(c.titoletto) > 5) no(n, 'titoletto da 5 parole al massimo');
    }
    if (c.tipo === 'testo' && parole(c.testo) > 70) no(n, 'oltre 70 parole');
    if (c.tipo === 'testo' && c.testo?.split('\n\n').length > 2) no(n, 'più di due paragrafi');
    if (c.tipo === 'scheda') {
      if (parole(c.testo) > 30) no(n, `${parole(c.testo)} parole, massimo 30`);
      if (!c.quando || !c.dove || !c.prezzo || !c.italiano) no(n, 'scheda incompleta');
    }
    if (c.tipo === 'chiusa' && parole(c.posizione, c.domanda) > 30) no(n, `chiusura di ${parole(c.posizione, c.domanda)} parole, massimo 30`);
    const testo = [c.titolo, c.sotto, c.titoletto, c.testo, c.posizione, c.domanda, ...(c.fatti || [])].filter(Boolean).join(' | ');
    if (/, e /.test(testo)) no(n, 'virgola prima di "e"');
    if (/[—–!]/.test(testo)) no(n, 'trattino lungo o punto esclamativo');
  });
}
const scelti = ed.rubriche.filter((r) => r.consigliato);
if (scelti.length > 2) errori.push(`${scelti.length} caroselli consigliati, massimo 2`);
for (const r of scelti) if (typeof r.consigliato !== 'string' || r.consigliato.length > 90) errori.push(`${r.id}: "consigliato" è il perché, 90 caratteri al massimo`);
// Calendario delle rubriche (in vigore dal 28 dicembre 2026).
if (ed.data >= '2026-12-28') {
  const { calendario } = JSON.parse(await readFile('config.json', 'utf8'));
  const giorno = new Date(ed.data + 'T12:00Z').toLocaleDateString('it-IT', { weekday: 'long', timeZone: 'UTC' });
  for (const [nome, giorni] of Object.entries(calendario)) {
    const ce = ed.rubriche.some((r) => (nome === 'Dal Frigo' ? r.testata === 'DAL FRIGO' : r.nome === nome));
    if (ce && !giorni.includes(giorno)) errori.push(`${nome} non esce di ${giorno}`);
    if (!ce && giorni.includes(giorno) && nome !== 'Made in Italy') errori.push(`manca ${nome}: esce di ${giorno}`);
  }
}
// Notizie recenti (richiesta di Luca): ogni notizia dice quando è successo il fatto.
if (ed.data >= '2026-12-28') {
  // Prima pagina e Frigo News: 3 giorni. Made in Italy: un mese. Retrogaming ("retro": true): nessun limite.
  const controlla = (dove, data, limite = 3, retro = false) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) return errori.push(`${dove}: manca data_fatto (AAAA-MM-GG)`);
    const giorni = Math.round((Date.parse(ed.data) - Date.parse(data)) / 864e5);
    if (!(giorni >= 0 && (retro || giorni <= limite))) errori.push(`${dove}: fatto del ${data}, fuori dal limite di ${limite} giorni`);
  };
  for (const r of ed.rubriche) {
    if (r.id.startsWith('news')) controlla(r.id, r.data_fatto, 3, r.retro);
    if (r.nome === 'Made in Italy') controlla(r.id, r.data_fatto, 31);
    if (r.id === 'prima' || r.nome === 'Prima pagina') r.card.forEach((c, i) => { if (c.tipo === 'piena') controlla(`${r.id} card ${i + 1}`, c.data_fatto, 3, c.retro); });
  }
}
console.log(errori.join('\n') || 'Controlli superati');
process.exit(errori.length ? 1 : 0);

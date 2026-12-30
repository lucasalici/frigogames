// Controlli automatici sui caroselli: node scripts/controlli.mjs
import { readFile } from 'node:fs/promises';
const ed = JSON.parse(await readFile('edizioni/ultima.json', 'utf8'));
const parole = (...t) => t.filter(Boolean).join(' ').replaceAll('**', '').split(/\s+/).filter(Boolean).length;
const errori = [];
const VIETATE = /(?<!\p{L})(iconic[oaieh]+|leggendari[oae]?|rivoluzionari[oae]?|imperdibil[ei])(?!\p{L})/iu;
for (const r of ed.rubriche) {
  const no = (n, msg) => errori.push(`${r.id} card ${n}: ${msg}`);
  const notizia = r.id.startsWith('news');
  // Lunghezze (Luca, 27 dicembre): Approfondimento 7, poi le Frigo News 5, 4 e 3 nell'ordine. La slide "segui" non si conta.
  // Il 27 dicembre resta fuori: Roblox era già uscito su Instagram con 6 slide.
  const massimo = notizia && [5, 4, 3][ed.rubriche.filter((x) => x.id.startsWith('news')).indexOf(r)];
  if (notizia && ed.data >= '2026-12-28' && !(r.card.length >= 3 && r.card.length <= massimo)) no('-', `${r.card.length} slide, massimo ${massimo ?? 0} (minimo 3)`);
  if (r.id === 'approfondimento') {
    if (r.testata !== 'FRIGO NEWS') no('-', 'la testatina deve essere FRIGO NEWS');
    if (r.card.length < 5 || r.card.length > 7) no('-', `${r.card.length} slide, ne servono da 5 a 7`);
    r.card.forEach((c, i) => { const lungo = (c.testo || '').replaceAll('**', '').length; if (c.tipo === 'testo' && lungo > 280) no(i + 1, `${lungo} caratteri, massimo 280`); });
  }
  // Slide = punti + 2 (regola in ISTRUZIONI.md, "Quante slide servono").
  if ((notizia || r.id === 'approfondimento') && ed.data >= '2026-12-28') {
    const ammessi = ['fatto', 'qui', 'numero', 'voce', 'antefatto', 'dubbio'], punti = Array.isArray(r.punti) ? r.punti : [];
    if (!punti.length) no('-', `manca "punti": scegli tra ${ammessi.join(', ')}`);
    else if (punti.some((x) => !ammessi.includes(x)) || new Set(punti).size !== punti.length) no('-', `"punti" sbagliati o ripetuti: ${punti.join(', ')}`);
    else if (r.card.length !== punti.length + 2) no('-', `${r.card.length} slide con ${punti.length} punti: devono essere ${punti.length + 2}`);
  }
  if (!r.card.some((c) => c.fonti?.length)) no('-', 'mancano le fonti');
  if (/(^|[^\p{L}])(noi|nostr[aoie]|abbiamo|sappiamo|siamo|vediamo)(?!\p{L})/iu.test((r.caption || '').replace(/“[^”]*”/g, ''))) no('-', 'plurale di redazione nella caption');
  if (/[—–!]/.test(r.caption || '')) no('-', 'trattino lungo o punto esclamativo nella caption');
  if (/, e /.test(r.caption || '')) no('-', 'virgola prima di "e" nella caption');
  if (VIETATE.test(r.caption || '')) no('-', `parola vietata nella caption: ${r.caption.match(VIETATE)[0]}`);
  if ((notizia || r.id === 'approfondimento') && !/^Font[ei]: /m.test(r.caption || '')) no('-', 'nella caption manca la riga "Fonte:" o "Fonti:"');
  if ((notizia || r.id === 'approfondimento') && !/Manda questa #frigonews a chi /.test(r.caption || '')) no('-', 'la caption chiude con "Manda questa #frigonews a chi…"');
  // Ogni notizia principale ha due fonti (dal 28 dicembre).
  if ((notizia || r.id === 'approfondimento') && ed.data >= '2026-12-28' && r.card.flatMap((c) => c.fonti || []).length < 2) no('-', 'servono almeno due fonti');
  if (r.hashtag.length > 3) no('-', 'più di 3 hashtag');
  if (r.hashtag.some((h) => h.startsWith('#'))) no('-', 'hashtag con il cancelletto: lo aggiunge già l’app');
  if (['stima', 'voce'].includes(r.tipo_notizia) && !r.card.some((c) => /stima|voce|rumor|leak/i.test(`${c.testo} ${c.sotto}`))) no('-', 'stima o voce non dichiarata in nessuna slide');
  r.card.forEach((c, i) => {
    const n = i + 1;
    if ((notizia || r.id === 'approfondimento') && i === 0 && parole(c.titolo, c.sotto) > 16) no(n, 'copertina oltre 16 parole');
    if (c.tipo === 'flash') {
      if (parole(c.testo) > 30) no(n, `${parole(c.testo)} parole, massimo 30`);
      if (parole(c.titoletto) < 1 || parole(c.titoletto) > 5) no(n, 'titoletto da 5 parole al massimo');
    }
    if (c.tipo === 'testo' && parole(c.testo) > 70) no(n, 'oltre 70 parole');
    if (c.tipo === 'testo' && c.testo?.split('\n\n').length > 2) no(n, 'più di due paragrafi');
    if (c.tipo === 'scheda') {
      if (parole(c.testo) > 30) no(n, `${parole(c.testo)} parole, massimo 30`);
      if (!c.quando || !c.dove) no(n, 'scheda incompleta');
      // Oltre queste misure la foto si riduce a una striscia o il testo tocca la freccia.
      if ((c.testo || '').length > 180) no(n, `scheda di ${c.testo.length} caratteri, massimo 180`);
      if ((c.dove || '').length > 60) no(n, `piattaforme: ${c.dove.length} caratteri, massimo 60 (abbrevia: PS5, Switch 2, Xbox)`);
      if (r.nome === 'Box uscite' && !/^\d{1,2}°? (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) \d{4}(,|$)/.test(c.quando || '')) no(n, 'data di lancio con giorno, mese e anno');
      if (ed.data >= '2026-12-27' && c.prezzo && !/^\d{1,3}(\.\d{3})*,\d{2} €$/.test(c.prezzo)) no(n, 'prezzo: solo se pubblicato, scritto come 19,99 €');
      if (c.italiano && c.italiano !== 'sì') no(n, 'italiano: "sì" oppure niente');
    }
    if (c.tipo === 'chiusa' && parole(c.posizione, c.domanda) > 30) no(n, `chiusura di ${parole(c.posizione, c.domanda)} parole, massimo 30`);
    const testo = [c.titolo, c.sotto, c.titoletto, c.testo, c.posizione, c.domanda, ...(c.fatti || [])].filter(Boolean).join(' | ');
    if (/, e /.test(testo)) no(n, 'virgola prima di "e"');
    if (/(^|[^\p{L}])(noi|nostr[aoie]|abbiamo|sappiamo|siamo|vediamo)(?!\p{L})/iu.test(testo.replace(/“[^”]*”/g, ''))) no(n, 'plurale di redazione: Luca scrive in prima persona singolare');
    if (/[—–!]/.test(testo)) no(n, 'trattino lungo o punto esclamativo');
    if (VIETATE.test(testo)) no(n, `parola vietata: ${testo.match(VIETATE)[0]}`);
    if ((c.testo || '').replaceAll('**', '').length > 350) no(n, `${(c.testo || '').replaceAll('**', '').length} caratteri, massimo 350`);
    // Le foto le mette Luca: nell'edizione c'è solo il segnaposto.
    if (c.foto && (c.foto.file !== 'img/segnaposto.jpg' || Object.keys(c.foto).length !== 1)) no(n, 'foto: solo {"file": "img/segnaposto.jpg"}');
  });
}
const scelti = ed.rubriche.filter((r) => r.consigliato);
if (scelti.length > 2) errori.push(`${scelti.length} caroselli consigliati, massimo 2`);
if (ed.data >= '2026-12-28' && scelti.length !== 2) errori.push(`${scelti.length} caroselli consigliati: devono essere 2`);
if (scelti.some((r) => r.interna || r.nome === 'Box uscite')) errori.push('una rubrica per uso interno non può essere tra i consigliati');
for (const r of scelti) if (typeof r.consigliato !== 'string' || r.consigliato.length > 60) errori.push(`${r.id}: "consigliato" è il perché, 60 caratteri al massimo`);
// Calendario delle rubriche (in vigore dal 28 dicembre 2026).
if (ed.data >= '2026-12-28') {
  const { calendario } = JSON.parse(await readFile('config.json', 'utf8'));
  const giorno = new Date(ed.data + 'T12:00Z').toLocaleDateString('it-IT', { weekday: 'long', timeZone: 'UTC' });
  for (const [nome, giorni] of Object.entries(calendario)) {
    const ce = ed.rubriche.some((r) => (nome === 'Dal Frigo' ? r.testata === 'DAL FRIGO' : r.nome === nome));
    if (ce && !giorni.includes(giorno)) errori.push(`${nome} non esce di ${giorno}`);
    if (!ce && giorni.includes(giorno) && nome !== 'Fatti in Italia') errori.push(`manca ${nome}: esce di ${giorno}`);
  }
}
// Notizie recenti (richiesta di Luca): ogni notizia dice quando è successo il fatto.
if (ed.data >= '2026-12-28') {
  if (!ed.rubriche.some((r) => r.id === 'approfondimento')) errori.push('manca Approfondimento: esce ogni giorno');
  // Un tema della riserva ("tema": true, TEMI.md) non ha scadenza.
  // Approfondimento e Frigo News: 3 giorni. Fatti in Italia: un mese. Retrogaming ("retro": true): nessun limite.
  const controlla = (dove, data, limite = 3, retro = false) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) return errori.push(`${dove}: manca data_fatto (AAAA-MM-GG)`);
    const giorni = Math.round((Date.parse(ed.data) - Date.parse(data)) / 864e5);
    if (!(giorni >= 0 && (retro || giorni <= limite))) errori.push(`${dove}: fatto del ${data}, fuori dal limite di ${limite} giorni`);
  };
  for (const r of ed.rubriche) {
    if ((r.id.startsWith('news') || r.id === 'approfondimento') && r.tema !== true) controlla(r.id, r.data_fatto, 3, r.retro);
    if (r.nome === 'Fatti in Italia') controlla(r.id, r.data_fatto, 31);
  }
}
console.log(errori.join('\n') || 'Controlli superati');
process.exit(errori.length ? 1 : 0);

// Frigogames: legge l'edizione (JSON) e disegna ogni card 1080x1440.
// La card che vedi è la stessa immagine che scarichi.
const W = 1080, H = 1440, M = 80;
// Corpo minimo sulla card: 52 px su 1080 sono circa 16 px sullo schermo di un telefono.
const CORPO = 52;
const $ = (s) => document.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
let frigo;

// Spaziatura dei titoli: -40 come in Canva. Si disegna lettera per lettera, così vale anche su iPhone.
const STRETTO = -0.04;
const largo = (ctx, t, sp) => ctx.measureText(t).width + sp * t.length;
function scritta(ctx, t, x, y, sp) {
  if (!sp) return ctx.fillText(t, x, y);
  for (let n = 0; n < t.length; n++) ctx.fillText(t[n], x + largo(ctx, t.slice(0, n), sp), y);
}

// Testo a capo; **così** diventa grassetto. Restituisce le righe.
// Articoli e preposizioni restano attaccati alla parola che segue: niente righe monche.
const lega = (t) => t.replace(/(?<=^|[\s*(“])(il|lo|la|i|gli|le|un|uno|una|di|a|da|in|con|su|per|tra|fra|e|o|che|non|del|dello|della|dei|degli|delle|al|allo|alla|ai|agli|alle|dal|dalla|nel|nella|sul|sulla) /giu, '$1\u00a0');
function righe(ctx, testo, size, larghezza, grassetto, stretto) {
  const sp = stretto ? STRETTO * size : 0;
  let bold = grassetto; const out = [[]]; let x = 0;
  for (const pezzo of lega(testo).split(/(\*\*|[ \t\r\n]+)/)) {
    if (!pezzo) continue;
    if (pezzo === '**') { bold = !bold; continue; }
    ctx.font = `${bold ? 700 : 400} ${size}px Poppins`;
    const w = largo(ctx, pezzo, sp);
    if (/^[ \t\r\n]+$/.test(pezzo)) { if (pezzo.includes('\n\n')) { out.push([], []); x = 0; } else if (pezzo.includes('\n')) { out.push([]); x = 0; } else if (x) { out.at(-1).push({ t: ' ', bold, w }); x += w; } continue; }
    if (x && x + w > larghezza) { out.push([]); x = 0; }
    out.at(-1).push({ t: pezzo, bold, w }); x += w;
  }
  return out;
}
// Scrive un blocco; se è troppo alto riduce il corpo fino al minimo.
function blocco(ctx, testo, { y, size = 56, altezza = 600, grassetto = false, centro = false, colore, stretto = false, evidenzia }) {
  let r = righe(ctx, testo, size, W - 2 * M, grassetto, stretto);
  const min = Math.min(size, CORPO);
  while (r.length * size * 1.3 > altezza && size > min) { size -= 2; r = righe(ctx, testo, size, W - 2 * M, grassetto, stretto); }
  ctx.fillStyle = colore; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  r.forEach((riga, i) => {
    let x = centro ? (W - riga.reduce((s, p) => s + p.w, 0)) / 2 : M;
    for (const p of riga) { ctx.font = `${p.bold ? 700 : 400} ${size}px Poppins`; ctx.fillStyle = evidenzia && p.bold ? evidenzia : colore; scritta(ctx, p.t, x, y + i * size * 1.3, stretto ? STRETTO * size : 0); x += p.w; }
  });
  return y + r.length * size * 1.3;
}
function titolo(ctx, t, y, size, colore) {
  ctx.fillStyle = colore; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  do { ctx.font = `${size}px Knewave`; size -= 2; } while (ctx.measureText(t).width > W - 2 * M);
  ctx.fillText(t, W / 2, y);
}
// ---- Impaginazione come i caroselli Instagram di Frigogames ----
const GIALLO = '#ffbd59', VERDE = '#5b8a72', ROSSO = '#ea6358';
const CON_FOTO = ['piena', 'flash', 'scheda', 'apertura', 'testo', 'lista', 'fonti'];
const testataDi = (r) => r.testata || (r.id.startsWith('news') ? 'FRIGO NEWS' : r.nome.toUpperCase());

// Mette la foto nel riquadro. fx e fy (da 0 a 1) dicono quale parte resta in vista, zoom la ingrandisce:
// li sceglie Luca con il tasto "Sposta". "intera": foto di prodotto, per intero su fondo bianco.
function metti(ctx, f, x, y, w, h) {
  const base = f.intera ? Math.min((w - 60) / f.img.width, (h - 60) / f.img.height) : Math.max(w / f.img.width, h / f.img.height);
  const k = base * (f.zoom || 1), a = f.img.width * k, b = f.img.height * k;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (f.intera) { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); }
  ctx.drawImage(f.img, x + (w - a) * (f.fx ?? 0.5), y + (h - b) * (f.fy ?? 0.5), a, b);
  ctx.restore();
  f.geo = { w, h, a, b }; // serve a "Sposta" per sapere quanto margine c'è
}
// Foto nel riquadro, con il credito in basso.
function foto(ctx, f, x, y, w, h) {
  metti(ctx, f, x, y, w, h);
  if (!f.credito) return;
  ctx.font = '400 22px Poppins'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  const tw = Math.min(ctx.measureText(f.credito).width, w - 24);
  ctx.fillStyle = '#000000a6'; ctx.fillRect(x + w - tw - 24, y + h - 36, tw + 24, 36);
  ctx.fillStyle = '#fff'; ctx.fillText(f.credito, x + w - 12, y + h - 11, w - 24);
}
// La freccia disegnata che invita a sfogliare.
function freccia(ctx, colore) {
  ctx.strokeStyle = colore; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(385, 1372); ctx.quadraticCurveTo(540, 1362, 692, 1368);
  ctx.moveTo(652, 1342); ctx.lineTo(694, 1368); ctx.lineTo(650, 1392); ctx.stroke();
}
// Misura un blocco senza scriverlo, per centrarlo.
function misura(ctx, testo, size, altezza, grassetto, stretto) {
  let r = righe(ctx, testo, size, W - 2 * M, grassetto, stretto);
  while (r.length * size * 1.3 > altezza && size > CORPO) { size -= 2; r = righe(ctx, testo, size, W - 2 * M, grassetto, stretto); }
  return { size, h: r.length * size * 1.3 };
}
// La prima frase va in grassetto, come nei post pubblicati.
const attacco = (t) => t.includes('**') ? t : t.replace(/^(.+?[.?])(\s|$)/, '**$1**$2');

// Sfondo a tutta slide. "intera": le foto di prodotto restano per intero su fondo bianco.
function sfondo(ctx, f) {
  if (f?.intera) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); metti(ctx, f, 0, 150, W, 740); }
  else if (f) metti(ctx, f, 0, 0, W, H);
}
function sfuma(ctx, y0, y1, a0, a1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(0,0,0,${a0})`); g.addColorStop(1, `rgba(0,0,0,${a1})`); ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
}
function credito(ctx, f) {
  if (!f?.credito) return;
  ctx.font = '400 22px Poppins'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffffb0'; ctx.fillText(f.credito, W - 20, H - 14, W - 40);
}

// La rubrica si riconosce dal colore: fascia con il nome sulle card di apertura, filo colorato sulle altre.
const scuroSu = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255) > 170; };
function fascia(ctx, r) {
  ctx.fillStyle = r.colore; ctx.fillRect(0, 0, W, 156);
  titolo(ctx, testataDi(r), 82, 92, scuroSu(r.colore) ? '#111111' : '#ffffff');
}
const filo = (ctx, r) => { ctx.fillStyle = r.colore; ctx.fillRect(0, 0, W, 22); };

// Etichetta della notizia in un riquadro, fuori dal testo. Nelle Frigo News sta solo in copertina (dal campo
// tipo_notizia), altrove su ogni card che inizia con la parola. La parola viene tolta dal testo disegnato.
const PREFISSO = /^\s*(?:\*\*)?(Confermato|Rumor|Leak)\.(?:\*\*)?\s*/i;
const TIPI = { confermato: 'Confermato', rumor: 'Rumor', voce: 'Rumor', leak: 'Leak', stima: 'Stima' };
const senzaPrefisso = (t) => t?.replace(PREFISSO, '');
const prefisso = (c) => TIPI[(c.sotto || c.testo || '').match(PREFISSO)?.[1].toLowerCase()];
function etichettaDi(card, rubrica, i) {
  if (!rubrica.tipo_notizia) return prefisso(card);
  return i === 0 ? TIPI[rubrica.tipo_notizia] || rubrica.card.map(prefisso).find(Boolean) : undefined;
}
function riquadro(ctx, parola, y) {
  const certo = parola === 'Confermato';
  ctx.font = '700 36px Poppins'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = certo ? '#fdeed1' : '#b3362b'; ctx.fillRect(M, y, ctx.measureText(parola).width + 48, 64);
  ctx.fillStyle = certo ? '#111111' : '#ffffff'; ctx.fillText(parola, M + 24, y + 34);
}

function disegna(card, rubrica, i, tot, ed) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const fondo = rubrica.colore, chiaro = fondo === GIALLO;
  const ink = chiaro ? '#111111' : '#ffffff';
  const f = card.foto?.img ? card.foto : null;
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, W, H);
  const data = new Date(ed.data + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

  if (card.tipo === 'cover') {
    titolo(ctx, 'FRIGO', 280, 210, ink); titolo(ctx, 'GAMES', 500, 210, ink);
    blocco(ctx, data, { y: 660, size: 56, centro: true, colore: ink, grassetto: true });
    blocco(ctx, 'N. ' + ed.numero, { y: 750, size: 48, centro: true, colore: ink });
    ctx.drawImage(frigo, (W - 420) / 2, 860, 420, 420 * frigo.height / frigo.width);
  } else if (card.tipo === 'chiusura') {
    titolo(ctx, 'A DOMANI', 420, 180, ink);
    ctx.drawImage(frigo, (W - 500) / 2, 660, 500, 500 * frigo.height / frigo.width);
  } else if (card.tipo === 'piena') {
    sfondo(ctx, f); sfuma(ctx, 620, H, 0, .93);
    fascia(ctx, rubrica);
    const sotto = senzaPrefisso(card.sotto);
    const t = misura(ctx, card.titolo, 86, 330, true, true), s = misura(ctx, sotto, CORPO, 280, false);
    const y = 1300 - s.h - t.h - 24;
    ctx.fillStyle = GIALLO; ctx.fillRect(M, y - 34, 120, 12);
    blocco(ctx, card.titolo, { y, size: t.size, altezza: t.h + 1, grassetto: true, stretto: true, colore: '#fff' });
    blocco(ctx, sotto, { y: y + t.h + 24, size: s.size, altezza: s.h + 1, colore: '#fff' });
    credito(ctx, f);
  } else if (card.tipo === 'flash') {
    // Modello "flash": foto piena, un titoletto, un solo fatto (numero o citazione).
    ctx.fillStyle = '#1c1a17'; ctx.fillRect(0, 0, W, H); sfondo(ctx, f);
    const testo = senzaPrefisso(card.testo);
    const t = misura(ctx, testo, 58, 400, false);
    let n = 0;
    if (card.numero) { n = 180; ctx.font = `700 ${n}px Poppins`; while (largo(ctx, card.numero, STRETTO * n) > W - 2 * M) ctx.font = `700 ${n -= 4}px Poppins`; }
    const hn = n * 1.15, hc = card.chi ? 24 + misura(ctx, card.chi, CORPO, 140, false).h : 0, alto = 1300 - t.h - hc - hn - 90;
    filo(ctx, rubrica); sfuma(ctx, 0, 280, .75, 0); sfuma(ctx, alto - 240, alto + 40, 0, .82); ctx.fillStyle = '#000000d1'; ctx.fillRect(0, alto + 40, W, H - alto - 40);
    titolo(ctx, testataDi(rubrica), 90, 96, '#fff');
    blocco(ctx, card.titoletto, { y: alto, size: 56, altezza: 80, grassetto: true, stretto: true, colore: GIALLO });
    if (n) { ctx.font = `700 ${n}px Poppins`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; scritta(ctx, card.numero, M, alto + 90, STRETTO * n); }
    const y = blocco(ctx, testo, { y: alto + 90 + hn, size: t.size, altezza: t.h + 1, colore: '#fff', evidenzia: GIALLO });
    if (card.chi) blocco(ctx, card.chi, { y: y + 24, size: CORPO, altezza: 140, colore: '#ffffffc0' });
    credito(ctx, f);
  } else if (card.tipo === 'chiusa') {
    // Ultima slide: la lettura di Frigogames, una domanda precisa e le fonti.
    fascia(ctx, rubrica);
    if (card.posizione) {
      let y = blocco(ctx, 'La nostra opinione', { y: 220, size: 56, grassetto: true, stretto: true, colore: chiaro ? '#b3362b' : GIALLO });
      y = blocco(ctx, card.posizione, { y: y + 20, size: 70, altezza: 430, grassetto: true, stretto: true, colore: ink }) + 50;
      ctx.fillStyle = ink; ctx.fillRect(M, y, 120, 12);
      blocco(ctx, card.domanda, { y: y + 60, size: 62, altezza: 320, colore: ink });
    } else {
      // Slide frigo di "Dal Frigo": solo la domanda.
      const m = misura(ctx, card.domanda, 104, 620, true, true);
      blocco(ctx, card.domanda, { y: 260 + (700 - m.h) / 2, size: m.size, altezza: 640, grassetto: true, stretto: true, colore: ink });
    }
    blocco(ctx, 'Fonti: ' + card.fonti.map((x) => x.nome).join(', '), { y: 1140, size: 36, altezza: 150, colore: ink });
    ctx.font = '700 40px Poppins'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.fillText('@frigogames', M, 1368);
  } else if (card.tipo === 'testo' && (card.numero || card.fatti)) {
    const hf = card.fatti ? 540 : 640;
    if (f) foto(ctx, f, 0, 0, W, hf);
    let y = (f ? hf : 200) + 40;
    if (card.numero) {
      ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; let s = 190; ctx.font = `700 ${s}px Poppins`;
      while (largo(ctx, card.numero, STRETTO * s) > W - 2 * M) ctx.font = `700 ${s -= 4}px Poppins`;
      scritta(ctx, card.numero, M, y, STRETTO * s); y += s * 1.18;
      y = blocco(ctx, card.etichetta, { y, size: 52, grassetto: true, stretto: true, altezza: 140, colore: ink }) + 30;
      blocco(ctx, card.testo, { y, size: CORPO, altezza: 1310 - y, colore: ink });
    } else {
      y = blocco(ctx, card.titolo, { y, size: 72, grassetto: true, stretto: true, altezza: 100, colore: ink }) + 24;
      for (const fatto of card.fatti) {
        ctx.fillStyle = chiaro ? '#111111' : GIALLO; ctx.fillRect(M, y + 16, 22, 22);
        const r = righe(ctx, fatto, CORPO, W - 2 * M - 52, false);
        ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        r.forEach((riga, n) => { let x = M + 52; for (const p of riga) { ctx.font = `${p.bold ? 700 : 400} ${CORPO}px Poppins`; ctx.fillText(p.t, x, y + n * 66); x += p.w; } });
        y += r.length * 66 + 26;
      }
    }
  } else if (card.tipo === 'apertura') {
    fascia(ctx, rubrica);
    const testo = `**${card.titolo}** ${card.sotto || ''}`;
    if (f) { foto(ctx, f, 0, 165, W, 720); blocco(ctx, testo, { y: 935, size: 74, altezza: 360, stretto: true, colore: ink }); }
    else {
      const m = misura(ctx, testo, 92, 640, false, true);
      blocco(ctx, testo, { y: 210 + (620 - m.h) / 2, size: m.size, altezza: 640, stretto: true, colore: ink });
      ctx.drawImage(frigo, (W - 360) / 2, 880, 360, 360 * frigo.height / frigo.width);
    }
  } else if (card.tipo === 'testo') {
    const testo = attacco(card.testo);
    const titoletto = card.titolo ? 120 : 0;
    const scriviTitolo = (y) => { if (!titoletto) return; let s = 84; ctx.font = `700 ${s}px Poppins`; while (largo(ctx, card.titolo, STRETTO * s) > W - 2 * M) ctx.font = `700 ${s -= 2}px Poppins`; ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; scritta(ctx, card.titolo, M, y, STRETTO * s); };
    if (f) {
      const m = misura(ctx, testo, CORPO, 1100 - titoletto - 420, false);
      const alto = m.h + titoletto, hf = Math.min(820, 1280 - alto);
      if (i % 2) { foto(ctx, f, 0, 0, W, hf); scriviTitolo(hf + 45); blocco(ctx, testo, { y: hf + 45 + titoletto, size: m.size, altezza: m.h + 1, colore: ink }); }
      else { scriviTitolo(70); blocco(ctx, testo, { y: 70 + titoletto, size: m.size, altezza: m.h + 1, colore: ink }); foto(ctx, f, 0, 120 + alto, W, 1310 - 120 - alto); }
    } else {
      const m = misura(ctx, testo, 62, 1020, false), y = Math.max(90, (1310 - m.h - titoletto) / 2);
      scriviTitolo(y); blocco(ctx, testo, { y: y + titoletto, size: m.size, altezza: 1020, colore: ink });
    }
    // Il filo resta sopra la foto; sul fondo dello stesso colore serve un segno chiaro.
    ctx.fillStyle = f && !(i % 2 === 0) ? rubrica.colore : ink; ctx.fillRect(0, 0, W, 10);
  } else if (card.tipo === 'scheda') {
    // Un gioco per slide: quando, dove, quanto costa, se c'è l'italiano.
    // La foto si accorcia quanto serve perché il testo stia nella card.
    const alta = (t, size, max) => misura(ctx, t, size, max, false).h;
    const serve = 40 + misura(ctx, card.titolo, 76, 190, true, true).h + 16
      + alta(`**${card.quando}** · ${card.dove}`, CORPO, 140) + 16
      + alta(`Prezzo: **${card.prezzo}**\n\nItaliano: **${card.italiano}**`, CORPO, 210) + 34
      + alta(card.testo, CORPO, 400);
    const hf = f ? Math.max(300, Math.min(600, 1310 - serve)) : 180;
    if (f) foto(ctx, f, 0, 0, W, hf); else titolo(ctx, testataDi(rubrica), 84, 96, ink);
    filo(ctx, rubrica);
    let y = blocco(ctx, card.titolo, { y: hf + 40, size: 76, altezza: 190, grassetto: true, stretto: true, colore: ink }) + 16;
    y = blocco(ctx, `**${card.quando}** · ${card.dove}`, { y, size: CORPO, altezza: 140, colore: ink }) + 16;
    y = blocco(ctx, `Prezzo: **${card.prezzo}**\n\nItaliano: **${card.italiano}**`, { y, size: CORPO, altezza: 210, colore: ink }) + 34;
    blocco(ctx, card.testo, { y, size: CORPO, altezza: 1310 - y, colore: ink });
  } else if (card.tipo === 'lista') {
    const hf = f ? 620 : 200;
    if (f) foto(ctx, f, 0, 0, W, hf); else titolo(ctx, testataDi(rubrica), 84, 96, ink);
    blocco(ctx, card.titolo, { y: hf + 35, size: 76, grassetto: true, stretto: true, colore: ink });
    card.voci.forEach(([nome, quando], n) => {
      const y = hf + 180 + n * 200;
      blocco(ctx, nome, { y, size: 56, grassetto: true, stretto: true, altezza: 90, colore: ink });
      blocco(ctx, quando, { y: y + 82, size: CORPO, altezza: 90, colore: ink });
    });
  } else if (card.tipo === 'domanda') {
    blocco(ctx, card.testo, { y: 180, size: 96, altezza: 460, grassetto: true, centro: true, colore: ink });
    ctx.drawImage(frigo, (W - 520) / 2, 690, 520, 520 * frigo.height / frigo.width);
  } else if (card.tipo === 'fonti') {
    const hf = f ? 560 : 100;
    if (f) foto(ctx, f, 0, 0, W, hf);
    titolo(ctx, 'FONTI', hf + 100, 100, ink);
    const elenco = card.fonti.length ? card.fonti.map((x) => x.nome) : ['Fonti non disponibili.'];
    const corpo = elenco.length > 5 ? 36 : 46;
    let y = hf + 200;
    for (const nome of elenco) y = blocco(ctx, nome, { y, size: corpo, altezza: 140, centro: true, colore: ink }) + 10;
  }

  const parola = (card.tipo === 'piena' || card.tipo === 'flash') && etichettaDi(card, rubrica, i);
  if (parola && !card.senzaEtichetta) riquadro(ctx, parola, 188);

  if (i < tot - 1) freccia(ctx, '#ffffff');
  if (tot > 1) { // contatore di percorso
    ctx.font = '700 34px Poppins'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = card.tipo === 'piena' || card.tipo === 'flash' ? '#ffffff' : ink; ctx.fillText(`${i + 1}/${tot}`, W - M, 1368);
  }
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', [!card.senzaEtichetta && etichettaDi(card, rubrica, i), card.titolo, card.titoletto, card.numero, senzaPrefisso(card.sotto), card.quando, card.dove, card.prezzo && `Prezzo: ${card.prezzo}`, card.italiano && `Italiano: ${card.italiano}`, senzaPrefisso(card.testo), card.chi, card.posizione, card.domanda, card.voci?.join('. ')].filter(Boolean).join('. ').replaceAll('**', '') || rubrica.nome);
  return c;
}

// I link delle fonti sotto la card: si rifanno quando Luca corregge le fonti.
function collega(slide, card) {
  slide.querySelector('nav')?.remove(); slide.classList.remove('con-link');
  if (!(card.tipo === 'fonti' || card.tipo === 'chiusa') || !card.fonti?.length) return;
  const nav = el('nav', 'link');
  for (const f of card.fonti) { if (!f.url) continue; const a = el('a', '', f.nome); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; nav.append(a); }
  slide.classList.add('con-link'); slide.append(nav);
}
const vai = (nodo) => nodo.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
let pagine = [], aggiornaSommario = () => {};

// Memoria del telefono: se non c'è (navigazione privata) le scelte valgono fino alla chiusura.
const leggi = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const ricorda = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* vale fino alla chiusura */ } };

// ---- A che punto è un carosello ----
const mancaFoto = (c) => CON_FOTO.includes(c.tipo) && /segnaposto/.test(c.foto?.file || '');
const senzaFoto = (r) => r.card.flatMap((c, i) => (mancaFoto(c) ? [i] : []));
function statoDi(ed, r) {
  if (leggi(chiavePubblicato(ed, r))) return { testo: 'Pubblicato', tipo: 'fatto' };
  const n = senzaFoto(r).length;
  return n ? { testo: n === 1 ? '1 foto da mettere' : `${n} foto da mettere`, tipo: 'manca' } : { testo: 'Pronto', tipo: 'pronto' };
}

// ---- Foglio con le azioni, dal basso ----
function menu(titolo, voci) {
  const d = $('#menu'), box = $('#voci'); $('#titolo-menu').textContent = titolo; box.textContent = '';
  for (const [testo, fai, nota] of voci) {
    const b = el('button', 'riga', testo); if (nota) b.append(el('small', '', nota));
    b.onclick = () => { d.close(); fai(); }; box.append(b);
  }
  d.showModal();
}
const ICONE = {
  foto: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01', testi: 'M5 6V4h14v2M12 4v16M9 20h6',
  slide: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', pubblica: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6',
};
function azione(nome, icona, cls) {
  const b = el('button', cls || ''), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), t = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); t.setAttribute('d', ICONE[icona]); s.append(t); b.append(s, el('span', '', nome)); return b;
}

function paginaCarosello(rubrica, ed, scaricabile) {
  const p = el('section', 'pagina'), testata = el('div', 'testata');
  const torna = el('button', 'torna', '‹ Sommario'), nome = el('b', '', rubrica.nome), sotto = el('small');
  torna.onclick = () => vai(pagine[0]);
  const centro = el('div', 'nome'); centro.append(nome, sotto); testata.append(torna, centro);
  const pista = el('div', 'pista');
  rubrica.card.forEach((card, i) => { const s = el('div', 'slide'); s.append(disegna(card, rubrica, i, rubrica.card.length, ed)); pista.append(s);
    collega(s, card); });
  const indice = () => Math.round(pista.scrollLeft / pista.clientWidth) || 0; // prima di essere in pagina la larghezza è 0
  const rifaiCard = (n) => { pista.children[n].firstChild.replaceWith(disegna(rubrica.card[n], rubrica, n, rubrica.card.length, ed)); collega(pista.children[n], rubrica.card[n]); };
  // Con tocchi veloci si parte dalla card di destinazione, non da dove è arrivata l'animazione.
  let meta = null;
  const vaiA = (n, subito) => { meta = Math.max(0, Math.min(rubrica.card.length - 1, n)); pista.scrollTo({ left: meta * pista.clientWidth, behavior: subito ? 'instant' : 'smooth' }); };
  p.sfoglia = (d) => vaiA((meta ?? indice()) + d);
  pista.addEventListener('scroll', () => { if (meta !== null && Math.abs(pista.scrollLeft - meta * pista.clientWidth) < 2) meta = null; }, { passive: true });
  for (const e of ['pointerdown', 'wheel']) pista.addEventListener(e, () => { meta = null; }, { passive: true });

  // I numeri delle slide: si tocca per saltare, il bordo tratteggiato dice che manca la foto.
  const punti = el('div', 'punti');
  if (rubrica.card.length > 1) rubrica.card.forEach((_, i) => { const b = el('button', '', String(i + 1)); b.onclick = () => vaiA(i); punti.append(b); });

  const barra = el('div', 'barra');
  let bFoto, bTesti;
  // La data del fatto si vede sopra la card: serve a Luca per controllare, non finisce nell'immagine.
  const aggiorna = () => {
    const n = Math.min(indice(), rubrica.card.length - 1), c = rubrica.card[n], d = c?.data_fatto || rubrica.data_fatto;
    sotto.textContent = [base && 'Bozza', d && `fatto del ${new Date(d + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}`].filter(Boolean).join(' · ');
    [...punti.children].forEach((b, i) => {
      const manca = mancaFoto(rubrica.card[i]); b.className = `${i === n ? 'qui' : ''}${manca ? ' manca' : ''}`;
      b.ariaLabel = `Slide ${i + 1}${manca ? ', manca la foto' : ''}`; b.ariaCurrent = i === n ? 'true' : null;
    });
    if (!scaricabile) return;
    bFoto.disabled = !CON_FOTO.includes(c?.tipo); bTesti.disabled = !campiDi(c).length;
  };

  if (scaricabile) {
    let bersaglio = 0;
    const scegli = el('input'); scegli.type = 'file'; scegli.accept = 'image/*'; scegli.hidden = true;
    const cambiata = (n) => { rifaiCard(n); aggiorna(); aggiornaSommario(); };
    scegli.onchange = async () => {
      const n = bersaglio, card = rubrica.card[n], file = scegli.files[0];
      if (!file || !CON_FOTO.includes(card.tipo)) return;
      const img = new Image(); img.src = URL.createObjectURL(file);
      try { await img.decode(); } catch { scegli.value = ''; return avvisa('Non riesco ad aprire questa foto. Prova con un JPG o PNG.'); }
      scegli.value = '';
      // La foto entra subito nella card; il credito si chiede dopo e si può saltare.
      card.foto = { img, credito: '', mia: true }; ricorda(chiavePosto(ed, rubrica, n), null); cambiata(n);
      const credito = await chiediCredito() || '';
      card.foto.credito = credito; cambiata(n); iniziaSposta(n);
      try { const blob = await ridotta(img); await archivio('readwrite', (s) => s.put({ blob, credito }, chiaveFoto(ed, rubrica, n))); }
      catch { avvisa('La foto è nella card ma non sono riuscito a salvarla: pubblica prima di chiudere.'); }
    };
    const cambiaCredito = async (n) => {
      const f = rubrica.card[n].foto, credito = await chiediCredito(f.credito);
      if (credito === null) return;
      f.credito = credito; cambiata(n);
      try {
        const k = chiaveFoto(ed, rubrica, n), v = await archivio('readonly', (s) => s.get(k)), blob = v instanceof Blob ? v : v?.blob || await ridotta(f.img);
        await archivio('readwrite', (s) => s.put({ blob, credito }, k));
      } catch { avvisa('Il credito è nella card ma non sono riuscito a salvarlo.'); }
    };

    // "Sposta": si trascina la foto dentro la card, con due dita o con − e + la si ingrandisce.
    const meno = el('button', '', '−'), piu = el('button', '', '+'), centra = el('button', '', 'Centra'), fatto = el('button', 'forte', 'Fatto');
    meno.ariaLabel = 'Rimpicciolisci la foto'; piu.ariaLabel = 'Ingrandisci la foto';
    const modo = el('div', 'barra modo'); modo.hidden = true; modo.append(el('span', '', 'Trascina la foto'), meno, piu, centra, fatto);
    const limita = (v, a, b) => Math.max(a, Math.min(b, v));
    let attiva = null, inAttesa = false; const dita = new Map();
    const presto = () => { if (inAttesa) return; inAttesa = true; requestAnimationFrame(() => { inAttesa = false; if (attiva !== null) rifaiCard(attiva); }); };
    const iniziaSposta = (n) => { attiva = n; vaiA(n, true); p.classList.add('sposta'); barra.hidden = true; punti.hidden = true; torna.hidden = true; modo.hidden = false; };
    fatto.onclick = () => {
      const f = rubrica.card[attiva].foto;
      ricorda(chiavePosto(ed, rubrica, attiva), JSON.stringify({ fx: f.fx ?? 0.5, fy: f.fy ?? 0.5, zoom: f.zoom || 1 }));
      attiva = null; dita.clear(); p.classList.remove('sposta'); barra.hidden = false; punti.hidden = false; torna.hidden = false; modo.hidden = true;
    };
    const zoom = (d) => { const f = rubrica.card[attiva].foto; f.zoom = limita((f.zoom || 1) * d, 1, 4); presto(); };
    meno.onclick = () => zoom(1 / 1.15); piu.onclick = () => zoom(1.15);
    centra.onclick = () => { Object.assign(rubrica.card[attiva].foto, { fx: 0.5, fy: 0.5, zoom: 1 }); presto(); };
    pista.addEventListener('pointerdown', (e) => { if (attiva === null || !pista.children[attiva].contains(e.target)) return; dita.set(e.pointerId, { x: e.clientX, y: e.clientY }); pista.setPointerCapture(e.pointerId); e.preventDefault(); });
    pista.addEventListener('pointermove', (e) => {
      const da = dita.get(e.pointerId); if (attiva === null || !da) return;
      const qui = { x: e.clientX, y: e.clientY }, altro = [...dita].find(([id]) => id !== e.pointerId)?.[1];
      dita.set(e.pointerId, qui);
      if (altro) { const prima = Math.hypot(da.x - altro.x, da.y - altro.y); if (prima > 10) zoom(Math.hypot(qui.x - altro.x, qui.y - altro.y) / prima); return; }
      const f = rubrica.card[attiva].foto, g = f.geo, s = W / pista.children[attiva].firstChild.getBoundingClientRect().width;
      if (Math.abs(g.w - g.a) > 1) f.fx = limita((f.fx ?? 0.5) + (qui.x - da.x) * s / (g.w - g.a), 0, 1);
      if (Math.abs(g.h - g.b) > 1) f.fy = limita((f.fy ?? 0.5) + (qui.y - da.y) * s / (g.h - g.b), 0, 1);
      presto();
    });
    for (const t of ['pointerup', 'pointercancel']) pista.addEventListener(t, (e) => { dita.delete(e.pointerId); });

    bFoto = azione('Foto', 'foto'); bTesti = azione('Testi', 'testi');
    const bSlide = azione('Slide', 'slide'), bPubblica = azione('Pubblica', 'pubblica', 'forte');
    bFoto.onclick = () => {
      const n = bersaglio = indice(), c = rubrica.card[n];
      if (!c.foto?.img || mancaFoto(c)) return scegli.click();
      menu(`Foto della slide ${n + 1}`, [['Cambia foto', () => scegli.click()], ['Sposta e ingrandisci', () => iniziaSposta(n)],
        ...(c.foto.mia ? [['Cambia il credito', () => cambiaCredito(n), c.foto.credito || 'Ora non c’è']] : [])]);
    };
    bTesti.onclick = () => { const n = indice(); apriTesti(rubrica, n, ed, () => cambiata(n)); };
    bSlide.onclick = () => {
      const n = indice(), c = rubrica.card[n], voci = [];
      // L'etichetta si toglie e si rimette card per card: la scelta resta sul telefono.
      if ((c.tipo === 'piena' || c.tipo === 'flash') && etichettaDi(c, rubrica, n)) voci.push([c.senzaEtichetta ? 'Rimetti l’etichetta' : 'Togli l’etichetta', () => {
        c.senzaEtichetta = !c.senzaEtichetta; ricorda(chiaveEtichetta(ed, rubrica, n), c.senzaEtichetta ? '1' : null); cambiata(n);
      }, `“${etichettaDi(c, rubrica, n)}”, solo su questa slide`]);
      // L'ultima slide (opinione, domanda e fonti) è facoltativa: Luca la toglie e la rimette.
      if (rubrica.tolta || (rubrica.card.length > 1 && rubrica.card.at(-1).tipo === 'chiusa')) voci.push([rubrica.tolta ? 'Rimetti l’ultima slide' : 'Togli l’ultima slide', () => {
        if (rubrica.tolta) { rubrica.card.push(rubrica.tolta); delete rubrica.tolta; } else rubrica.tolta = rubrica.card.pop();
        ricorda(chiaveVia(ed, rubrica), rubrica.tolta ? '1' : null); p.rifai();
      }, rubrica.tolta ? 'Opinione, domanda e fonti' : 'Opinione, domanda e fonti. Le fonti restano nella caption']);
      voci.push(['Manda solo questa slide', () => mandaUna(rubrica, pista, n), 'Per le storie o per farla vedere a qualcuno']);
      menu(`Slide ${n + 1} di ${rubrica.card.length}`, voci);
    };
    bPubblica.onclick = () => apriFoglio(rubrica, pista, ed, vaiA);
    barra.append(bFoto, bTesti, bSlide, bPubblica, scegli); p.append(testata, pista, punti, barra, modo);
  } else p.append(testata, pista, barra);
  pista.addEventListener('scroll', aggiorna, { passive: true }); aggiorna();
  p.barra = barra; return p;
}
// Messaggio breve in fondo allo schermo.
function avvisa(t) { const a = $('#avviso'); a.textContent = t; a.hidden = false; clearTimeout(avvisa.fine); avvisa.fine = setTimeout(() => { a.hidden = true; }, 5000); }

// ---- Le foto messe da Luca restano sul telefono (IndexedDB) per 60 giorni ----
async function archivio(modo, fai) {
  const db = await new Promise((ok, no) => { const q = indexedDB.open('frigo-foto', 1); q.onupgradeneeded = () => q.result.createObjectStore('foto'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  return new Promise((ok, no) => { const tx = db.transaction('foto', modo), r = fai(tx.objectStore('foto')); tx.oncomplete = () => { db.close(); ok(r.result); }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error); }; });
}
// Foto e "a capo" valgono solo per l'edizione su cui sono stati messi: la chiave ha data e numero.
// Quelli salvati prima di questa regola (senza numero) appartengono all'edizione 1.
const chiaveFoto = (ed, r, i) => `${ed.data}:${ed.numero}:${r.id}:${i}`;
const chiaveVia = (ed, r) => `senza:${ed.data}:${ed.numero}:${r.id}`;
const chiaveEtichetta = (ed, r, i) => `noetichetta:${ed.data}:${ed.numero}:${r.id}:${i}`;
const chiavePosto = (ed, r, i) => `posto:${ed.data}:${ed.numero}:${r.id}:${i}`;
const vecchia = (ed, r, i) => (String(ed.numero) === '1' ? `${ed.data}:${r.id}:${i}` : null);
// Si salva una copia ridotta: basta per una card 1080x1440 e pesa poco.
function ridotta(img) {
  const k = Math.min(1, 2160 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
}
async function ripristinaFoto(ed) {
  const chiavi = await archivio('readonly', (s) => s.getAllKeys());
  // Restano 60 giorni: così si ritrovano anche riaprendo un'edizione dall'archivio.
  const limite = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  for (const k of chiavi) if (k.slice(0, 10) < limite) await archivio('readwrite', (s) => s.delete(k));
  for (const r of ed.rubriche) for (const [i, card] of r.card.entries()) {
    const k = [chiaveFoto(ed, r, i), vecchia(ed, r, i)].find((x) => chiavi.includes(x));
    if (!k || !CON_FOTO.includes(card.tipo)) continue;
    const v = await archivio('readonly', (s) => s.get(k)), img = new Image();
    img.src = URL.createObjectURL(v instanceof Blob ? v : v.blob);
    try { await img.decode(); card.foto = { img, credito: v.credito || '', mia: true }; } catch { /* resta la foto dell'edizione */ }
  }
}

// Chi ha fatto la foto: si scrive quando la si carica e finisce sulla card. Si può saltare (null se si chiude).
const chiediCredito = (iniziale = '') => new Promise((ok) => {
  const d = $('#credito'), t = $('#testo-credito'); t.value = iniziale;
  const fine = (v) => { d.oncancel = null; d.close(); ok(v); };
  $('#salva-credito').onclick = () => fine(t.value.trim());
  $('#chiudi-credito').onclick = () => fine('');
  d.oncancel = () => ok(null);
  d.showModal();
});

// ---- Testi: Luca corregge dal telefono ogni testo della card, a capo compresi ----
const CAMPI = { piena: ['titolo', 'sotto'], apertura: ['titolo', 'sotto'], scheda: ['titolo', 'quando', 'dove', 'prezzo', 'italiano', 'testo'],
  flash: ['titoletto', 'numero', 'testo', 'chi'], chiusa: ['posizione', 'domanda', 'fonti'], testo: ['titolo', 'numero', 'etichetta', 'testo', 'fatti'],
  lista: ['titolo', 'voci'], domanda: ['testo'], fonti: ['fonti'] };
// Campi che possono mancare: si aggiungono scrivendoli e si tolgono svuotandoli.
const FACOLTATIVI = { flash: ['numero', 'chi'] };
const NOMI = { titolo: 'Titolo', sotto: 'Sottotitolo', titoletto: 'Titoletto', testo: 'Testo', posizione: 'La nostra opinione', domanda: 'Domanda',
  quando: 'Quando', dove: 'Dove', prezzo: 'Prezzo', italiano: 'Italiano', numero: 'Numero grande', chi: 'Chi lo dice', etichetta: 'Etichetta',
  fatti: 'Fatti (uno per riga)', voci: 'Voci (nome | quando, una per riga)', fonti: 'Fonti (nome | indirizzo, una per riga)' };
const pieno = (v) => (Array.isArray(v) ? v.length > 0 : v != null && v !== '');
const campiDi = (card) => (CAMPI[card?.tipo] || []).filter((k) => pieno(card[k]) || FACOLTATIVI[card.tipo]?.includes(k));
const inRighe = (k, v) => (k === 'fatti' ? v.join('\n') : k === 'voci' ? v.map((p) => p.join(' | ')).join('\n') : k === 'fonti' ? v.map((f) => `${f.nome} | ${f.url}`).join('\n') : v || '');
function daRighe(k, t, prima) {
  const r = t.split('\n').map((x) => x.trim()).filter(Boolean), pezzi = (x) => x.split('|').map((y) => y.trim());
  if (k === 'fatti') return r;
  if (k === 'voci') return r.map((x) => { const [a, b = ''] = pezzi(x); return [a, b]; });
  if (k === 'fonti') return r.map((x, n) => { const [nome, url] = pezzi(x); return { nome, url: url || prima?.find((f) => f.nome === nome)?.url || prima?.[n]?.url || '' }; });
  return t.trim();
}
const chiaveCapo = (ed, r, i) => `acapo:${ed.data}:${ed.numero}:${r.id}:${i}`;
// Applica alla card le correzioni salvate; un campo facoltativo svuotato sparisce.
function correggi(card, nuovi) {
  for (const [k, v] of Object.entries(nuovi)) { if (pieno(v)) card[k] = v; else if (FACOLTATIVI[card.tipo]?.includes(k)) delete card[k]; }
}
// Editor: la card in alto si aggiorna mentre si scrive; "Annulla" non cambia nulla.
function apriTesti(rubrica, n, ed, finito) {
  const d = $('#acapo'), card = rubrica.card[n], box = $('#campi'), prova = $('#prova'), chiave = chiaveCapo(ed, rubrica, n);
  let daCapo = false, inAttesa = false, ultimo = null;
  const calcola = () => {
    const dest = { ...card }; let nuovi = {};
    if (daCapo) for (const k of CAMPI[card.tipo]) { if (card.originale[k] === undefined) delete dest[k]; else dest[k] = structuredClone(card.originale[k]); }
    else try { nuovi = JSON.parse(leggi(chiave) || '{}'); } catch { /* si riparte da zero */ }
    for (const t of box.querySelectorAll('textarea')) {
      const k = t.dataset.campo, v = daRighe(k, t.value, dest[k]);
      if (JSON.stringify(v) === JSON.stringify(dest[k] ?? '')) continue; // non toccato
      if (pieno(v) || FACOLTATIVI[card.tipo]?.includes(k)) nuovi[k] = v; // un campo obbligatorio svuotato resta com'era
    }
    correggi(dest, nuovi); return { dest, nuovi };
  };
  const ridisegna = () => { prova.replaceChildren(disegna(calcola().dest, rubrica, n, rubrica.card.length, ed)); };
  const conta = (t) => {
    const k = t.dataset.campo, parole = t.value.replaceAll('**', '').split(/\s+/).filter(Boolean).length;
    const troppo = k === 'testo' && (card.tipo === 'flash' ? parole > 30 && `${parole} parole, il massimo è 30` : t.value.length > 350 && `${t.value.length} caratteri, il massimo è 350`);
    t.previousElementSibling.textContent = troppo || ''; };
  const riempi = (da) => {
    box.textContent = '';
    for (const k of campiDi(da)) {
      const l = el('label', '', NOMI[k]), t = el('textarea'); t.value = inRighe(k, da[k]); t.dataset.campo = k;
      t.rows = Math.min(6, Math.max(2, Math.ceil(t.value.length / 30), t.value.split('\n').length));
      t.oninput = () => { conta(t); if (inAttesa) return; inAttesa = true; requestAnimationFrame(() => { inAttesa = false; if (d.open) ridisegna(); }); };
      t.onfocus = () => { ultimo = t; };
      l.append(el('small', 'troppo'), t); box.append(l); conta(t);
    }
    ultimo = box.querySelector('textarea');
  };
  riempi(card); ridisegna();
  $('#grassetto').onclick = () => {
    const t = ultimo, a = t.selectionStart, b = t.selectionEnd;
    if (a === b) return avvisa('Seleziona prima le parole da mettere in grassetto.');
    const pezzo = t.value.slice(a, b), nuovo = pezzo.startsWith('**') && pezzo.endsWith('**') && pezzo.length > 4 ? pezzo.slice(2, -2) : `**${pezzo}**`;
    t.setRangeText(nuovo, a, b, 'select'); t.focus(); t.oninput();
  };
  $('#ripristina-capo').onclick = () => { daCapo = true; box.textContent = ''; riempi(calcola().dest); ridisegna(); };
  $('#chiudi-capo').onclick = () => d.close();
  $('#salva-capo').onclick = () => {
    const { dest, nuovi } = calcola();
    for (const k of CAMPI[card.tipo]) { if (dest[k] === undefined) delete card[k]; else card[k] = dest[k]; }
    ricorda(chiave, Object.keys(nuovi).length ? JSON.stringify(nuovi) : null); d.close(); finito();
  };
  // Con la tastiera aperta il pannello occupa solo la parte di schermo che si vede.
  const vv = window.visualViewport, misuraSchermo = () => { d.style.height = `${vv.height}px`; d.style.top = `${vv.offsetTop}px`; prova.scrollTop = card.tipo === 'piena' || card.tipo === 'flash' ? prova.scrollHeight : 0; };
  d.showModal(); d.focus();
  if (vv) { misuraSchermo(); vv.addEventListener('resize', misuraSchermo); vv.addEventListener('scroll', misuraSchermo); }
  d.onclose = () => { vv?.removeEventListener('resize', misuraSchermo); vv?.removeEventListener('scroll', misuraSchermo); };
}
// Elenco delle correzioni fatte sul telefono, da incollare a Claude per il registro e per il file dell'edizione.
async function correzioni(ed) {
  const righe = [`Correzioni di Luca, Frigogames n. ${ed.numero} del ${ed.data}`];
  let foto = [];
  try { foto = await archivio('readonly', (s) => s.getAllKeys()); } catch { /* senza archivio si elencano solo i testi */ }
  for (const r of ed.rubriche) {
    for (const [i, card] of r.card.entries()) {
      let t = {}; try { t = JSON.parse(localStorage.getItem(chiaveCapo(ed, r, i)) || '{}'); } catch { /* nessuna */ }
      for (const [k, v] of Object.entries(t)) righe.push(`- ${r.id}, card ${i + 1}, ${k}: ${pieno(v) ? JSON.stringify(v) : '(tolto)'}`);
      if (foto.includes(chiaveFoto(ed, r, i))) righe.push(`- ${r.id}, card ${i + 1}, foto sostituita, credito: ${card.foto?.credito || '(nessuno)'}`);
    }
    r.card.forEach((c, i) => { if (c.senzaEtichetta) righe.push(`- ${r.id}, card ${i + 1}, etichetta tolta`); });
    if (leggi(chiavePubblicato(ed, r))) righe.push(`- ${r.id}, pubblicato su Instagram`);
    if (r.tolta) righe.push(`- ${r.id}, ultima slide tolta`);
    let c = null; try { c = localStorage.getItem(chiaveCaption(ed, r)); } catch { /* nessuna */ }
    if (c !== null) righe.push(`- ${r.id}, caption: ${JSON.stringify(c)}`);
  }
  return righe.length > 1 ? righe.join('\n') : '';
}

// ---- Pubblica su Instagram ----
// #frigonews sta nella frase finale e non conta tra i 3 hashtag.
const hashtagDi = (t) => (t.match(/#[\p{L}\p{N}_]+/gu) || []).filter((h) => h.toLowerCase() !== '#frigonews');
const dici = (t) => { $('#stato').textContent = t; };

async function salva(file) {
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
}
const inFile = (c, r, i) => new Promise((ok) => c.toBlob((b) => ok(new File([b], `frigo-${r.id}-${i + 1}.png`, { type: 'image/png' })), 'image/png'));
async function mandaUna(rubrica, pista, n) {
  const f = await inFile(pista.children[n].firstChild, rubrica, n);
  if (!navigator.canShare?.({ files: [f] })) return salva(f);
  navigator.share({ files: [f] }).catch((e) => { if (e.name !== 'AbortError') salva(f); });
}
const chiaveCaption = (ed, r) => `caption:${ed.data}:${ed.numero}:${r.id}`;
const chiavePubblicato = (ed, r) => `pubblicato:${ed.data}:${ed.numero}:${r.id}`;
// Con più fonti si scrive "Fonti:".
const captionDi = (r) => `${r.caption.replace(/^Fonte: (?=.*,)/m, 'Fonti: ')}\n\n${r.hashtag.slice(0, 3).map((h) => '#' + h.replace(/^#+/, '')).join(' ')}`;

async function apriFoglio(rubrica, pista, ed, vaiA) {
  const d = $('#foglio'), box = $('#immagini'), testo = $('#caption'), via = $('#condividi'), segna = $('#segna'), avvisi = $('#avvisi');
  const canvas = [...pista.children].map((s) => s.firstChild);
  box.textContent = ''; dici(''); via.disabled = true; via.textContent = 'Preparo le immagini…';
  // La caption corretta da Luca resta salvata sul telefono.
  testo.value = leggi(chiaveCaption(ed, rubrica)) ?? captionDi(rubrica);
  const controlla = () => {
    avvisi.textContent = '';
    for (const i of senzaFoto(rubrica)) { const b = el('button', 'riga', `Manca la foto nella slide ${i + 1}`); b.append(el('small', '', 'Tocca per andarci')); b.onclick = () => { d.close(); vaiA(i); }; avvisi.append(b); }
    if (!rubrica.card.some((c) => c.fonti?.length) && !/^Font[ei]:/m.test(testo.value)) avvisi.append(el('p', '', 'Non ci sono fonti: né in una slide né nella caption.'));
    const n = hashtagDi(testo.value).length; if (n > 3) avvisi.append(el('p', '', `Ci sono ${n} hashtag oltre a #frigonews: il massimo è 3.`));
  };
  testo.oninput = () => { ricorda(chiaveCaption(ed, rubrica), testo.value); controlla(); }; controlla();
  const pubblicato = () => { const si = leggi(chiavePubblicato(ed, rubrica)); segna.textContent = si ? 'Pubblicato. Tocca per annullare' : 'Segna come pubblicato'; return si; };
  segna.onclick = () => { ricorda(chiavePubblicato(ed, rubrica), pubblicato() ? null : new Date().toISOString()); pubblicato(); aggiornaSommario(); }; pubblicato();
  d.showModal(); d.scrollTop = 0;

  const file = await Promise.all(canvas.map((c, i) => inFile(c, rubrica, i)));
  file.forEach((f, i) => {
    const fig = el('figure'), img = el('img'), b = el('button', '', `Salva ${i + 1}`);
    img.src = URL.createObjectURL(f); img.alt = `Slide ${i + 1}`;
    b.onclick = () => salva(f).then(() => dici(`Immagine ${i + 1}: richiesta inviata.`)).catch(() => dici('Salvataggio non riuscito. Tieni premuta l\'immagine per salvarla.'));
    fig.append(img, b); box.append(fig);
  });
  const puo = navigator.canShare?.({ files: file });
  via.disabled = false; via.textContent = puo ? 'Copia la caption e condividi' : 'Copia la caption';
  via.onclick = () => {
    // Prima la copia, poi la condivisione, nello stesso tocco: il telefono le permette solo così.
    const copia = navigator.clipboard ? navigator.clipboard.writeText(testo.value) : Promise.reject(new Error('senza appunti'));
    copia.then(() => dici('Caption copiata: incollala su Instagram.')).catch(() => { testo.select(); dici('Copia a mano il testo selezionato.'); });
    if (puo) navigator.share({ files: file }).catch((e) => { if (e.name !== 'AbortError') dici('Qui la condivisione non è disponibile: usa i tasti Salva.'); });
  };
}
$('#chiudi').onclick = () => $('#foglio').close();
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const g = $('#giornale'), n = Math.round(g.scrollTop / g.clientHeight);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') pagine[n].sfoglia?.(e.key === 'ArrowRight' ? 1 : -1);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const p = pagine[n + (e.key === 'ArrowDown' ? 1 : -1)]; if (p) vai(p); }
});

// ---- Anteprima della bozza: l'app la legge dal ramo bozza-AAAA-MM-GG senza pubblicarla ----
const REPO = 'https://raw.githubusercontent.com/lucasalici/frigogames/';
const oggi = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
let base = '', avviso = '', inArchivio = false;
async function leggiEdizione() {
  const g = new URLSearchParams(location.search).get('bozza');
  if (g && /^\d{4}-\d{2}-\d{2}$/.test(g)) {
    try {
      const r = await fetch(`${REPO}bozza-${g}/edizioni/${g}.json`, { cache: 'no-cache' });
      if (r.ok) { const ed = await r.json(); base = `${REPO}bozza-${g}/`; return ed; }
    } catch { /* si ripiega sull'edizione online */ }
    avviso = 'Bozza non trovata: questa è l’edizione online.';
  }
  const vecchio = new URLSearchParams(location.search).get('edizione');
  if (vecchio && /^\d{4}-\d{2}-\d{2}(-n\d+)?$/.test(vecchio)) {
    try {
      const r = await fetch(`edizioni/${vecchio}.json`, { cache: 'no-cache' });
      if (r.ok) { inArchivio = true; return r.json(); }
    } catch { /* si ripiega sull'edizione online */ }
    avviso = 'Edizione non trovata: questa è l’ultima.';
  }
  return (await fetch('edizioni/ultima.json', { cache: 'no-cache' })).json();
}

// ---- Archivio: tutte le edizioni pubblicate, un tasto per ogni carosello ----
const dataLunga = (d) => new Date(d + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const semplice = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
async function apriArchivio() {
  const box = $('#elenco'), cerca = $('#cerca'); box.textContent = 'Carico…'; cerca.value = '';
  $('#archivio').showModal();
  let indice;
  try { indice = await (await fetch('edizioni/indice.json', { cache: 'no-cache' })).json(); }
  catch { box.textContent = 'Non riesco ad aprire l’archivio. Controlla la rete e riprova.'; return; }
  const mostra = () => {
    const q = semplice(cerca.value.trim()); box.textContent = '';
    for (const e of indice) {
      const trovate = e.rubriche.filter((r) => !q || semplice(`${r.nome} ${r.testata} ${r.titoli.join(' ')}`).includes(q));
      if (!trovate.length) continue;
      box.append(el('h3', '', `${dataLunga(e.data)} · N. ${e.numero}`));
      for (const r of trovate) {
        const b = el('button', 'voce'); b.style.setProperty('--c', r.colore);
        b.append(el('small', '', r.testata), el('span', '', r.titoli[0] || r.nome));
        b.onclick = () => { location.search = `?edizione=${e.file}&vai=${r.id}`; };
        box.append(b);
      }
    }
    if (!box.children.length) box.textContent = 'Nessun carosello con queste parole.';
  };
  cerca.oninput = mostra; mostra();
}
$('#chiudi-archivio').onclick = () => $('#archivio').close();
async function cercaBozza(pubblicata, dove) {
  try {
    const g = oggi(), r = await fetch(`${REPO}bozza-${g}/edizioni/${g}.json`, { cache: 'no-cache' });
    if (!r.ok || JSON.stringify(await r.json()) === pubblicata) return;
    const b = el('button', 'forte', 'Apri la bozza di oggi'); b.onclick = () => { location.search = '?bozza=' + g; }; dove.append(b);
  } catch { /* senza rete o senza bozza non si mostra nulla */ }
}

async function avvia() {
  const ed = await leggiEdizione(), pubblicata = JSON.stringify(ed);
  await Promise.all([document.fonts.load('80px Knewave'), document.fonts.load('400 40px Poppins'), document.fonts.load('700 40px Poppins')]);
  frigo = new Image(); frigo.src = 'img/frigo.png'; await frigo.decode();
  await Promise.all(ed.rubriche.flatMap((r) => r.card).filter((k) => k.foto?.file).map(async (k) => {
    const img = new Image(); if (base) img.crossOrigin = 'anonymous'; // serve per poter scaricare la card
    img.src = k.foto.url = base + k.foto.file;
    try { await img.decode(); k.foto.img = img; } catch { /* senza foto resta la card di solo testo */ }
  }));
  for (const r of ed.rubriche) {
    let ultima = r.card.find((k) => k.foto?.img)?.foto;
    // Ogni card ha la sua copia, così spostare la foto in una non la sposta nelle altre.
    for (const k of r.card) { if (k.foto?.img) ultima = k.foto; else if (ultima && CON_FOTO.includes(k.tipo)) k.foto = { ...ultima }; }
  }
  try { await ripristinaFoto(ed); } catch { /* senza memoria restano le foto dell'edizione */ }
  for (const r of ed.rubriche) r.card.forEach((k, i) => {
    if (k.foto) try { Object.assign(k.foto, JSON.parse(localStorage.getItem(chiavePosto(ed, r, i)) || '{}')); } catch { /* resta centrata */ }
    k.originale = structuredClone(Object.fromEntries((CAMPI[k.tipo] || []).map((c) => [c, k[c]])));
    try { correggi(k, JSON.parse(localStorage.getItem(chiaveCapo(ed, r, i)) || (vecchia(ed, r, i) && localStorage.getItem('acapo:' + vecchia(ed, r, i))) || '{}')); } catch { /* niente da ripristinare */ }
  });
  for (const r of ed.rubriche) {
    r.card.forEach((k, i) => { try { if (localStorage.getItem(chiaveEtichetta(ed, r, i))) k.senzaEtichetta = true; } catch { /* resta */ } });
    try { if (localStorage.getItem(chiaveVia(ed, r)) && r.card.at(-1)?.tipo === 'chiusa') r.tolta = r.card.pop(); } catch { /* resta */ }
  }
  const giallo = (nome, tipo) => ({ id: tipo, nome, colore: '#ffbd59', card: [{ tipo }] });
  const sommario = el('section', 'pagina sommario');
  const testa = el('header'); testa.append(el('h2', '', 'Frigogames'), el('p', '', `${new Date(ed.data + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })} · N. ${ed.numero}`));
  const griglia = el('div', 'griglia'); sommario.append(testa, griglia);
  if (base) {
    const b = el('button', 'forte', 'Torna all’edizione online'); b.onclick = () => { location.search = ''; };
    testa.append(el('p', 'bozza', 'Bozza, non pubblicata'), b);
  } else if (inArchivio) {
    const b = el('button', 'forte', 'Torna all’ultima edizione'); b.onclick = () => { location.search = ''; };
    testa.append(el('p', 'bozza', 'Dall’archivio'), b);
  } else if (avviso) testa.append(el('p', 'bozza', avviso));
  else cercaBozza(pubblicata, testa);
  const apri = el('button', '', 'Archivio'); apri.onclick = apriArchivio;
  const info = el('button', '', 'Informazioni'); info.onclick = () => $('#info').showModal(); testa.append(apri, info);
  const rubriche = ed.rubriche.map((r) => paginaCarosello(r, ed, true));
  // Quando si toglie o si rimette una slide si rifà la pagina e si resta sull'ultima card.
  const monta = (i) => {
    rubriche[i].rifai = () => {
      const vecchia = rubriche[i], nuova = paginaCarosello(ed.rubriche[i], ed, true);
      pagine[pagine.indexOf(vecchia)] = nuova; rubriche[i] = nuova; monta(i); vecchia.replaceWith(nuova);
      const pista = nuova.querySelector('.pista'); pista.scrollLeft = pista.scrollWidth; pista.dispatchEvent(new Event('scroll'));
    };
  };
  rubriche.forEach((_, i) => monta(i));
  // In alto i caroselli consigliati con il perché, poi gli altri nell'ordine dell'edizione.
  const scelti = ed.rubriche.filter((r) => r.consigliato), ordine = [...scelti, ...ed.rubriche.filter((r) => !r.consigliato)];
  const riquadri = ordine.map((r, i) => {
    const prima = r.card[0], b = el('button', scelti.length ? (i < scelti.length ? 'riquadro grande' : 'riquadro') : i ? 'riquadro' : 'riquadro grande');
    b.style.setProperty('--c', r.colore); b.style.setProperty('--t', scuroSu(r.colore) ? '#111' : '#fff');
    const stato = el('em'), titolo = el('span');
    b.append(stato, el('small', '', testataDi(r)), titolo); if (r.consigliato) b.append(el('p', '', `Consigliato: ${r.consigliato}`));
    b.onclick = () => vai(rubriche[ed.rubriche.indexOf(r)]); griglia.append(b);
    return () => {
      const s = statoDi(ed, r), anteprima = prima.foto?.img?.src || prima.foto?.url;
      stato.textContent = s.testo; stato.className = s.tipo; titolo.textContent = (prima.titolo || r.nome).replaceAll('\n', ' ');
      if (anteprima) b.style.setProperty('--f', `url("${anteprima}")`);
    };
  });
  aggiornaSommario = () => riquadri.forEach((f) => f()); aggiornaSommario();
  const fine = paginaCarosello(giallo('Fine', 'chiusura'), ed, false), copia = el('button', '', 'Copia correzioni');
  copia.onclick = async () => {
    const t = await correzioni(ed);
    const detto = (x) => { copia.textContent = x; setTimeout(() => { copia.textContent = 'Copia correzioni'; }, 2500); };
    if (!t) return detto('Nessuna correzione');
    navigator.clipboard.writeText(t).then(() => detto('Copiate')).catch(() => detto('Copia non riuscita'));
  };
  fine.barra.append(copia);
  pagine = [sommario, ...rubriche, fine];
  $('#giornale').replaceChildren(...pagine);
  const meta = ed.rubriche.findIndex((r) => r.id === new URLSearchParams(location.search).get('vai'));
  if (meta >= 0) rubriche[meta].scrollIntoView({ block: 'nearest' });
}
// Un tocco fuori dal foglio lo chiude. Non vale dove si perderebbe quello che si sta scrivendo.
for (const d of document.querySelectorAll('dialog.basso')) d.addEventListener('click', (e) => {
  const r = d.getBoundingClientRect(); if (e.target === d && (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom)) d.close();
});
for (const b of document.querySelectorAll('[data-chiudi]')) b.onclick = () => b.closest('dialog').close();

avvia().catch((e) => { console.error(e); $('#giornale').textContent = 'Non riesco ad aprire l\'edizione. Ricarica la pagina.'; });

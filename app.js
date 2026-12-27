// Frigogames: legge l'edizione (JSON) e disegna ogni card 1080x1440.
// La card che vedi è la stessa immagine che scarichi.
const W = 1080, H = 1440, M = 80;
const $ = (s) => document.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
let frigo;

// Testo a capo; **così** diventa grassetto. Restituisce le righe.
function righe(ctx, testo, size, larghezza, grassetto) {
  let bold = grassetto; const out = [[]]; let x = 0;
  for (const pezzo of testo.split(/(\*\*|\s+)/)) {
    if (!pezzo) continue;
    if (pezzo === '**') { bold = !bold; continue; }
    ctx.font = `${bold ? 700 : 400} ${size}px Poppins`;
    const w = ctx.measureText(pezzo).width;
    if (/^\s+$/.test(pezzo)) { if (x) { out.at(-1).push({ t: ' ', bold, w }); x += w; } continue; }
    if (x && x + w > larghezza) { out.push([]); x = 0; }
    out.at(-1).push({ t: pezzo, bold, w }); x += w;
  }
  return out;
}
// Scrive un blocco; se è troppo alto riduce il corpo (minimo 44 px).
function blocco(ctx, testo, { y, size = 56, altezza = 600, grassetto = false, centro = false, colore }) {
  let r = righe(ctx, testo, size, W - 2 * M, grassetto);
  while (r.length * size * 1.3 > altezza && size > 44) { size -= 2; r = righe(ctx, testo, size, W - 2 * M, grassetto); }
  ctx.fillStyle = colore; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  r.forEach((riga, i) => {
    let x = centro ? (W - riga.reduce((s, p) => s + p.w, 0)) / 2 : M;
    for (const p of riga) { ctx.font = `${p.bold ? 700 : 400} ${size}px Poppins`; ctx.fillText(p.t, x, y + i * size * 1.3); x += p.w; }
  });
  return y + r.length * size * 1.3;
}
function titolo(ctx, t, y, size, colore) {
  ctx.fillStyle = colore; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  do { ctx.font = `${size}px Knewave`; size -= 2; } while (ctx.measureText(t).width > W - 2 * M);
  ctx.fillText(t, W / 2, y);
}
function disegna(card, rubrica, i, tot, ed) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const fondo = rubrica.colore, chiaro = fondo === '#ffbd59';
  const ink = chiaro ? '#111111' : '#ffffff';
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
  } else if (card.tipo === 'foto') {
    titolo(ctx, rubrica.nome.toUpperCase(), 100, 92, ink);
    ctx.fillStyle = '#fdeed1'; ctx.fillRect(0, 200, W, 700);
    blocco(ctx, card.segnaposto, { y: 520, size: 44, centro: true, colore: '#111' });
    blocco(ctx, card.testo, { y: 960, size: 64, altezza: 340, colore: ink });
  } else if (card.tipo === 'testo') {
    titolo(ctx, card.titolo.toUpperCase(), 190, 110, ink);
    blocco(ctx, card.testo, { y: 420, size: 62, altezza: 820, colore: ink });
  } else if (card.tipo === 'lista') {
    titolo(ctx, card.titolo.toUpperCase(), 180, 100, ink);
    card.voci.forEach(([nome, quando], n) => {
      const y = 380 + n * 270;
      blocco(ctx, nome, { y, size: 58, grassetto: true, altezza: 150, colore: ink });
      blocco(ctx, quando, { y: y + 90, size: 48, colore: ink });
    });
  } else if (card.tipo === 'domanda') {
    blocco(ctx, card.testo, { y: 180, size: 80, altezza: 460, grassetto: true, centro: true, colore: ink });
    ctx.drawImage(frigo, (W - 520) / 2, 690, 520, 520 * frigo.height / frigo.width);
  } else if (card.tipo === 'fonti') {
    titolo(ctx, 'FONTI', 190, 120, ink);
    const elenco = card.fonti.length ? card.fonti.map((f) => f.nome).join(', ') : 'Fonti non disponibili.';
    blocco(ctx, elenco, { y: 420, size: 56, altezza: 800, colore: ink });
  }
  ctx.fillStyle = ink; ctx.textBaseline = 'alphabetic'; ctx.font = '700 44px Poppins';
  if (tot > 1) {
    ctx.textAlign = 'left'; ctx.fillText(`${i + 1}/${tot}`, M, H - 60);
    if (i < tot - 1) { ctx.textAlign = 'right'; ctx.fillText('→', W - M, H - 60); }
  }
  ctx.textAlign = 'center'; ctx.font = '400 34px Poppins'; ctx.fillText('@frigogames', W / 2, H - 60);
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', [card.titolo, card.testo, card.voci?.join('. ')].filter(Boolean).join('. ').replaceAll('**', '') || rubrica.nome);
  return c;
}

const vai = (nodo) => nodo.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
let pagine = [];

function paginaCarosello(rubrica, ed, scaricabile) {
  const p = el('section', 'pagina'); p.append(el('div', 'testata', rubrica.nome));
  const pista = el('div', 'pista');
  rubrica.card.forEach((card, i) => { const s = el('div', 'slide'); s.append(disegna(card, rubrica, i, rubrica.card.length, ed)); pista.append(s);
    if (card.tipo === 'fonti' && card.fonti.length) {
      const nav = el('nav', 'link');
      for (const f of card.fonti) { const a = el('a', '', f.nome); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; nav.append(a); }
      s.classList.add('con-link'); s.append(nav);
    } });
  const barra = el('div', 'barra');
  const indice = () => Math.round(pista.scrollLeft / pista.clientWidth);
  p.sfoglia = (d) => pista.scrollTo({ left: (indice() + d) * pista.clientWidth, behavior: 'smooth' });
  if (rubrica.card.length > 1) {
    const indietro = el('button', '', '‹'), avanti = el('button', '', '›');
    indietro.ariaLabel = 'Card precedente'; avanti.ariaLabel = 'Card successiva';
    indietro.onclick = () => p.sfoglia(-1); avanti.onclick = () => p.sfoglia(1);
    barra.append(indietro, avanti);
  }
  const som = el('button', '', 'Sommario'); som.onclick = () => vai(pagine[1]); barra.append(som);
  if (scaricabile) { const s = el('button', 'forte', 'Scarica'); s.onclick = () => apriFoglio(rubrica, pista); barra.append(s); }
  p.append(pista, barra); return p;
}

// ---- Scarica per Instagram ----
const hashtagDi = (t) => t.match(/#[\p{L}\p{N}_]+/gu) || [];
const dici = (t) => { $('#stato').textContent = t; };

async function salva(file) {
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
}
async function apriFoglio(rubrica, pista) {
  const box = $('#immagini'); box.textContent = ''; dici('');
  const file = await Promise.all([...pista.querySelectorAll('canvas')].map((c, i) =>
    new Promise((ok) => c.toBlob((b) => ok(new File([b], `frigo-${rubrica.id}-${i + 1}.png`, { type: 'image/png' })), 'image/png'))));
  file.forEach((f, i) => {
    const fig = el('figure'), img = el('img'), b = el('button', '', `Salva ${i + 1}`);
    img.src = pista.querySelectorAll('canvas')[i].toDataURL('image/png'); img.alt = `Card ${i + 1}`;
    b.onclick = () => salva(f).then(() => dici(`Immagine ${i + 1}: richiesta inviata.`)).catch(() => dici('Salvataggio non riuscito. Tieni premuta l\'immagine per salvarla.'));
    fig.append(img, b); box.append(fig);
  });
  const share = $('#condividi');
  share.hidden = !navigator.canShare?.({ files: file });
  share.onclick = () => navigator.share({ files: file }).catch((e) => { if (e.name !== 'AbortError') dici('Qui la condivisione non è disponibile: usa i tasti Salva.'); });
  $('#caption').value = `${rubrica.caption}\n\n${rubrica.hashtag.slice(0, 5).map((h) => '#' + h).join(' ')}`;
  $('#foglio').showModal();
}
$('#chiudi').onclick = () => $('#foglio').close();
$('#copia').onclick = () => {
  const n = hashtagDi($('#caption').value).length;
  if (n > 5) return dici(`Ci sono ${n} hashtag: togline ${n - 5}.`);
  navigator.clipboard.writeText($('#caption').value).then(() => dici('Caption copiata.')).catch(() => { $('#caption').select(); dici('Copia a mano il testo selezionato.'); });
};
addEventListener('keydown', (e) => {
  if ($('#foglio').open) return;
  const g = $('#giornale'), n = Math.round(g.scrollTop / g.clientHeight);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') pagine[n].sfoglia?.(e.key === 'ArrowRight' ? 1 : -1);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const p = pagine[n + (e.key === 'ArrowDown' ? 1 : -1)]; if (p) vai(p); }
});

async function avvia() {
  const ed = await (await fetch('edizioni/ultima.json', { cache: 'no-cache' })).json();
  await Promise.all([document.fonts.load('80px Knewave'), document.fonts.load('400 40px Poppins'), document.fonts.load('700 40px Poppins')]);
  frigo = new Image(); frigo.src = 'img/frigo.png'; await frigo.decode();
  const giallo = (nome, tipo) => ({ id: tipo, nome, colore: '#ffbd59', card: [{ tipo }] });
  const cover = paginaCarosello(giallo('Scorri in su ↑', 'cover'), ed, false);
  const sommario = el('section', 'pagina sommario'); sommario.append(el('h2', '', 'Sommario'));
  const rubriche = ed.rubriche.map((r) => paginaCarosello(r, ed, true));
  ed.rubriche.forEach((r, i) => {
    const b = el('button', '', r.id.startsWith('news') ? `${r.nome} ${r.id.slice(4)}` : r.nome);
    b.style.setProperty('--c', r.colore); b.onclick = () => vai(rubriche[i]); sommario.append(b);
  });
  pagine = [cover, sommario, ...rubriche, paginaCarosello(giallo('Fine', 'chiusura'), ed, false)];
  $('#giornale').replaceChildren(...pagine);
}
avvia().catch((e) => { console.error(e); $('#giornale').textContent = 'Non riesco ad aprire l\'edizione. Ricarica la pagina.'; });

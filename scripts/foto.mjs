// Scarica le foto dell'edizione dentro il repository (lo lancia GitHub Actions).
// In una card: "foto": {"da": "cerca:parole"} (Wikimedia Commons, solo licenze libere)
// oppure "foto": {"da": "https://...", "credito": "© Editore"} da un sito in config.fonti_foto.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const UA = { 'User-Agent': 'Frigogames/1.0 (https://github.com/lucasalici/frigogames)' };
const LIBERA = /^(cc0|public domain|cc by(-sa)? )/i;
const config = JSON.parse(await readFile('config.json', 'utf8'));
const ed = JSON.parse(await readFile('edizioni/ultima.json', 'utf8'));
const pulito = (s = '') => s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 50);
const usate = new Set(ed.rubriche.flatMap((r) => r.card).map((k) => k.foto?.pagina).filter(Boolean));

// Wikimedia limita le richieste ravvicinate: si va piano e si riprova.
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function scarica(url) {
  for (let volta = 1; ; volta++) {
    await pausa(2000);
    const res = await fetch(url, { headers: UA });
    if (res.status !== 429 || volta === 4) { if (!res.ok) throw new Error(`risposta ${res.status}`); return res; }
    await pausa(1000 * Math.min(Number(res.headers.get('retry-after')) || 15 * volta, 60));
  }
}

async function commons(cerca) {
  const q = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${cerca} filetype:bitmap`,
    gsrnamespace: '6', gsrlimit: '10', prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '1600' });
  let r;
  for (let volta = 1; volta <= 6; volta++) {
    r = await (await scarica(`https://commons.wikimedia.org/w/api.php?${q}`)).json();
    if (!r.error) break;
    await pausa(20000);
  }
  if (r.error) throw new Error(`Commons: ${r.error.info}`);
  for (const p of Object.values(r.query?.pages || {}).sort((a, b) => a.index - b.index)) {
    const i = p.imageinfo?.[0], m = i?.extmetadata, licenza = m?.LicenseShortName?.value || '';
    if (!i || usate.has(i.descriptionurl) || i.width < 900 || !LIBERA.test(licenza)) continue;
    usate.add(i.descriptionurl);
    return { url: i.thumburl, pagina: i.descriptionurl, credito: `${pulito(m.Artist?.value) || 'Wikimedia Commons'} · ${licenza}` };
  }
  throw new Error('nessuna immagine libera');
}

for (const r of ed.rubriche) for (const [n, card] of r.card.entries()) {
  const f = card.foto;
  if (!f?.da || f.file) continue;
  try {
    let src;
    if (f.da.startsWith('cerca:')) {
      // più ricerche separate da | : si prende la prima che trova qualcosa
      let errore;
      for (const q of f.da.slice(6).split('|')) { try { src = await commons(q); break; } catch (e) { errore = e; } }
      if (!src) throw errore;
    } else {
      const u = new URL(f.da);
      if (u.protocol !== 'https:' || !(config.fonti_foto || []).includes(u.hostname)) throw new Error('sito non in config.fonti_foto');
      if (!f.credito) throw new Error('manca il credito');
      src = { url: f.da, pagina: f.da, credito: f.credito };
    }
    const res = await scarica(src.url);
    const tipo = (res.headers.get('content-type') || '').split(';')[0];
    const est = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[tipo];
    if (!res.ok || !est) throw new Error(`risposta ${res.status} ${tipo}`);
    const dati = Buffer.from(await res.arrayBuffer());
    if (dati.length > 8e6) throw new Error('file troppo grande');
    await mkdir(`img/foto/${ed.data}`, { recursive: true });
    f.file = `img/foto/${ed.data}/${r.id}-${n + 1}-${createHash('md5').update(src.url).digest('hex').slice(0, 6)}.${est}`;
    await writeFile(f.file, dati);
    f.credito = src.credito; f.pagina = src.pagina;
    console.log('ok', f.file, f.pagina);
  } catch (e) { console.log('senza foto', r.id, n + 1, e.message); }
}

const testo = JSON.stringify(ed, null, 1) + '\n';
await writeFile('edizioni/ultima.json', testo);
await writeFile(`edizioni/${ed.data}.json`, testo);

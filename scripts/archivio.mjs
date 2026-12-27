// Rifà edizioni/indice.json, l'elenco dell'archivio nell'app: node scripts/archivio.mjs
import { readdir, readFile, writeFile } from 'node:fs/promises';

const viste = new Map();
for (const nome of (await readdir('edizioni')).sort()) {
  if (!/^\d{4}-\d{2}-\d{2}(-n\d+)?\.json$/.test(nome)) continue;
  const ed = JSON.parse(await readFile('edizioni/' + nome, 'utf8'));
  viste.set(`${ed.data}:${ed.numero}`, {
    file: nome.slice(0, -5), data: ed.data, numero: ed.numero,
    rubriche: ed.rubriche.map((r) => ({
      id: r.id, nome: r.nome, colore: r.colore,
      testata: r.testata || (r.id.startsWith('news') ? 'FRIGO NEWS' : r.nome.toUpperCase()),
      titoli: r.card.map((c) => c.titolo || c.titoletto).filter(Boolean),
    })),
  });
}
const indice = [...viste.values()].sort((a, b) => b.data.localeCompare(a.data) || Number(b.numero) - Number(a.numero));
await writeFile('edizioni/indice.json', JSON.stringify(indice, null, 1) + '\n');
console.log(`Archivio: ${indice.length} edizioni`);

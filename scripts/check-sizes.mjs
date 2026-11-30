// Garde de taille : aucun fichier de code ni de style de plus de MAX lignes (on découpe en modules).
// Utilisé par `npm run sizes`, `npm run check` et la CI. Usage : node scripts/check-sizes.mjs [max]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MAX = Number(process.argv[2] ?? 400);
const ROOTS = ['src', 'tests', 'e2e', 'scripts'];
const CODE = /\.(ts|tsx|js|mjs|cjs|css)$/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (CODE.test(name)) yield p;
  }
}

const files = ROOTS.flatMap((r) => [...walk(r)]);
const sizes = files.map((f) => ({ f, n: readFileSync(f, 'utf8').split('\n').length - 1 })).sort((a, b) => b.n - a.n);
const over = sizes.filter((x) => x.n > MAX);
const top = sizes[0];
if (over.length) {
  console.error(`Fichiers de plus de ${MAX} lignes (à découper) :`);
  for (const { f, n } of over) console.error(`  ${n.toString().padStart(5)}  ${f}`);
  process.exit(1);
}
console.log(`${files.length} fichiers de code, tous sous ${MAX} lignes (le plus long : ${top.f}, ${top.n}).`);

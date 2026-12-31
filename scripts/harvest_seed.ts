// Reconstruit la seed embarquée (assets/seed/vins.json) à partir du catalogue SAQ.
//
//   npm run seed                       -> assets/seed/vins.json
//   npm run seed -- chemin/sortie.json -> ailleurs (release mensuelle)
//
// La liste des vins vient de data/saq_codes.txt : un code SAQ par ligne (à l'origine,
// les recommandations des Fidèles de Bacchus). Pour élargir la seed, il suffit d'y
// ajouter des codes. Une trentaine de requêtes, par lots de 100, avec une pause entre
// chacune : c'est un service public qu'on ne veut pas marteler.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { fetchFichesSaq, MAX_SKUS } from "../src/Cellier/Lookup/saqCatalog";
import type { FicheVin } from "../src/Cellier/Models/types";

const CODES = "data/saq_codes.txt";
const REFERENCE = "assets/seed/vins.json";
const sortie = process.argv[2] ?? REFERENCE;
const PAUSE_MS = 600;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const codes = [...new Set(readFileSync(CODES, "utf8").split(/\s+/).filter((c) => /^\d+$/.test(c)))];
  const vins: FicheVin[] = [];
  let lotsEchoues = 0;

  for (let i = 0; i < codes.length; i += MAX_SKUS) {
    const lot = codes.slice(i, i + MAX_SKUS);
    let fiches = await fetchFichesSaq(lot, 15000);
    if (!fiches.length) {
      // un lot entièrement vide est presque toujours une panne passagère, pas 100 produits retirés
      await pause(3000);
      fiches = await fetchFichesSaq(lot, 15000);
      if (!fiches.length) lotsEchoues++;
    }
    vins.push(...fiches.map((f) => ({ ...f, source: "seed" as const })));
    process.stdout.write(`\r${Math.min(i + MAX_SKUS, codes.length)}/${codes.length} codes, ${vins.length} fiches`);
    await pause(PAUSE_MS);
  }
  process.stdout.write("\n");

  // Garde-fou : ne jamais écraser une bonne seed par une récolte tronquée
  // (service en panne, en-têtes changés…). Les produits retirés du catalogue
  // expliquent une perte de 10 à 15 %, pas davantage.
  if (lotsEchoues > 0 || vins.length < codes.length * 0.6) {
    console.error(
      `Récolte incomplète : ${vins.length} fiches pour ${codes.length} codes, ${lotsEchoues} lot(s) sans réponse. Seed inchangée.`,
    );
    process.exit(1);
  }

  // Un vin retiré du catalogue reste dans la seed : c'est justement le genre de
  // bouteille qui dort encore au cellier. On repart donc de la seed de référence
  // (celle du dépôt) et on n'y remplace que ce que la SAQ vient de renvoyer.
  const recoltes = new Set(vins.map((v) => v.codeSaq));
  const conserves = seedExistante().filter((v) => !recoltes.has(v.codeSaq));
  vins.push(...conserves);

  vins.sort((a, b) => a.nom.localeCompare(b.nom, "fr") || String(a.codeSaq).localeCompare(String(b.codeSaq)));
  const version = new Date().toISOString().slice(0, 10);
  mkdirSync(dirname(sortie), { recursive: true });
  writeFileSync(sortie, JSON.stringify({ version, vins }));

  const sansCup = vins.filter((v) => !v.cup).length;
  console.log(
    `${vins.length} vins -> ${sortie} (version ${version}) : ${recoltes.size} à jour, ` +
      `${conserves.length} conservés car retirés du catalogue, ${sansCup} sans CUP.`,
  );
}

function seedExistante(): FicheVin[] {
  try {
    return JSON.parse(readFileSync(REFERENCE, "utf8")).vins ?? [];
  } catch {
    return [];
  }
}

main();

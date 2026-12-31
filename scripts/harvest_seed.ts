// Reconstruit la seed embarquée (assets/seed/vins.json) à partir du catalogue SAQ.
//
//   npm run seed                       -> assets/seed/vins.json
//   npm run seed -- chemin/sortie.json -> ailleurs (release mensuelle)
//
// Deux sources :
//  - Les Fidèles de Bacchus disent QUELS vins (leurs recommandations), avec leur cote
//    et leur fenêtre d'apogée. Une quinzaine de pages statiques.
//  - Le catalogue SAQ donne la fiche de chacun. Une trentaine de requêtes, par lots de 100.
// Une pause entre chaque requête : ce sont des services qu'on ne veut pas marteler.
//
// data/saq_codes.txt garde tous les codes déjà vus, un par ligne : un vin sorti des
// recommandations reste dans la seed. On peut aussi y ajouter des codes à la main.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import {
  codeSaqNormalise,
  fusionnerAvis,
  INDEX_BACCHUS,
  pagesBacchus,
  parseAvisBacchus,
  SITE_BACCHUS,
} from "../src/Cellier/Data/bacchus";
import { UA } from "../src/Cellier/Lookup/http";
import { fetchFichesSaq, MAX_SKUS } from "../src/Cellier/Lookup/saqCatalog";
import type { AvisBacchus, FicheVin } from "../src/Cellier/Models/types";

const CODES = "data/saq_codes.txt";
const REFERENCE = "assets/seed/vins.json";
const sortie = process.argv[2] ?? REFERENCE;
const PAUSE_MS = 600;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Les pages de Bacchus sont en windows-1252; null si la page ne répond pas. */
async function pageBacchus(page: string): Promise<string | null> {
  try {
    const rep = await fetch(SITE_BACCHUS + page, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(30000),
    });
    if (!rep.ok) return null;
    return new TextDecoder("windows-1252").decode(await rep.arrayBuffer());
  } catch {
    return null;
  }
}

/** Les avis publiés aujourd'hui. Vide si le site est en panne ou a changé de gabarit. */
async function recolterAvis(): Promise<Record<string, AvisBacchus>> {
  const index = await pageBacchus(INDEX_BACCHUS);
  if (!index) return {};
  const parPage: Array<Map<string, AvisBacchus>> = [];
  for (const page of ["Coupdecoeur.htm", ...pagesBacchus(index)]) {
    await pause(PAUSE_MS);
    const html = await pageBacchus(page);
    const avis = html ? parseAvisBacchus(html, page) : new Map<string, AvisBacchus>();
    parPage.push(avis);
    console.log(`Bacchus ${page} : ${html ? `${avis.size} avis` : "sans réponse"}`);
  }
  return fusionnerAvis(parPage);
}

async function main() {
  const reference = seedExistante();

  // Un avis déjà connu survit à une panne du site, ou au retrait du vin de ses pages.
  const avisDuJour = await recolterAvis();
  const avis: Record<string, AvisBacchus> = { ...(reference.avis ?? {}), ...avisDuJour };
  console.log(`Bacchus : ${Object.keys(avisDuJour).length} avis lus, ${Object.keys(avis).length} connus.`);

  const dejaVus = readFileSync(CODES, "utf8").split(/\s+/).filter((c) => /^\d+$/.test(c)).map(codeSaqNormalise);
  const codes = [...new Set([...dejaVus, ...Object.keys(avisDuJour)])];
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
  const conserves = reference.vins.filter((v) => !recoltes.has(v.codeSaq));
  vins.push(...conserves);

  vins.sort((a, b) => a.nom.localeCompare(b.nom, "fr") || String(a.codeSaq).localeCompare(String(b.codeSaq)));

  // Seuls les avis d'un vin présent dans la seed servent à quelque chose.
  const presents = new Set(vins.map((v) => v.codeSaq));
  const avisUtiles = Object.fromEntries(
    Object.entries(avis)
      .filter(([code]) => presents.has(code))
      .sort(([a], [b]) => a.localeCompare(b)),
  );

  const version = new Date().toISOString().slice(0, 10);
  mkdirSync(dirname(sortie), { recursive: true });
  writeFileSync(sortie, JSON.stringify({ version, vins, avis: avisUtiles }));

  // La liste des codes ne fait que grandir. En CI ce fichier n'est pas recommité :
  // la récolte suivante retrouvera de toute façon les codes sur les pages de Bacchus.
  const nouveaux = codes.filter((c) => !dejaVus.includes(c));
  if (nouveaux.length) {
    writeFileSync(CODES, [...codes].sort((a, b) => a.localeCompare(b)).join("\n") + "\n");
  }

  const sansCup = vins.filter((v) => !v.cup).length;
  console.log(
    `${vins.length} vins -> ${sortie} (version ${version}) : ${recoltes.size} à jour, ` +
      `${conserves.length} conservés car retirés du catalogue, ${sansCup} sans CUP, ` +
      `${nouveaux.length} nouveaux codes, ${Object.keys(avisUtiles).length} avis.`,
  );
}

function seedExistante(): { vins: FicheVin[]; avis?: Record<string, AvisBacchus> } {
  try {
    const json = JSON.parse(readFileSync(REFERENCE, "utf8"));
    return { vins: json.vins ?? [], avis: json.avis };
  } catch {
    return { vins: [] };
  }
}

main();

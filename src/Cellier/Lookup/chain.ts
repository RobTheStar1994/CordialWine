import { normalizeCup } from "../Models/cup";
import type { FicheVin } from "../Models/types";
import { seedFindByCup, seedSearchByName } from "../Data/seed";
import { lookupOff } from "./offLookup";
import { searchSaq } from "./saqSearch";
import { lookupWeb } from "./webLookup";

export interface DepsLookup {
  seedCup: (cup: string) => FicheVin | null;
  seedNom: (q: string) => FicheVin[];
  off: (cup: string) => Promise<FicheVin | null>;
  saqSearch: (phrase: string) => Promise<FicheVin[]>;
  web: (cup: string) => Promise<FicheVin | null>;
}

const DEFAUT: DepsLookup = {
  seedCup: seedFindByCup,
  seedNom: seedSearchByName,
  off: lookupOff,
  saqSearch: searchSaq,
  web: lookupWeb,
};

/** La SAQ indexe le CUP en GTIN-14 : le code scanné (EAN-13/UPC-A) ne matche pas tel quel. */
export const cupPourSaq = (cup: string) => normalizeCup(cup).padStart(14, "0");

/**
 * seed -> recherche SAQ -> Open Food Facts -> web. La première réponse gagne.
 * La SAQ passe avant Open Food Facts : ses fiches sont plus riches et le cellier
 * est québécois; OFF sert surtout aux bouteilles achetées ailleurs.
 */
export async function lookupParCup(
  cup: string,
  deps: DepsLookup = DEFAUT,
): Promise<FicheVin | null> {
  const local = deps.seedCup(cup);
  if (local) return local;

  // Un CUP désigne un seul produit : plusieurs résultats = recherche plein texte hors sujet.
  const cands = await deps.saqSearch(cupPourSaq(cup));
  if (cands.length === 1) return { ...cands[0], cup: normalizeCup(cup) };

  const off = await deps.off(cup);
  if (off) return off;

  return deps.web(cup);
}

/** Candidats pour une recherche par nom : seed puis SAQ, dédupliqués par code SAQ. */
export async function rechercherParNom(
  nom: string,
  deps: DepsLookup = DEFAUT,
): Promise<FicheVin[]> {
  const locaux = deps.seedNom(nom);
  const vus = new Set(locaux.map((f) => f.codeSaq).filter(Boolean));
  const resultats = [...locaux];
  for (const cand of await deps.saqSearch(nom)) {
    if (vus.has(cand.codeSaq)) continue;
    vus.add(cand.codeSaq);
    resultats.push(cand);
  }
  return resultats;
}

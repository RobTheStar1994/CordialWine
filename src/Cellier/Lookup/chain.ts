import { normalizeCup, porteLeCup } from "../Models/cup";
import type { FicheVin } from "../Models/types";
import { seedFindByCode, seedFindByCup, seedSearchByName } from "../Data/seed";
import { lookupOff } from "./offLookup";
import { fetchFichesSaq, MAX_SKUS, searchSaq } from "./saqCatalog";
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
 * seed -> SAQ -> Open Food Facts -> web. La première réponse gagne.
 * La SAQ passe avant Open Food Facts : ses fiches sont plus riches et le cellier
 * est québécois; OFF sert surtout aux bouteilles achetées ailleurs.
 */
export async function lookupParCup(
  cup: string,
  deps: DepsLookup = DEFAUT,
): Promise<FicheVin | null> {
  const local = deps.seedCup(cup);
  if (local) return local;

  // La recherche est plein texte : on ne retient qu'un produit qui porte vraiment ce code.
  const saq = (await deps.saqSearch(cupPourSaq(cup))).find((f) => porteLeCup(f, cup));
  if (saq) return saq;

  const off = await deps.off(cup);
  if (off) return off;

  return deps.web(cup);
}

/**
 * Les fiches d'une série de codes SAQ (liste d'achats collée, prix à rafraîchir) :
 * la seed d'abord, une seule requête SAQ par centaine pour le reste. Un code
 * introuvable est simplement absent du résultat.
 */
export async function fichesParCodeSaq(
  codes: string[],
  seedCode: (code: string) => FicheVin | null = seedFindByCode,
  saq: (codes: string[]) => Promise<FicheVin[]> = fetchFichesSaq,
): Promise<Map<string, FicheVin>> {
  const fiches = new Map<string, FicheVin>();
  const absents: string[] = [];
  for (const code of new Set(codes)) {
    const locale = seedCode(code);
    if (locale) fiches.set(code, locale);
    else absents.push(code);
  }
  for (let i = 0; i < absents.length; i += MAX_SKUS) {
    for (const fiche of await saq(absents.slice(i, i + MAX_SKUS))) {
      if (fiche.codeSaq) fiches.set(fiche.codeSaq, fiche);
    }
  }
  return fiches;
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

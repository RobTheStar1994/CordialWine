import type { FicheVin } from "../Models/types";
import { seedFindByCup, seedSearchByName } from "../Data/seed";
import { lookupOff } from "./offLookup";
import { searchSaq, fetchFicheSaq } from "./saqSearch";
import { lookupWeb } from "./webLookup";

export interface DepsLookup {
  seedCup: (cup: string) => FicheVin | null;
  seedNom: (q: string) => FicheVin[];
  off: (cup: string) => Promise<FicheVin | null>;
  saqSearch: (phrase: string) => Promise<Array<{ nom: string; codeSaq: string }>>;
  saqFiche: (codeSaq: string) => Promise<FicheVin | null>;
  web: (cup: string) => Promise<FicheVin | null>;
}

const DEFAUT: DepsLookup = {
  seedCup: seedFindByCup,
  seedNom: seedSearchByName,
  off: lookupOff,
  saqSearch: searchSaq,
  saqFiche: fetchFicheSaq,
  web: lookupWeb,
};

/** seed -> Open Food Facts -> recherche SAQ -> web. La première réponse gagne. */
export async function lookupParCup(
  cup: string,
  deps: DepsLookup = DEFAUT,
): Promise<FicheVin | null> {
  const local = deps.seedCup(cup);
  if (local) return local;

  const off = await deps.off(cup);
  if (off) return off;

  // le moteur SAQ indexe parfois le CUP comme texte
  const cands = await deps.saqSearch(cup);
  if (cands.length === 1) {
    const f = await deps.saqFiche(cands[0].codeSaq);
    if (f) return f;
  }

  return deps.web(cup);
}

/** Candidats seed + fiches SAQ, dédupliqués par codeSaq/CUP. */
export async function lookupParNom(
  nom: string,
  deps: DepsLookup = DEFAUT,
): Promise<FicheVin[]> {
  const locaux = deps.seedNom(nom);
  const vus = new Set(locaux.map((f) => f.codeSaq ?? f.cup ?? f.nom));
  const resultats = [...locaux];
  for (const cand of await deps.saqSearch(nom)) {
    if (vus.has(cand.codeSaq)) continue;
    const f = await deps.saqFiche(cand.codeSaq);
    if (f && !vus.has(f.codeSaq ?? "")) {
      vus.add(f.codeSaq ?? f.nom);
      resultats.push(f);
    }
  }
  return resultats;
}

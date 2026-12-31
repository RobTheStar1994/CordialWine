import { normalizeCup } from "../Models/cup";
import type { AvisBacchus, FicheVin } from "../Models/types";

export interface SeedJson {
  version: string;
  vins: FicheVin[];
  /** Avis des Fidèles de Bacchus, par code SAQ. Absent des seeds d'avant janvier 2027. */
  avis?: Record<string, AvisBacchus>;
}

const sansAccents = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

let version = "";
let parCup = new Map<string, FicheVin>();
let parCode = new Map<string, FicheVin>();
let avisParCode: Record<string, AvisBacchus> = {};
let tous: Array<{ vin: FicheVin; nomNorm: string }> = [];

/** Charge/remplace la seed en mémoire. Sans argument : la seed embarquée. */
export function chargerSeed(json: SeedJson = require("../../../assets/seed/vins.json")): void {
  version = json.version;
  parCup = new Map();
  parCode = new Map();
  // Une seed sans avis (release publiée par une récolte d'avant janvier 2027, ou
  // un jour où Bacchus ne répondait pas) ne fait pas oublier ceux qu'on a déjà.
  if (json.avis) avisParCode = json.avis;
  tous = [];
  for (const v of json.vins) {
    if (v.codeSaq) parCode.set(v.codeSaq, v);
    // les anciens CUP aussi : une vieille bouteille porte souvent un code que la SAQ a remplacé
    for (const cup of [v.cup, ...(v.cups ?? [])]) {
      if (cup) parCup.set(normalizeCup(cup), v);
    }
    tous.push({ vin: v, nomNorm: sansAccents(v.nom) });
  }
}

export function seedVersion(): string {
  return version;
}

export function seedFindByCup(cup: string): FicheVin | null {
  return parCup.get(normalizeCup(cup)) ?? null;
}

export function seedFindByCode(codeSaq: string): FicheVin | null {
  return parCode.get(codeSaq) ?? null;
}

/** L'avis des Fidèles de Bacchus sur ce produit, s'ils l'ont recommandé. */
export function seedAvis(codeSaq: string | null | undefined): AvisBacchus | null {
  return (codeSaq && avisParCode[codeSaq]) || null;
}

/** Insensible aux accents et à la casse; tous les mots de la requête doivent apparaître. */
export function seedSearchByName(q: string, limite = 10): FicheVin[] {
  const mots = sansAccents(q).split(/\s+/).filter(Boolean);
  if (!mots.length) return [];
  const resultats: FicheVin[] = [];
  for (const { vin, nomNorm } of tous) {
    if (mots.every((m) => nomNorm.includes(m))) {
      resultats.push(vin);
      if (resultats.length >= limite) break;
    }
  }
  return resultats;
}

import { normalizeCup } from "../Models/cup";
import type { FicheVin } from "../Models/types";

export interface SeedJson {
  version: string;
  vins: FicheVin[];
}

const sansAccents = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

let version = "";
let parCup = new Map<string, FicheVin>();
let tous: Array<{ vin: FicheVin; nomNorm: string }> = [];

/** Charge/remplace la seed en mémoire. Sans argument : la seed embarquée. */
export function chargerSeed(json: SeedJson = require("../../../assets/seed/vins.json")): void {
  version = json.version;
  parCup = new Map();
  tous = [];
  for (const v of json.vins) {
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

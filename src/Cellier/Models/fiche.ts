import type { FicheVin, Vin } from "./types";

/** La fiche d'un vin du cellier, sans son identité ni son suivi. */
export function ficheDe(vin: Vin): FicheVin {
  const { id: _id, majLe: _majLe, supprime: _supprime, ...fiche } = vin;
  return fiche;
}

/** Fiche vierge (saisie manuelle), avec les champs connus en surcharge. */
export function ficheVide(connu: Partial<FicheVin> = {}): FicheVin {
  return {
    cup: null,
    codeSaq: null,
    nom: "",
    millesimeFiche: null,
    pays: null,
    region: null,
    appellation: null,
    cepages: null,
    alcool: null,
    tauxSucre: null,
    couleur: null,
    format: null,
    particularite: null,
    prix: null,
    photoUrl: null,
    source: "manuel",
    ...connu,
  };
}

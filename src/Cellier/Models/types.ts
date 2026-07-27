export type SourceFiche = "seed" | "off" | "saq" | "web" | "manuel";

/** Fiche produit d'un vin. Créée au premier scan, immuable en pratique. */
export interface FicheVin {
  cup: string | null; // CUP normalisé; null pour une saisie manuelle sans code
  codeSaq: string | null;
  nom: string;
  millesimeFiche: number | null; // millésime affiché par la source (indicatif seulement)
  pays: string | null;
  region: string | null;
  appellation: string | null;
  cepages: string | null;
  alcool: string | null;
  tauxSucre: string | null;
  couleur: string | null;
  format: string | null;
  particularite: string | null;
  prix: number | null;
  photoUrl: string | null;
  source: SourceFiche;
}

/** Une entrée de cave. Le millésime vit ici, jamais sur la FicheVin. */
export interface Bouteille {
  id: string;
  vinId: string;
  millesime: number | null;
  quantite: number;
  emplacement: string;
  dateAchat: string | null; // ISO yyyy-mm-dd
  prixPaye: number | null;
  boireDe: number | null; // année de début de la fenêtre de consommation
  boireA: number | null; // année de fin
  statut: "enCave" | "bue";
  notes: string;
}

export interface Degustation {
  id: string;
  bouteilleId: string;
  date: string; // ISO
  auteurUid: string;
  note: number | null; // sur 5
  commentaire: string;
  accompagnement: string;
}

export interface Souhait {
  id: string;
  nomRecherche: string;
  vinId: string | null;
  statut: "aResoudre" | "resolu" | "achete";
}

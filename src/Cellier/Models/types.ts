export type SourceFiche = "seed" | "off" | "saq" | "web" | "manuel";

/** Fiche produit d'un vin, telle que renvoyée par la chaîne de lookup. */
export interface FicheVin {
  cup: string | null; // CUP normalisé le plus récent; null pour une saisie manuelle sans code
  /** Tous les CUP connus du produit, du plus récent au plus ancien (la SAQ garde l'historique). */
  cups?: string[];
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

/**
 * Porté par tout enregistrement du cellier. Rien ne s'en sert encore : c'est ce qui
 * permettra de greffer une synchronisation familiale (dernière écriture gagne) sans
 * migrer les données — d'où aussi la suppression logique plutôt que physique.
 */
export interface Suivi {
  majLe: number; // Date.now() de la dernière modification
  supprime?: boolean;
}

/** Un cellier nommé (« Sous-sol », « Chalet »…). */
export interface Cave extends Suivi {
  id: string;
  nom: string;
}

/** Un vin connu du cellier : la fiche, plus une identité stable. */
export interface Vin extends FicheVin, Suivi {
  id: string;
}

/** Un lot de bouteilles identiques. Le millésime vit ici, jamais sur la fiche. */
export interface Bouteille extends Suivi {
  id: string;
  vinId: string;
  caveId: string;
  millesime: number | null;
  quantite: number;
  emplacement: string; // texte libre : tablette, casier…
  dateAchat: string | null; // ISO yyyy-mm-dd
  prixPaye: number | null; // par bouteille
  boireDe: number | null; // année de début de la fenêtre de consommation
  boireA: number | null; // année de fin
  statut: "enCave" | "bue";
  notes: string;
}

/** Une bouteille bue. Nom et millésime sont copiés : l'historique survit au lot. */
export interface Degustation extends Suivi {
  id: string;
  bouteilleId: string;
  nomVin: string;
  millesime: number | null;
  date: string; // ISO yyyy-mm-dd
  note: number | null; // sur 5
  commentaire: string;
}

/** Un vin à acheter. `fiche` est null tant que le nom n'a pas été associé à un produit. */
export interface Souhait extends Suivi {
  id: string;
  nom: string;
  fiche: FicheVin | null;
}

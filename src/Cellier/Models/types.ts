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
  /** Potentiel de garde selon la SAQ : « Prêt à boire », « À boire ou à garder 6 ans suivant le millésime ». */
  garde?: string;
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

/**
 * Une zone d'un cellier : un compartiment d'un cellier à deux températures, une
 * armoire, un mur de casiers… Dessinée comme un rectangle, avec ses tablettes.
 */
export interface Zone {
  id: string;
  nom: string;
  tablettes: number; // nombre de tablettes, numérotées de 1 (en haut) à n
  capacite: number | null; // bouteilles par tablette, si on veut voir les places libres
}

/** Un cellier nommé (« Sous-sol », « Chalet »…). */
export interface Cave extends Suivi {
  id: string;
  nom: string;
  /** Plan du cellier. Absent tant qu'il n'a pas été décrit : l'emplacement reste alors du texte libre. */
  zones?: Zone[];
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
  /** Place sur le plan du cellier, s'il en a un. */
  zoneId?: string | null;
  tablette?: number | null; // numéro de tablette dans la zone, à partir de 1
  emplacement: string; // texte libre, en complément : « au fond », « caisse en bois »…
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
  /** Ce qu'on voulait se rappeler : prix visé, garde, pourquoi ce vin. */
  note?: string;
}

/**
 * L'avis des Fidèles de Bacchus sur un vin : la cote sur 100 et la fenêtre d'apogée,
 * données pour le millésime dégusté. Seuls ces chiffres et le lien vers la critique
 * sont repris — le texte reste sur leur site.
 */
export interface AvisBacchus {
  note: number | null;
  millesime: number | null; // millésime dégusté; null pour un vin non millésimé
  boireDe: number | null;
  boireA: number | null;
  page: string; // chemin sur fidelesdebacchus.com, ancre comprise
}

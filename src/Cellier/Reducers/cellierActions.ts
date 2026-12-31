import { normalizeCup } from "../Models/cup";
import type { Bouteille, Cave, FicheVin, Souhait, Suivi, Vin, Zone } from "../Models/types";
import type { EtatCellier } from "./cellierReducer";

export const SET_CELLIER = "SET_CELLIER";
export const CREATE_CAVE = "CREATE_CAVE";
export const UPDATE_CAVE = "UPDATE_CAVE";
export const SET_ZONES_CAVE = "SET_ZONES_CAVE";
export const DELETE_CAVE = "DELETE_CAVE";
export const SET_SELECTED_CAVE = "SET_SELECTED_CAVE";
export const ADD_BOUTEILLE = "ADD_BOUTEILLE";
export const UPDATE_BOUTEILLE = "UPDATE_BOUTEILLE";
export const DELETE_BOUTEILLE = "DELETE_BOUTEILLE";
export const ADJUST_QUANTITE = "ADJUST_QUANTITE";
export const DRINK_BOUTEILLE = "DRINK_BOUTEILLE";
export const DELETE_DEGUSTATION = "DELETE_DEGUSTATION";
export const ADD_SOUHAITS = "ADD_SOUHAITS";
export const DELETE_SOUHAIT = "DELETE_SOUHAIT";
export const SET_FOYER = "SET_FOYER";
export const MERGE_DISTANT = "MERGE_DISTANT";

/** Les collections du cellier partagées entre les appareils d'un foyer. */
export const COLLECTIONS_SYNC = ["caves", "vins", "bouteilles", "degustations", "souhaits"] as const;
export type CollectionSync = (typeof COLLECTIONS_SYNC)[number];
export type Enregistrement = Suivi & { id: string };

/** Identifiant local. Chaîne, unique sur un appareil et très probablement entre appareils. */
export const nouvelId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const aujourdhui = () => {
  const d = new Date();
  const deux = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
};

/**
 * Deux scans du même produit doivent retomber sur le même vin. L'identité vient du
 * code SAQ quand il existe : un produit change de CUP au fil des ans, pas de code SAQ.
 * Sinon du CUP; une saisie manuelle sans aucun code reçoit un identifiant neuf.
 */
export function vinIdPour(fiche: FicheVin): string {
  return identiteConnue(fiche) ?? `vin-${nouvelId()}`;
}

/** L'identité que porte la fiche elle-même; null pour une saisie manuelle sans code. */
export function identiteConnue(fiche: Pick<FicheVin, "codeSaq" | "cup">): string | null {
  if (fiche.codeSaq) return `saq-${fiche.codeSaq}`;
  if (fiche.cup) return `cup-${normalizeCup(fiche.cup)}`;
  return null;
}

/** Les champs du lot que l'utilisateur saisit. */
export type SaisieBouteille = Pick<
  Bouteille,
  | "caveId"
  | "zoneId"
  | "tablette"
  | "millesime"
  | "quantite"
  | "emplacement"
  | "dateAchat"
  | "prixPaye"
  | "boireDe"
  | "boireA"
  | "notes"
>;

/** Remplace tout le cellier (import d'une sauvegarde). */
export const setCellier = (cellier: EtatCellier) => ({ type: SET_CELLIER, cellier }) as const;

export const createCave = ({ id = nouvelId(), nom = "" }) =>
  ({ type: CREATE_CAVE, cave: { id, nom, majLe: Date.now() } as Cave }) as const;

export const updateCave = ({ id = "", nom = "" }) =>
  ({ type: UPDATE_CAVE, id, nom, majLe: Date.now() }) as const;

/** Remplace le plan d'un cellier (ses zones et leurs tablettes). */
export const setZonesCave = ({ id = "", zones = [] as Zone[] }) =>
  ({ type: SET_ZONES_CAVE, id, zones, majLe: Date.now() }) as const;

/** Les bouteilles du cellier supprimé sont déplacées vers le cellier par défaut. */
export const deleteCave = ({ id = "" }) => ({ type: DELETE_CAVE, id, majLe: Date.now() }) as const;

/** null = tous les celliers. */
export const setSelectedCave = ({ id = null as string | null }) =>
  ({ type: SET_SELECTED_CAVE, id }) as const;

/** Ajoute un lot; crée le vin s'il est inconnu, sinon rafraîchit sa fiche. */
export const addBouteille = ({
  id = nouvelId(),
  fiche,
  saisie,
  souhaitId,
}: {
  id?: string;
  fiche: FicheVin;
  saisie: SaisieBouteille;
  souhaitId?: string; // souhait exaucé par cet achat, à retirer de la liste
}) => {
  const majLe = Date.now();
  const vin: Vin = { ...fiche, id: vinIdPour(fiche), majLe };
  const bouteille: Bouteille = { ...saisie, id, vinId: vin.id, statut: "enCave", majLe };
  return { type: ADD_BOUTEILLE, vin, bouteille, souhaitId } as const;
};

export const updateBouteille = ({
  id = "",
  fiche,
  saisie,
}: {
  id: string;
  fiche: FicheVin;
  saisie: SaisieBouteille;
}) => ({ type: UPDATE_BOUTEILLE, id, fiche, saisie, majLe: Date.now() }) as const;

export const deleteBouteille = ({ id = "" }) =>
  ({ type: DELETE_BOUTEILLE, id, majLe: Date.now() }) as const;

export const adjustQuantite = ({ id = "", delta = 1 }) =>
  ({ type: ADJUST_QUANTITE, id, delta, majLe: Date.now() }) as const;

/** Retire une bouteille du lot et consigne la dégustation. */
export const drinkBouteille = ({
  id = "",
  note = null as number | null,
  commentaire = "",
  date = aujourdhui(),
}) =>
  ({
    type: DRINK_BOUTEILLE,
    id,
    degustation: { id: nouvelId(), note, commentaire, date },
    majLe: Date.now(),
  }) as const;

export const deleteDegustation = ({ id = "" }) =>
  ({ type: DELETE_DEGUSTATION, id, majLe: Date.now() }) as const;

export const addSouhaits = (entrees: Array<{ nom: string; fiche?: FicheVin | null; note?: string }>) => {
  const majLe = Date.now();
  const souhaits: Souhait[] = entrees
    .filter((e) => e.nom.trim())
    .map((e) => ({
      id: nouvelId(),
      nom: e.nom.trim(),
      fiche: e.fiche ?? null,
      // absente plutôt que vide : un champ de moins à stocker et à synchroniser
      ...(e.note?.trim() ? { note: e.note.trim() } : {}),
      majLe,
    }));
  return { type: ADD_SOUHAITS, souhaits } as const;
};

export const deleteSouhait = ({ id = "" }) =>
  ({ type: DELETE_SOUHAIT, id, majLe: Date.now() }) as const;

/** Foyer (cellier familial) auquel cet appareil est relié; null = cellier strictement local. */
export const setFoyer = ({ id = null as string | null }) => ({ type: SET_FOYER, id }) as const;

/** Enregistrements reçus d'un autre appareil. Le reducer ne garde que les plus récents. */
export const mergeDistant = (collection: CollectionSync, enregistrements: Enregistrement[]) =>
  ({ type: MERGE_DISTANT, collection, enregistrements }) as const;

export type ActionCellier =
  | ReturnType<typeof setCellier>
  | ReturnType<typeof createCave>
  | ReturnType<typeof updateCave>
  | ReturnType<typeof setZonesCave>
  | ReturnType<typeof deleteCave>
  | ReturnType<typeof setSelectedCave>
  | ReturnType<typeof addBouteille>
  | ReturnType<typeof updateBouteille>
  | ReturnType<typeof deleteBouteille>
  | ReturnType<typeof adjustQuantite>
  | ReturnType<typeof drinkBouteille>
  | ReturnType<typeof deleteDegustation>
  | ReturnType<typeof addSouhaits>
  | ReturnType<typeof deleteSouhait>
  | ReturnType<typeof setFoyer>
  | ReturnType<typeof mergeDistant>;

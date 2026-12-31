import type { Bouteille, Cave, Degustation, Souhait, Suivi, Vin } from "../Models/types";
import { sansAccents } from "../Logic/cave";
import { fusionner } from "../Sync/merge";
import {
  identiteConnue,
  ADD_BOUTEILLE,
  ADD_SOUHAITS,
  ADJUST_QUANTITE,
  CREATE_CAVE,
  DELETE_BOUTEILLE,
  DELETE_CAVE,
  DELETE_DEGUSTATION,
  DELETE_SOUHAIT,
  DRINK_BOUTEILLE,
  MERGE_DISTANT,
  SET_CELLIER,
  SET_FOYER,
  SET_SELECTED_CAVE,
  SET_ZONES_CAVE,
  UPDATE_BOUTEILLE,
  UPDATE_CAVE,
  type ActionCellier,
  type Enregistrement,
} from "./cellierActions";

/** Toujours présent, jamais supprimable : il recueille les bouteilles des celliers supprimés. */
export const DEFAULT_CAVE_ID = "cave-defaut";

export interface EtatCellier {
  caves: Cave[];
  vins: Vin[];
  bouteilles: Bouteille[];
  degustations: Degustation[];
  souhaits: Souhait[];
  selectedCaveId: string | null; // null = tous les celliers
  /** Cellier familial auquel cet appareil est relié (voir Sync/); null = local seulement. */
  foyerId: string | null;
}

export const initialState: EtatCellier = {
  caves: [{ id: DEFAULT_CAVE_ID, nom: "My Cellar", majLe: 0 }],
  vins: [],
  bouteilles: [],
  degustations: [],
  souhaits: [],
  selectedCaveId: null,
  foyerId: null,
};

/** Suppression logique : l'enregistrement reste pour qu'une synchro future la propage. */
function marquerSupprime<T extends Suivi & { id: string }>(liste: T[], id: string, majLe: number): T[] {
  return liste.map((e) => (e.id === id ? { ...e, supprime: true, majLe } : e));
}

function modifierBouteille(
  state: EtatCellier,
  id: string,
  modifier: (b: Bouteille) => Bouteille,
): EtatCellier {
  return { ...state, bouteilles: state.bouteilles.map((b) => (b.id === id ? modifier(b) : b)) };
}

/** Une sauvegarde peut venir d'une version antérieure : on complète ce qui manque. */
function normaliser(cellier: Partial<EtatCellier>, actuel: EtatCellier): EtatCellier {
  // le foyer et le cellier affiché sont des réglages de cet appareil, pas des données
  const etat = {
    ...initialState,
    ...cellier,
    foyerId: actuel.foyerId,
    selectedCaveId: actuel.selectedCaveId,
  };
  const aDefaut = etat.caves.some((c) => c.id === DEFAULT_CAVE_ID && !c.supprime);
  return aDefaut ? etat : { ...etat, caves: [...initialState.caves, ...etat.caves] };
}

export default (state: EtatCellier = initialState, action: ActionCellier): EtatCellier => {
  switch (action.type) {
    case SET_CELLIER:
      return normaliser(action.cellier, state);

    case CREATE_CAVE:
      return { ...state, caves: [...state.caves, action.cave] };

    case UPDATE_CAVE:
      return {
        ...state,
        caves: state.caves.map((c) =>
          c.id === action.id ? { ...c, nom: action.nom, majLe: action.majLe } : c,
        ),
      };

    case SET_ZONES_CAVE:
      // Les lots qui pointaient vers une zone ou une tablette retirée ne sont pas
      // touchés : le plan les montre simplement comme « non placés ».
      return {
        ...state,
        caves: state.caves.map((c) =>
          c.id === action.id ? { ...c, zones: action.zones, majLe: action.majLe } : c,
        ),
      };

    case DELETE_CAVE:
      if (action.id === DEFAULT_CAVE_ID) return state;
      return {
        ...state,
        caves: marquerSupprime(state.caves, action.id, action.majLe),
        bouteilles: state.bouteilles.map((b) =>
          b.caveId === action.id ? { ...b, caveId: DEFAULT_CAVE_ID, majLe: action.majLe } : b,
        ),
        selectedCaveId: state.selectedCaveId === action.id ? null : state.selectedCaveId,
      };

    case SET_SELECTED_CAVE:
      return { ...state, selectedCaveId: action.id };

    case ADD_BOUTEILLE: {
      const { vin, bouteille, souhaitId } = action;
      const connu = state.vins.some((v) => v.id === vin.id);
      // Le vin acheté quitte la liste de souhaits, qu'on soit passé par elle (souhaitId)
      // ou par un scan : même produit, ou à défaut de produit associé, même nom.
      const nom = sansAccents(vin.nom).trim();
      const exauce = (s: Souhait) =>
        !s.supprime &&
        (s.id === souhaitId ||
          (s.fiche && identiteConnue(s.fiche) === vin.id) ||
          sansAccents(s.nom).trim() === nom);
      return {
        ...state,
        vins: connu ? state.vins.map((v) => (v.id === vin.id ? vin : v)) : [...state.vins, vin],
        bouteilles: [...state.bouteilles, bouteille],
        souhaits: state.souhaits.some(exauce)
          ? state.souhaits.map((s) => (exauce(s) ? { ...s, supprime: true, majLe: bouteille.majLe } : s))
          : state.souhaits,
      };
    }

    case UPDATE_BOUTEILLE: {
      const lot = state.bouteilles.find((b) => b.id === action.id);
      if (!lot) return state;
      const { saisie, fiche, majLe } = action;
      return {
        ...state,
        // la fiche est partagée : la corriger sur un lot la corrige sur tous les millésimes
        vins: state.vins.map((v) => (v.id === lot.vinId ? { ...v, ...fiche, majLe } : v)),
        bouteilles: state.bouteilles.map((b) =>
          b.id === action.id
            ? { ...b, ...saisie, statut: saisie.quantite > 0 ? "enCave" : "bue", majLe }
            : b,
        ),
      };
    }

    case DELETE_BOUTEILLE:
      return { ...state, bouteilles: marquerSupprime(state.bouteilles, action.id, action.majLe) };

    case ADJUST_QUANTITE:
      return modifierBouteille(state, action.id, (b) => {
        const quantite = Math.max(0, b.quantite + action.delta);
        return { ...b, quantite, statut: quantite > 0 ? "enCave" : "bue", majLe: action.majLe };
      });

    case DRINK_BOUTEILLE: {
      const lot = state.bouteilles.find((b) => b.id === action.id);
      if (!lot || lot.quantite < 1) return state;
      const vin = state.vins.find((v) => v.id === lot.vinId);
      const quantite = lot.quantite - 1;
      const degustation: Degustation = {
        ...action.degustation,
        bouteilleId: lot.id,
        nomVin: vin?.nom ?? "",
        millesime: lot.millesime,
        majLe: action.majLe,
      };
      return {
        ...modifierBouteille(state, lot.id, (b) => ({
          ...b,
          quantite,
          statut: quantite > 0 ? "enCave" : "bue",
          majLe: action.majLe,
        })),
        degustations: [...state.degustations, degustation],
      };
    }

    case DELETE_DEGUSTATION:
      return {
        ...state,
        degustations: marquerSupprime(state.degustations, action.id, action.majLe),
      };

    case ADD_SOUHAITS:
      return { ...state, souhaits: [...state.souhaits, ...action.souhaits] };

    case SET_FOYER:
      return { ...state, foyerId: action.id };

    case MERGE_DISTANT: {
      const locaux: Enregistrement[] = state[action.collection];
      const fusion = fusionner(locaux, action.enregistrements);
      return fusion === locaux ? state : { ...state, [action.collection]: fusion };
    }

    case DELETE_SOUHAIT:
      return { ...state, souhaits: marquerSupprime(state.souhaits, action.id, action.majLe) };
  }
  return state;
};

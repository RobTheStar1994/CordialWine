import { collection, doc, onSnapshot, writeBatch, type Firestore } from "firebase/firestore";

import {
  COLLECTIONS_SYNC,
  mergeDistant,
  type ActionCellier,
  type CollectionSync,
  type Enregistrement,
} from "../Reducers/cellierActions";
import type { EtatCellier } from "../Reducers/cellierReducer";
import { aEnvoyer, estEnregistrement } from "./merge";
import type { StatutSync } from "./statut";

// Le cellier de référence reste la slice Redux de l'appareil (persistée, donc
// disponible sans réseau). Ce moteur la tient en miroir avec Firestore :
//
//   foyers/{code}/{caves|vins|bouteilles|degustations|souhaits}/{id}
//
// - réception : tout ce que le serveur a de plus récent est fusionné dans la slice;
// - envoi : tout ce que la slice a de plus récent (ou que le serveur n'a pas) part.
//
// Rien n'est mémorisé entre deux lancements : à chaque démarrage, la différence est
// recalculée à partir de l'état réel du serveur. Une écriture perdue (app fermée
// hors ligne) est donc simplement renvoyée la fois suivante.
//
// Ne dépend que du SDK Firebase, pas de React Native : voir scripts/sync_emulator_check.ts.

/** Ce dont le moteur a besoin d'un store Redux. */
export interface StoreCellier {
  getState(): { cellier: EtatCellier };
  dispatch(action: ActionCellier): unknown;
  subscribe(ecouteur: () => void): () => void;
}

// Chaque écriture fait lire le foyer par les règles de sécurité, et Firestore limite
// ces lectures à 20 par lot. Elles sont en principe mises en cache d'une écriture à
// l'autre, mais l'émulateur ne permet pas de le vérifier : on reste sous la limite.
const TAILLE_LOT = 20;
const DELAI_ENVOI_MS = 300; // regroupe les rafales (import, collage d'une liste)
const DELAI_RELANCE_MS = 15000; // avant de rouvrir une écoute que Firestore a abandonnée

/** Démarre la synchro du foyer. Rend la fonction qui l'arrête. */
export function demarrerSync(
  db: Firestore,
  foyerId: string,
  store: StoreCellier,
  surStatut: (statut: Partial<StatutSync>) => void = () => {},
): () => void {
  // identifiant -> `majLe` de la version que le serveur détient, par collection
  const connus = Object.fromEntries(
    COLLECTIONS_SYNC.map((c) => [c, new Map<string, number>()]),
  ) as Record<CollectionSync, Map<string, number>>;
  // Une collection n'est « prête » qu'après une réponse du serveur. Avant, on ignore
  // ce qu'il détient : envoyer nos versions risquerait d'en écraser de plus récentes.
  const pretes = new Set<CollectionSync>();
  let arrete = false;
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let envoiEnCours = false;
  let aRefaire = false;

  const signalerErreur = (e: unknown) => {
    if (arrete) return;
    const refuse = (e as any)?.code === "permission-denied";
    surStatut({
      etat: "erreur",
      message: refuse
        ? "This phone is no longer a member of the family cellar. Leave it, then join again with the invite code."
        : ((e as any)?.message ?? String(e)),
    });
  };

  const envoyer = async () => {
    if (arrete) return;
    if (envoiEnCours) {
      aRefaire = true;
      return;
    }
    envoiEnCours = true;
    const ecritures: Array<[CollectionSync, Enregistrement]> = [];
    const cellier = store.getState().cellier;
    for (const c of pretes) {
      for (const e of aEnvoyer<Enregistrement>(cellier[c], connus[c])) ecritures.push([c, e]);
    }
    try {
      for (let i = 0; i < ecritures.length; i += TAILLE_LOT) {
        const tranche = ecritures.slice(i, i + TAILLE_LOT);
        const lot = writeBatch(db);
        for (const [c, e] of tranche) lot.set(doc(db, "foyers", foyerId, c, e.id), e);
        // Hors ligne, commit() reste en attente jusqu'au retour du réseau : on note
        // tout de suite ce qui est parti pour ne pas le remettre dans le lot suivant.
        const avant = tranche.map(([c, e]) => [c, e.id, connus[c].get(e.id)] as const);
        for (const [c, e] of tranche) connus[c].set(e.id, e.majLe);
        try {
          await lot.commit();
        } catch (e) {
          for (const [c, id, majLe] of avant) {
            if (majLe === undefined) connus[c].delete(id);
            else connus[c].set(id, majLe);
          }
          throw e;
        }
      }
      if (ecritures.length && !arrete) {
        surStatut({ etat: "actif", message: null, dernierEchange: Date.now() });
      }
    } catch (e) {
      signalerErreur(e);
    } finally {
      envoiEnCours = false;
      if (aRefaire) {
        aRefaire = false;
        planifierEnvoi();
      }
    }
  };

  const planifierEnvoi = () => {
    if (arrete) return;
    clearTimeout(minuterie);
    minuterie = setTimeout(envoyer, DELAI_ENVOI_MS);
  };

  const desabonnements = new Map<CollectionSync, () => void>();
  const relances = new Map<CollectionSync, ReturnType<typeof setTimeout>>();

  const ecouter = (c: CollectionSync) => {
    const desabonner = onSnapshot(
      collection(db, "foyers", foyerId, c),
      // avec les métadonnées : on est prévenu du passage « cache » -> « serveur »
      // même quand aucun document ne change (foyer vide, ou déjà à jour)
      { includeMetadataChanges: true },
      (instantane) => {
        if (arrete) return;
        const recus: Enregistrement[] = [];
        for (const changement of instantane.docChanges()) {
          const e = changement.doc.data();
          if (changement.type === "removed") connus[c].delete(changement.doc.id);
          else if (estEnregistrement(e)) {
            // La valeur du serveur telle quelle, même plus ancienne que la nôtre :
            // c'est ce qui fera repartir notre version au prochain envoi.
            connus[c].set(e.id, e.majLe);
            recus.push(e);
          }
        }
        if (recus.length) store.dispatch(mergeDistant(c, recus));
        if (!instantane.metadata.fromCache) {
          const premiere = !pretes.has(c);
          pretes.add(c);
          if (pretes.size === COLLECTIONS_SYNC.length && (premiere || recus.length)) {
            surStatut({ etat: "actif", message: null, dernierEchange: Date.now() });
          }
        }
        planifierEnvoi();
      },
      (erreur) => {
        // Firestore ne rappelle ici que pour une erreur définitive : cette écoute est
        // morte. Les coupures de réseau, elles, sont réessayées par le SDK sans bruit.
        signalerErreur(erreur);
        if (arrete || (erreur as any)?.code === "permission-denied") return;
        // On ne sait plus ce que le serveur détient : on repart d'une écoute neuve,
        // et rien ne sera envoyé pour cette collection avant sa première réponse.
        pretes.delete(c);
        connus[c].clear();
        relances.set(c, setTimeout(() => ecouter(c), DELAI_RELANCE_MS));
      },
    );
    desabonnements.set(c, desabonner);
  };
  COLLECTIONS_SYNC.forEach(ecouter);


  const desabonnerStore = store.subscribe(planifierEnvoi);

  return () => {
    arrete = true;
    clearTimeout(minuterie);
    desabonnerStore();
    relances.forEach((relance) => clearTimeout(relance));
    desabonnements.forEach((desabonner) => desabonner());
  };
}

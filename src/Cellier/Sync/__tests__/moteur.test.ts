import { combineReducers, legacy_createStore } from "redux";

import { ficheVide } from "../../Models/fiche";
import {
  addBouteille,
  addSouhaits,
  adjustQuantite,
  type Enregistrement,
  type SaisieBouteille,
} from "../../Reducers/cellierActions";
import cellierReducer, { DEFAULT_CAVE_ID } from "../../Reducers/cellierReducer";
import { ligneSelector } from "../../Utils/selectors";
import { demarrerSync, type StoreCellier } from "../moteur";
import type { StatutSync } from "../statut";

// Firestore simulé : on joue le serveur à la main, pour décider de l'ordre exact des
// événements (réponse du cache puis du serveur, envoi en attente, écoute qui meurt).
// Le comportement réel du SDK est couvert par scripts/sync_emulator_check.ts.

interface Ecoute {
  collection: string;
  suivant: (instantane: unknown) => void;
  erreur: (e: unknown) => void;
  active: boolean;
}
interface Lot {
  chemins: string[];
  donnees: Enregistrement[];
  resoudre: () => void;
  rejeter: (e: unknown) => void;
}
const mockEcoutes: Ecoute[] = [];
const mockLots: Lot[] = [];

jest.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...segments: string[]) => ({ chemin: segments.join("/") }),
  doc: (_db: unknown, ...segments: string[]) => ({ chemin: segments.join("/") }),
  onSnapshot: (ref: { chemin: string }, _options: unknown, suivant: any, erreur: any) => {
    const ecoute = { collection: ref.chemin.split("/").pop()!, suivant, erreur, active: true };
    mockEcoutes.push(ecoute);
    return () => {
      ecoute.active = false;
    };
  },
  writeBatch: () => {
    const lot: Lot = { chemins: [], donnees: [], resoudre: () => {}, rejeter: () => {} };
    return {
      set: (ref: { chemin: string }, donnees: Enregistrement) => {
        lot.chemins.push(ref.chemin);
        lot.donnees.push(donnees);
      },
      // un envoi reste en attente tant que le « serveur » n'a pas répondu, comme hors ligne
      commit: () =>
        new Promise<void>((resoudre, rejeter) => {
          lot.resoudre = resoudre;
          lot.rejeter = rejeter;
          mockLots.push(lot);
        }),
    };
  },
}));

const COLLECTIONS = ["caves", "vins", "bouteilles", "degustations", "souhaits"];
const FOYER = "K7QM4TXP";

const saisie: SaisieBouteille = {
  caveId: DEFAULT_CAVE_ID,
  millesime: 2022,
  quantite: 2,
  emplacement: "",
  dateAchat: null,
  prixPaye: null,
  boireDe: null,
  boireA: null,
  notes: "",
};
const guigal = ficheVide({ codeSaq: "290296", nom: "E. Guigal Côtes du Rhône", source: "saq" });

function nouveauStore() {
  const store = legacy_createStore(combineReducers({ cellier: cellierReducer }));
  return store as unknown as StoreCellier & { getState(): any };
}

const ecouteActive = (collection: string) => {
  const ecoute = [...mockEcoutes].reverse().find((e) => e.collection === collection && e.active);
  if (!ecoute) throw new Error(`aucune écoute active sur ${collection}`);
  return ecoute;
};

/** Le serveur (ou le cache local, `duCache`) rend l'état d'une collection. */
function repondre(collection: string, documents: Enregistrement[] = [], duCache = false) {
  ecouteActive(collection).suivant({
    docChanges: () => documents.map((d) => ({ type: "added", doc: { id: d.id, data: () => d } })),
    metadata: { fromCache: duCache },
  });
}
const repondrePartout = (duCache = false) => COLLECTIONS.forEach((c) => repondre(c, [], duCache));

/** Laisse passer le regroupement des envois, et les promesses en cours. */
const laisserEnvoyer = () => jest.advanceTimersByTimeAsync(400);

let statuts: Array<Partial<StatutSync>>;
const surStatut = (s: Partial<StatutSync>) => statuts.push(s);

beforeEach(() => {
  jest.useFakeTimers();
  mockEcoutes.length = 0;
  mockLots.length = 0;
  statuts = [];
});
afterEach(() => jest.useRealTimers());

test("rien ne part tant que le serveur n'a pas dit ce qu'il détient", async () => {
  const store = nouveauStore();
  store.dispatch(addBouteille({ id: "b1", fiche: guigal, saisie }));
  demarrerSync({} as any, FOYER, store, surStatut);
  expect(mockEcoutes.map((e) => e.collection)).toEqual(COLLECTIONS);

  // hors ligne, Firestore ne rend que son cache (vide) : ce n'est pas l'état du serveur
  repondrePartout(true);
  await laisserEnvoyer();
  expect(mockLots).toHaveLength(0);

  // le serveur répond, vide : tout le cellier local monte
  repondrePartout();
  await laisserEnvoyer();
  expect(mockLots).toHaveLength(1);
  expect(mockLots[0].chemins.sort()).toEqual([
    `foyers/${FOYER}/bouteilles/b1`,
    `foyers/${FOYER}/caves/${DEFAULT_CAVE_ID}`,
    `foyers/${FOYER}/vins/saq-290296`,
  ]);
  expect(statuts).toContainEqual(expect.objectContaining({ etat: "actif" }));
});

test("une version plus récente sur le serveur est reçue, et la nôtre ne l'écrase pas", async () => {
  const store = nouveauStore();
  store.dispatch(addBouteille({ id: "b1", fiche: guigal, saisie }));
  const locale = store.getState().cellier.bouteilles[0];
  demarrerSync({} as any, FOYER, store);

  repondre("bouteilles", [{ ...locale, quantite: 9, majLe: locale.majLe + 1000 } as Enregistrement]);
  repondre("vins", store.getState().cellier.vins);
  repondre("caves", store.getState().cellier.caves);
  await laisserEnvoyer();

  expect(ligneSelector(store.getState(), "b1")?.quantite).toBe(9);
  expect(mockLots).toHaveLength(0); // rien à envoyer : le serveur a tout, en aussi récent ou mieux
});

test("une version plus ancienne sur le serveur est remplacée par la nôtre", async () => {
  const store = nouveauStore();
  store.dispatch(addBouteille({ id: "b1", fiche: guigal, saisie }));
  const locale = store.getState().cellier.bouteilles[0];
  demarrerSync({} as any, FOYER, store);

  repondre("bouteilles", [{ ...locale, quantite: 9, majLe: locale.majLe - 1000 } as Enregistrement]);
  await laisserEnvoyer();

  expect(ligneSelector(store.getState(), "b1")?.quantite).toBe(2);
  expect(mockLots).toHaveLength(1);
  expect(mockLots[0].donnees).toMatchObject([{ id: "b1", quantite: 2 }]);
});

test("pendant qu'un envoi attend le réseau, les nouveautés suivent sans doublon", async () => {
  const store = nouveauStore();
  store.dispatch(addBouteille({ id: "b1", fiche: guigal, saisie }));
  demarrerSync({} as any, FOYER, store);
  repondrePartout();
  await laisserEnvoyer();
  expect(mockLots).toHaveLength(1); // en attente : le « serveur » n'a pas répondu

  store.dispatch(addSouhaits([{ nom: "Paterna Chianti" }]));
  await laisserEnvoyer();
  expect(mockLots).toHaveLength(1); // un seul envoi à la fois

  mockLots[0].resoudre();
  await laisserEnvoyer();
  expect(mockLots).toHaveLength(2);
  // le second lot ne contient que la nouveauté, pas ce qui est déjà parti
  expect(mockLots[1].donnees).toMatchObject([{ nom: "Paterna Chianti" }]);
});

test("un envoi refusé est signalé, puis retenté au changement suivant", async () => {
  const store = nouveauStore();
  store.dispatch(addBouteille({ id: "b1", fiche: guigal, saisie }));
  demarrerSync({} as any, FOYER, store, surStatut);
  repondrePartout();
  await laisserEnvoyer();

  mockLots[0].rejeter(new Error("quota dépassé"));
  await laisserEnvoyer();
  expect(statuts).toContainEqual(expect.objectContaining({ etat: "erreur", message: "quota dépassé" }));

  store.dispatch(adjustQuantite({ id: "b1", delta: 1 }));
  await laisserEnvoyer();
  expect(mockLots).toHaveLength(2);
  // tout ce qui avait échoué repart, pas seulement la dernière modification
  expect(mockLots[1].chemins).toHaveLength(3);
  expect(mockLots[1].donnees).toContainEqual(expect.objectContaining({ id: "b1", quantite: 3 }));
});

test("une écoute abandonnée par Firestore est rouverte, sans rien envoyer à l'aveugle", async () => {
  const store = nouveauStore();
  demarrerSync({} as any, FOYER, store, surStatut);
  repondrePartout();
  await laisserEnvoyer();
  mockLots[0].resoudre(); // le cellier par défaut
  await laisserEnvoyer();

  const morte = ecouteActive("bouteilles");
  morte.erreur(Object.assign(new Error("flux interrompu"), { code: "unavailable" }));
  morte.active = false;
  expect(statuts).toContainEqual(expect.objectContaining({ etat: "erreur", message: "flux interrompu" }));

  // un lot ajouté entre-temps attend : on ne sait plus ce que le serveur détient
  store.dispatch(addBouteille({ id: "b1", fiche: guigal, saisie }));
  await laisserEnvoyer();
  const lotsBouteilles = () => mockLots.filter((l) => l.chemins.some((c) => c.includes("/bouteilles/")));
  expect(lotsBouteilles()).toHaveLength(0);
  mockLots.forEach((l) => l.resoudre()); // le vin, lui, est parti : sa collection est saine
  expect(mockLots.some((l) => l.chemins.some((c) => c.includes("/vins/")))).toBe(true);

  await jest.advanceTimersByTimeAsync(15000);
  expect(ecouteActive("bouteilles")).not.toBe(morte); // nouvelle écoute
  repondre("bouteilles");
  await laisserEnvoyer();
  expect(lotsBouteilles()).toHaveLength(1);
  expect(statuts[statuts.length - 1]).toMatchObject({ etat: "actif" });
});

test("accès refusé : pas de relance, et un message qui dit quoi faire", async () => {
  const store = nouveauStore();
  demarrerSync({} as any, FOYER, store, surStatut);
  const avant = mockEcoutes.length;
  const ecoute = ecouteActive("bouteilles");
  ecoute.erreur(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }));

  await jest.advanceTimersByTimeAsync(60000);
  expect(mockEcoutes).toHaveLength(avant);
  expect(statuts[statuts.length - 1]).toMatchObject({
    etat: "erreur",
    message: expect.stringContaining("no longer a member"),
  });
});

test("l'arrêt coupe tout : écoutes fermées, plus aucun envoi", async () => {
  const store = nouveauStore();
  const arreter = demarrerSync({} as any, FOYER, store, surStatut);
  repondrePartout();
  arreter();
  expect(mockEcoutes.every((e) => !e.active)).toBe(true);

  store.dispatch(addBouteille({ id: "b1", fiche: guigal, saisie }));
  await jest.advanceTimersByTimeAsync(60000);
  expect(mockLots).toHaveLength(0);
});

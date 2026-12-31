import { ficheVide } from "../../Models/fiche";
import {
  addBouteille,
  mergeDistant,
  setCellier,
  setFoyer,
  setSelectedCave,
  type SaisieBouteille,
} from "../../Reducers/cellierActions";
import reducer, { DEFAULT_CAVE_ID, initialState } from "../../Reducers/cellierReducer";
import { cellierSelector, ligneSelector, lignesCaveSelector } from "../../Utils/selectors";
import { aEnvoyer, estEnregistrement, fusionner } from "../merge";

const e = (id: string, majLe: number, extra: object = {}) => ({ id, majLe, ...extra });

test("fusionner : le plus récent gagne, l'inconnu s'ajoute, l'ancien est ignoré", () => {
  const locaux = [e("a", 10, { v: "local" }), e("b", 10, { v: "local" })];
  const fusion = fusionner(locaux, [
    e("a", 20, { v: "distant" }), // plus récent : remplace
    e("b", 5, { v: "distant" }), // plus ancien : ignoré
    e("c", 1, { v: "distant" }), // inconnu : ajouté
  ]);
  expect(fusion).toEqual([e("a", 20, { v: "distant" }), e("b", 10, { v: "local" }), e("c", 1, { v: "distant" })]);
  expect(locaux[0]).toEqual(e("a", 10, { v: "local" })); // l'entrée n'est pas modifiée
});

test("fusionner rend la même liste quand rien ne change (écho de nos propres écritures)", () => {
  const locaux = [e("a", 10)];
  expect(fusionner(locaux, [e("a", 10), e("a", 3)])).toBe(locaux);
  expect(fusionner(locaux, [])).toBe(locaux);
});

test("fusionner : une suppression se propage, et se fait battre par une modification plus récente", () => {
  expect(fusionner([e("a", 10)], [e("a", 20, { supprime: true })])).toEqual([e("a", 20, { supprime: true })]);
  expect(fusionner([e("a", 30)], [e("a", 20, { supprime: true })])).toEqual([e("a", 30)]);
});

test("fusionner écarte ce qui n'a pas la forme d'un enregistrement", () => {
  const locaux = [e("a", 10)];
  const douteux = [null, {}, { id: "x" }, { id: "", majLe: 5 }, { id: "y", majLe: "demain" }, { majLe: 5 }];
  expect(fusionner(locaux, douteux as any)).toBe(locaux);
  expect(douteux.some(estEnregistrement)).toBe(false);
});

test("aEnvoyer : ce que le serveur n'a pas, ou a en plus ancien", () => {
  const locaux = [e("neuf", 10), e("modifie", 20), e("a-jour", 10), e("en-retard", 5)];
  const connus = new Map([
    ["modifie", 10],
    ["a-jour", 10],
    ["en-retard", 9],
  ]);
  expect(aEnvoyer(locaux, connus).map((x) => x.id)).toEqual(["neuf", "modifie"]);
});

// --- côté reducer -------------------------------------------------------------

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
const racine = (cellier: typeof initialState) => ({ cellier });

test("MERGE_DISTANT : un lot reçu d'un autre appareil apparaît au cellier", () => {
  const ailleurs = reducer(initialState, addBouteille({ id: "b1", fiche: guigal, saisie }));
  let ici = reducer(initialState, mergeDistant("bouteilles", ailleurs.bouteilles));
  // le lot est arrivé avant son vin : pas encore affichable, et ça ne casse rien
  expect(lignesCaveSelector(racine(ici))).toEqual([]);
  ici = reducer(ici, mergeDistant("vins", ailleurs.vins));
  expect(lignesCaveSelector(racine(ici))).toMatchObject([{ id: "b1", quantite: 2, vin: { nom: guigal.nom } }]);
});

test("MERGE_DISTANT : une version distante plus ancienne ne touche pas à l'état", () => {
  const ici = reducer(initialState, addBouteille({ id: "b1", fiche: guigal, saisie }));
  const ancienne = { ...ici.bouteilles[0], quantite: 99, majLe: ici.bouteilles[0].majLe - 1000 };
  expect(reducer(ici, mergeDistant("bouteilles", [ancienne]))).toBe(ici);
  const recente = { ...ancienne, majLe: ici.bouteilles[0].majLe + 1000 };
  const apres = reducer(ici, mergeDistant("bouteilles", [recente]));
  expect(ligneSelector(racine(apres), "b1")?.quantite).toBe(99);
});

test("le foyer est un réglage de l'appareil : ni restauré, ni exporté", () => {
  const relie = [setFoyer({ id: "K7QM4TXP" }), setSelectedCave({ id: DEFAULT_CAVE_ID })].reduce(reducer, initialState);
  expect(relie.foyerId).toBe("K7QM4TXP");

  // une sauvegarde ne contient pas le code d'invitation…
  expect(cellierSelector(racine(relie)).foyerId).toBeNull();
  // …et en restaurer une ne délie pas l'appareil, ni ne le relie au foyer d'un autre
  const restaure = reducer(relie, setCellier({ ...initialState, foyerId: "AUTREFOY" }));
  expect(restaure.foyerId).toBe("K7QM4TXP");
  expect(restaure.selectedCaveId).toBe(DEFAULT_CAVE_ID);
});

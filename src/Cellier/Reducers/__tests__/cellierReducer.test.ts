import { ficheVide } from "../../Models/fiche";
import {
  degustationsSelector,
  lignesCaveSelector,
  ligneSelector,
  souhaitsSelector,
  cavesSelector,
} from "../../Utils/selectors";
import {
  addBouteille,
  addSouhaits,
  adjustQuantite,
  createCave,
  deleteBouteille,
  deleteCave,
  deleteSouhait,
  drinkBouteille,
  setCellier,
  setSelectedCave,
  updateBouteille,
  updateCave,
  vinIdPour,
  type ActionCellier,
  type SaisieBouteille,
} from "../cellierActions";
import reducer, { DEFAULT_CAVE_ID, initialState, type EtatCellier } from "../cellierReducer";

const guigal = ficheVide({
  cup: "3536650591003",
  codeSaq: "290296",
  nom: "E. Guigal Côtes du Rhône",
  couleur: "Blanc",
  prix: 24.85,
  source: "saq",
});

const saisie = (over: Partial<SaisieBouteille> = {}): SaisieBouteille => ({
  caveId: DEFAULT_CAVE_ID,
  millesime: 2023,
  quantite: 2,
  emplacement: "Rack 3",
  dateAchat: "2026-12-31",
  prixPaye: 24.85,
  boireDe: null,
  boireA: null,
  notes: "",
  ...over,
});

const jouer = (actions: ActionCellier[], depart: EtatCellier = initialState) =>
  actions.reduce(reducer, depart);

const racine = (cellier: EtatCellier) => ({ cellier });

test("état initial : un cellier par défaut, vide", () => {
  const etat = reducer(undefined, { type: "@@INIT" } as any);
  expect(cavesSelector(racine(etat)).map((c) => c.id)).toEqual([DEFAULT_CAVE_ID]);
  expect(lignesCaveSelector(racine(etat))).toEqual([]);
});

test("vinIdPour : le code SAQ d'abord, puis le CUP, sinon un identifiant neuf", () => {
  expect(vinIdPour(guigal)).toBe("saq-290296");
  // le même produit scanné par son ancien code-barres reste le même vin
  expect(vinIdPour({ ...guigal, cup: "3536650000192" })).toBe("saq-290296");
  expect(vinIdPour({ ...guigal, codeSaq: null, cup: "03536650591003" })).toBe("cup-3536650591003");
  const maison = ficheVide({ nom: "Vin du beau-frère" });
  expect(vinIdPour(maison)).not.toBe(vinIdPour(maison));
});

test("deux lots du même vin partagent une seule fiche", () => {
  const etat = jouer([
    addBouteille({ id: "b1", fiche: guigal, saisie: saisie({ millesime: 2022 }) }),
    addBouteille({ id: "b2", fiche: guigal, saisie: saisie({ millesime: 2023, quantite: 6 }) }),
  ]);
  expect(etat.vins).toHaveLength(1);
  const lignes = lignesCaveSelector(racine(etat));
  expect(lignes.map((l) => [l.id, l.millesime, l.quantite, l.vin.nom, l.cave?.nom])).toEqual([
    ["b1", 2022, 2, "E. Guigal Côtes du Rhône", "My Cellar"],
    ["b2", 2023, 6, "E. Guigal Côtes du Rhône", "My Cellar"],
  ]);
});

test("boire une bouteille : décompte, historique, et sortie du cellier à zéro", () => {
  let etat = jouer([
    addBouteille({ id: "b1", fiche: guigal, saisie: saisie({ quantite: 2 }) }),
    drinkBouteille({ id: "b1", note: 4, commentaire: "Avec le saumon", date: "2026-12-31" }),
  ]);
  expect(ligneSelector(racine(etat), "b1")).toMatchObject({ quantite: 1, statut: "enCave" });
  expect(degustationsSelector(racine(etat))).toMatchObject([
    {
      bouteilleId: "b1",
      nomVin: "E. Guigal Côtes du Rhône",
      millesime: 2023,
      note: 4,
      commentaire: "Avec le saumon",
      date: "2026-12-31",
    },
  ]);

  etat = jouer([drinkBouteille({ id: "b1" })], etat);
  expect(lignesCaveSelector(racine(etat))).toEqual([]); // plus au cellier…
  expect(ligneSelector(racine(etat), "b1")).toMatchObject({ quantite: 0, statut: "bue" }); // …mais consultable
  expect(degustationsSelector(racine(etat))).toHaveLength(2);

  // rien à boire : ni quantité négative, ni dégustation fantôme
  etat = jouer([drinkBouteille({ id: "b1" })], etat);
  expect(ligneSelector(racine(etat), "b1")?.quantite).toBe(0);
  expect(degustationsSelector(racine(etat))).toHaveLength(2);
});

test("racheter un vin bu le remet au cellier", () => {
  const etat = jouer([
    addBouteille({ id: "b1", fiche: guigal, saisie: saisie({ quantite: 1 }) }),
    drinkBouteille({ id: "b1" }),
    adjustQuantite({ id: "b1", delta: 3 }),
  ]);
  expect(lignesCaveSelector(racine(etat))).toMatchObject([{ id: "b1", quantite: 3, statut: "enCave" }]);
});

test("modifier un lot corrige aussi la fiche partagée", () => {
  const etat = jouer([
    addBouteille({ id: "b1", fiche: guigal, saisie: saisie() }),
    addBouteille({ id: "b2", fiche: guigal, saisie: saisie({ millesime: 2021 }) }),
    updateBouteille({
      id: "b1",
      fiche: { ...guigal, appellation: "Côtes du Rhône" },
      saisie: saisie({ quantite: 5, boireDe: 2026, boireA: 2029 }),
    }),
  ]);
  expect(ligneSelector(racine(etat), "b1")).toMatchObject({ quantite: 5, boireDe: 2026, boireA: 2029 });
  expect(ligneSelector(racine(etat), "b2")).toMatchObject({
    quantite: 2,
    vin: { appellation: "Côtes du Rhône" },
  });
});

test("supprimer un lot le retire des listes mais garde sa trace (synchro future)", () => {
  const etat = jouer([
    addBouteille({ id: "b1", fiche: guigal, saisie: saisie() }),
    deleteBouteille({ id: "b1" }),
  ]);
  expect(lignesCaveSelector(racine(etat))).toEqual([]);
  expect(ligneSelector(racine(etat), "b1")).toBeUndefined();
  expect(etat.bouteilles).toMatchObject([{ id: "b1", supprime: true }]);
});

test("celliers : créer, renommer, supprimer en rapatriant les bouteilles", () => {
  let etat = jouer([
    createCave({ id: "chalet", nom: "Chalet" }),
    updateCave({ id: "chalet", nom: "Chalet du lac" }),
    setSelectedCave({ id: "chalet" }),
    addBouteille({ id: "b1", fiche: guigal, saisie: saisie({ caveId: "chalet" }) }),
  ]);
  expect(cavesSelector(racine(etat)).map((c) => c.nom)).toEqual(["My Cellar", "Chalet du lac"]);
  expect(ligneSelector(racine(etat), "b1")?.cave?.nom).toBe("Chalet du lac");

  etat = jouer([deleteCave({ id: "chalet" })], etat);
  expect(cavesSelector(racine(etat)).map((c) => c.id)).toEqual([DEFAULT_CAVE_ID]);
  expect(ligneSelector(racine(etat), "b1")?.caveId).toBe(DEFAULT_CAVE_ID);
  expect(etat.selectedCaveId).toBeNull();

  // le cellier par défaut ne se supprime pas
  etat = jouer([deleteCave({ id: DEFAULT_CAVE_ID })], etat);
  expect(cavesSelector(racine(etat))).toHaveLength(1);
});

test("souhaits : ajout en lot, retrait, et retrait automatique à l'achat", () => {
  let etat = jouer([
    addSouhaits([{ nom: "  Mas Lou Faugères Aksou " }, { nom: "" }, { nom: guigal.nom, fiche: guigal }]),
  ]);
  const souhaits = souhaitsSelector(racine(etat));
  expect(souhaits.map((s) => [s.nom, !!s.fiche])).toEqual([
    ["E. Guigal Côtes du Rhône", true],
    ["Mas Lou Faugères Aksou", false],
  ]);

  etat = jouer(
    [
      addBouteille({ id: "b1", fiche: guigal, saisie: saisie(), souhaitId: souhaits[0].id }),
      deleteSouhait({ id: souhaits[1].id }),
    ],
    etat,
  );
  expect(souhaitsSelector(racine(etat))).toEqual([]);
  expect(lignesCaveSelector(racine(etat))).toHaveLength(1);
});

test("souhaits : un achat fait hors de la liste retire quand même le souhait du même vin", () => {
  const perrin = ficheVide({ codeSaq: "363457", nom: "Famille Perrin Réserve" });
  const etat = jouer([
    addSouhaits([
      // le même produit, souhaité sous un autre nom et scanné par un ancien code-barres
      { nom: "Guigal blanc", fiche: { ...guigal, cup: "3536650000192" }, note: "~25 $ · pour l'apéro" },
      { nom: "e. guigal cotes du rhone" }, // sans produit associé : le nom suffit, accents ou pas
      { nom: "E. Guigal Côtes du Rhône Rosé" }, // un autre vin, malgré le début identique
      { nom: perrin.nom, fiche: perrin },
    ]),
    addBouteille({ id: "b1", fiche: guigal, saisie: saisie() }),
  ]);
  expect(souhaitsSelector(racine(etat)).map((s) => s.nom)).toEqual([
    "E. Guigal Côtes du Rhône Rosé",
    "Famille Perrin Réserve",
  ]);
  // les souhaits exaucés sont marqués supprimés, pas effacés : la synchro doit le propager
  expect(etat.souhaits.filter((s) => s.supprime)).toHaveLength(2);
  expect(etat.souhaits[0].note).toBe("~25 $ · pour l'apéro");
  expect("note" in etat.souhaits[1]).toBe(false);
});

test("import d'une sauvegarde : remplace tout, et recrée le cellier par défaut s'il manque", () => {
  const sauvegarde = jouer([addBouteille({ id: "b1", fiche: guigal, saisie: saisie() })]);
  const etat = jouer([setCellier(sauvegarde)], jouer([addSouhaits([{ nom: "À oublier" }])]));
  expect(etat).toEqual(sauvegarde);

  const partielle = jouer([setCellier({ bouteilles: [], caves: [] } as any)]);
  expect(cavesSelector(racine(partielle)).map((c) => c.id)).toEqual([DEFAULT_CAVE_ID]);
  expect(partielle.souhaits).toEqual([]);
});

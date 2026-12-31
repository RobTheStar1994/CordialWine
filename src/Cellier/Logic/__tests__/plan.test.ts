import { ficheVide } from "../../Models/fiche";
import type { Cave } from "../../Models/types";
import { addBouteille, createCave, setZonesCave, type SaisieBouteille } from "../../Reducers/cellierActions";
import reducer, { DEFAULT_CAVE_ID, initialState } from "../../Reducers/cellierReducer";
import { cavesSelector, lignesCaveSelector } from "../../Utils/selectors";
import { lieu } from "../../Utils/labels";
import type { LigneCave } from "../cave";
import { nomDeZoneSuggere, planDeCave, zoneDuLot } from "../plan";

const cave: Cave = {
  id: "frigo",
  nom: "Wine Fridge",
  majLe: 0,
  zones: [
    { id: "haut", nom: "Upper Zone", tablettes: 3, capacite: 6 },
    { id: "bas", nom: "Lower Zone", tablettes: 2, capacite: null },
  ],
};

const lot = (id: string, over: Partial<LigneCave> = {}): LigneCave => ({
  id,
  vinId: `vin-${id}`,
  caveId: "frigo",
  millesime: 2022,
  quantite: 1,
  emplacement: "",
  dateAchat: null,
  prixPaye: null,
  boireDe: null,
  boireA: null,
  statut: "enCave",
  notes: "",
  majLe: 0,
  cave,
  vin: { ...ficheVide({ nom: id, couleur: "Rouge" }), id: `vin-${id}`, majLe: 0 },
  ...over,
});

const lots = [
  lot("a", { zoneId: "haut", tablette: 1, quantite: 4 }),
  lot("b", { zoneId: "haut", tablette: 1, quantite: 3 }),
  lot("c", { zoneId: "bas", tablette: 2 }),
  lot("jamais-place"),
  lot("zone-disparue", { zoneId: "cave-a-cigares", tablette: 1 }),
  lot("tablette-en-trop", { zoneId: "bas", tablette: 5, quantite: 2 }),
  lot("ailleurs", { caveId: "chalet", zoneId: "haut", tablette: 1 }),
];

test("planDeCave : une zone par rectangle, les lots rangés par tablette", () => {
  const plan = planDeCave(cave, lots);
  expect(plan.zones.map((z) => [z.zone.nom, z.bouteilles, z.tablettes.length])).toEqual([
    ["Upper Zone", 7, 3],
    ["Lower Zone", 1, 2],
  ]);
  const [haut, bas] = plan.zones;
  expect(haut.tablettes.map((t) => [t.numero, t.bouteilles, t.lots.map((l) => l.id)])).toEqual([
    [1, 7, ["a", "b"]], // 7 bouteilles pour 6 places : c'est à l'écran de le signaler
    [2, 0, []],
    [3, 0, []],
  ]);
  expect(bas.tablettes[1].lots.map((l) => l.id)).toEqual(["c"]);
});

test("planDeCave : ce qui n'a pas de place valable reste visible, à part", () => {
  const plan = planDeCave(cave, lots);
  expect(plan.nonPlaces.map((l) => l.id)).toEqual(["jamais-place", "zone-disparue", "tablette-en-trop"]);
  // et un lot d'un autre cellier n'apparaît nulle part, même s'il porte un identifiant de zone identique
  const partout = [...plan.zones.flatMap((z) => z.tablettes.flatMap((t) => t.lots)), ...plan.nonPlaces];
  expect(partout.map((l) => l.id)).not.toContain("ailleurs");
});

test("planDeCave : un cellier sans plan n'a que des lots non placés", () => {
  const sansPlan = { ...cave, zones: undefined };
  const plan = planDeCave(sansPlan, lots);
  expect(plan.zones).toEqual([]);
  expect(plan.nonPlaces).toHaveLength(6);
});

test("zoneDuLot et lieu : la place affichée suit le plan actuel", () => {
  expect(zoneDuLot(lots[0])?.nom).toBe("Upper Zone");
  expect(zoneDuLot(lots[4])).toBeNull(); // zone retirée du plan
  expect(zoneDuLot(lots[5])).toBeNull(); // tablette au-delà de celles de la zone
  expect(lieu(lot("x", { zoneId: "bas", tablette: 2, emplacement: "at the back" }))).toBe(
    "Wine Fridge · Lower Zone · Shelf 2 · at the back",
  );
  expect(lieu(lots[3])).toBe("Wine Fridge");
});

test("nomDeZoneSuggere", () => {
  expect([0, 1, 2, 3].map(nomDeZoneSuggere)).toEqual(["Upper Zone", "Lower Zone", "Zone 3", "Zone 4"]);
});

// --- avec le reducer -----------------------------------------------------------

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

test("décrire un cellier puis y placer un lot; refaire le plan ne perd aucune bouteille", () => {
  const zones = [{ id: "z1", nom: "Upper Zone", tablettes: 4, capacite: 6 }];
  let etat = [
    createCave({ id: "chalet", nom: "Chalet" }),
    setZonesCave({ id: DEFAULT_CAVE_ID, zones }),
    addBouteille({
      id: "b1",
      fiche: ficheVide({ codeSaq: "1", nom: "Guigal" }),
      saisie: { ...saisie, zoneId: "z1", tablette: 4 },
    }),
  ].reduce(reducer, initialState);

  const caves = () => cavesSelector({ cellier: etat });
  const plan = () => planDeCave(caves()[0], lignesCaveSelector({ cellier: etat }));
  expect(caves().map((c) => c.zones?.length ?? 0)).toEqual([1, 0]); // seul le cellier visé change
  expect(plan().zones[0].tablettes[3]).toMatchObject({ numero: 4, bouteilles: 2 });

  // la zone passe de 4 à 2 tablettes : le lot n'est plus placé, mais il est toujours là
  etat = reducer(etat, setZonesCave({ id: DEFAULT_CAVE_ID, zones: [{ ...zones[0], tablettes: 2 }] }));
  expect(plan().zones[0].bouteilles).toBe(0);
  expect(plan().nonPlaces.map((l) => [l.id, l.quantite])).toEqual([["b1", 2]]);
});

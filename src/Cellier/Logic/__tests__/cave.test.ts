import {
  categorieCouleur,
  filtrerLignes,
  parseListeSouhaits,
  resumeCave,
  statutApogee,
  type FiltresCave,
  type LigneCave,
} from "../cave";
import { ficheVide } from "../../Models/fiche";

test("statutApogee", () => {
  const b = (boireDe: number | null, boireA: number | null, statut: "enCave" | "bue" = "enCave") => ({
    boireDe,
    boireA,
    statut,
  });
  expect(statutApogee(b(2028, 2032), 2026)).toBe("garder");
  expect(statutApogee(b(2025, 2030), 2026)).toBe("pret");
  expect(statutApogee(b(2022, 2026), 2026)).toBe("urgent");
  expect(statutApogee(b(2020, 2024), 2026)).toBe("passe");
  expect(statutApogee(b(null, null), 2026)).toBeNull();
  expect(statutApogee(b(2020, 2024, "bue"), 2026)).toBeNull();
});

test("parseListeSouhaits nettoie le texte collé", () => {
  const texte = `# Bodegas LAN Rioja Crianza\n\n- Mas Lou Faugères Aksou\n  * Paterna Chianti  \n\n`;
  expect(parseListeSouhaits(texte)).toEqual([
    "Bodegas LAN Rioja Crianza",
    "Mas Lou Faugères Aksou",
    "Paterna Chianti",
  ]);
});

test("categorieCouleur range tout ce qui n'est ni rouge ni blanc dans « autre »", () => {
  expect(categorieCouleur("Rouge")).toBe("rouge");
  expect(categorieCouleur("Vin blanc")).toBe("blanc");
  expect(categorieCouleur("Rosé")).toBe("autre");
  expect(categorieCouleur("Ambré(e)")).toBe("autre");
  expect(categorieCouleur(null)).toBe("autre");
});

const ligne = (id: string, over: Partial<LigneCave> = {}, vin: Parameters<typeof ficheVide>[0] = {}): LigneCave => ({
  id,
  vinId: `vin-${id}`,
  caveId: "sous-sol",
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
  cave: { id: "sous-sol", nom: "Sous-sol", majLe: 0 },
  ...over,
  vin: { ...ficheVide(vin), id: `vin-${id}`, majLe: 0 },
});

const lignes = [
  ligne("perrin", { quantite: 3, prixPaye: 16 }, { nom: "Famille Perrin Réserve", couleur: "Rouge", region: "Vallée du Rhône" }),
  ligne("guigal-23", { millesime: 2023, boireDe: 2024, boireA: 2027 }, { nom: "E. Guigal Côtes du Rhône", couleur: "Blanc", prix: 24.85 }),
  ligne("guigal-21", { millesime: 2021, caveId: "chalet", emplacement: "Casier 4" }, { nom: "E. Guigal Côtes du Rhône", couleur: "Blanc" }),
  ligne("tavel", { boireDe: 2030, boireA: 2032 }, { nom: "Château d'Aqueria Tavel", couleur: "Rosé", cepages: "Grenache" }),
];

const tout: FiltresCave = {
  recherche: "",
  caveId: null,
  couleurs: ["rouge", "blanc", "autre"],
  aBoireSeulement: false,
};
const ids = (filtres: Partial<FiltresCave>) =>
  filtrerLignes(lignes, { ...tout, ...filtres }, 2026).map((l) => l.id);

test("filtrerLignes trie par nom puis millésime", () => {
  expect(ids({})).toEqual(["tavel", "guigal-21", "guigal-23", "perrin"]);
});

test("filtrerLignes : recherche sans accents sur nom, région, cépage, emplacement, millésime", () => {
  expect(ids({ recherche: "cotes rhone" })).toEqual(["guigal-21", "guigal-23"]);
  expect(ids({ recherche: "VALLEE" })).toEqual(["perrin"]);
  expect(ids({ recherche: "grenache" })).toEqual(["tavel"]);
  expect(ids({ recherche: "casier" })).toEqual(["guigal-21"]);
  expect(ids({ recherche: "guigal 2023" })).toEqual(["guigal-23"]);
  expect(ids({ recherche: "bordeaux" })).toEqual([]);
});

test("filtrerLignes : cellier, couleur, à boire", () => {
  expect(ids({ caveId: "chalet" })).toEqual(["guigal-21"]);
  expect(ids({ couleurs: ["rouge"] })).toEqual(["perrin"]);
  expect(ids({ couleurs: ["autre"] })).toEqual(["tavel"]);
  expect(ids({ couleurs: [] })).toEqual([]);
  // seul le Guigal 2023 a une fenêtre ouverte en 2026; le Tavel est à garder
  expect(ids({ aBoireSeulement: true })).toEqual(["guigal-23"]);
});

test("resumeCave : prix payé, sinon prix SAQ, sinon rien", () => {
  // 3 × 16 (payé) + 1 × 24,85 (SAQ) + 2 lots sans prix
  expect(resumeCave(lignes)).toEqual({ bouteilles: 6, valeur: 72.85 });
  expect(resumeCave([])).toEqual({ bouteilles: 0, valeur: 0 });
});

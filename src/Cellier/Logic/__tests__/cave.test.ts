import {
  categorieCouleur,
  filtrerLignes,
  parseListeSouhaits,
  resumeCave,
  statsCave,
  statutApogee,
  texteListeSouhaits,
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
  expect(parseListeSouhaits(texte).map((e) => e.nom)).toEqual([
    "Bodegas LAN Rioja Crianza",
    "Mas Lou Faugères Aksou",
    "Paterna Chianti",
  ]);
  expect(parseListeSouhaits("Muga Reserva")).toEqual([{ nom: "Muga Reserva", note: "", codeSaq: null }]);
});

test("parseListeSouhaits : un tableau Notion donne le vin, sa note, et ignore le texte autour", () => {
  const texte = [
    "## Espagne — le « vin de garde d'occasion »",
    "",
    "Les Reserva sont vieillis PAR le producteur.",
    "",
    "| Vin | Prix | Garde |",
    "| --- | --- | --- |",
    "| **Muga** Reserva | ~30 $ | prêt + 5-8 ans |",
    "| [CVNE Imperial Reserva](https://www.saq.com/fr/12203796) | ~55 $ | |",
  ].join("\n");
  expect(parseListeSouhaits(texte)).toEqual([
    { nom: "Muga Reserva", note: "~30 $ · prêt + 5-8 ans", codeSaq: null },
    { nom: "CVNE Imperial Reserva", note: "~55 $", codeSaq: "12203796" },
  ]);
});

test("parseListeSouhaits : code SAQ reconnu, tabulations, code seul", () => {
  const texte = [
    "Muga Reserva | prêt + 5-8 ans | SAQ 00855007",
    "Pio Cesare Barolo\thttps://www.saq.com/fr/11187528?q=barolo\t~75 $",
    "| 12203796 |",
  ].join("\r\n");
  expect(parseListeSouhaits(texte)).toEqual([
    { nom: "Muga Reserva", note: "prêt + 5-8 ans", codeSaq: "855007" },
    { nom: "Pio Cesare Barolo", note: "~75 $", codeSaq: "11187528" },
    { nom: "SAQ 12203796", note: "", codeSaq: "12203796" },
  ]);
});

test("texteListeSouhaits : code, prix rafraîchi ou mémorisé, note", () => {
  const souhait = (nom: string, fiche: Parameters<typeof ficheVide>[0] | null, note?: string) => ({
    id: nom,
    nom,
    fiche: fiche ? ficheVide(fiche) : null,
    note,
    majLe: 0,
  });
  const liste = [
    souhait("Muga Reserva", { codeSaq: "855007", prix: 28.95 }, "prêt + 5-8 ans"),
    souhait("Pio Cesare Barolo", { codeSaq: "11187528", prix: 70 }),
    souhait("Un Gigondas", null),
  ];
  expect(texteListeSouhaits(liste, { "11187528": 74.5 })).toBe(
    "• Muga Reserva — SAQ 855007 — $28.95 — prêt + 5-8 ans\n" +
      "• Pio Cesare Barolo — SAQ 11187528 — $74.50\n" +
      "• Un Gigondas",
  );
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

test("filtrerLignes : tris, valeurs absentes à la fin, nom pour départager", () => {
  // fin de fenêtre : Guigal 2023 (2027), Tavel (2032), puis les lots sans fenêtre par nom
  expect(ids({ tri: "boire" })).toEqual(["guigal-23", "tavel", "guigal-21", "perrin"]);
  // prix payé 16 $ contre prix SAQ 24,85 $ : le plus cher d'abord
  expect(ids({ tri: "prix" })).toEqual(["guigal-23", "perrin", "tavel", "guigal-21"]);
  const dates = lignes.map((l, i) => ({ ...l, dateAchat: [null, "2026-03-01", "2026-11-20", null][i] }));
  expect(filtrerLignes(dates, { ...tout, tri: "achat" }, 2026).map((l) => l.id)).toEqual([
    "guigal-21",
    "guigal-23",
    "tavel",
    "perrin",
  ]);
});

test("filtrerLignes : tris par millésime, cote et pays", () => {
  expect(ids({ tri: "millesime" })).toEqual(["guigal-21", "tavel", "perrin", "guigal-23"]);
  const cotes: Record<string, number> = { perrin: 87, tavel: 91 };
  // les lots sans cote ferment la marche, par nom
  expect(ids({ tri: "cote", cote: (l) => cotes[l.id] ?? null })).toEqual([
    "tavel",
    "perrin",
    "guigal-21",
    "guigal-23",
  ]);
  const origines = [
    ligne("it-toscane", {}, { nom: "B", pays: "Italie", region: "Toscane" }),
    ligne("fr-rhone", {}, { nom: "C", pays: "France", region: "Vallée du Rhône" }),
    ligne("it-piemont", {}, { nom: "A", pays: "Italie", region: "Piémont" }),
    ligne("inconnu", {}, { nom: "D" }),
    ligne("es", {}, { nom: "E", pays: "Espagne" }),
  ];
  expect(filtrerLignes(origines, { ...tout, tri: "pays" }, 2026).map((l) => l.id)).toEqual([
    "es",
    "fr-rhone",
    "it-piemont",
    "it-toscane",
    "inconnu",
  ]);
});

test("statsCave compte des bouteilles, pas des lots", () => {
  expect(statsCave(lignes, 2026)).toEqual({
    bouteilles: 6,
    parCouleur: { rouge: 3, blanc: 2, autre: 1 },
    parPays: [{ pays: null, bouteilles: 6 }],
    aBoire: 1, // Guigal 2023
    aGarder: 1, // Tavel
    sansFenetre: 4,
  });
  const pays = [
    ligne("a", { quantite: 2 }, { pays: "Italie" }),
    ligne("b", { quantite: 5 }, { pays: "France" }),
    ligne("c", {}, { pays: "Italie" }),
    ligne("d", {}, {}),
  ];
  expect(statsCave(pays, 2026).parPays).toEqual([
    { pays: "France", bouteilles: 5 },
    { pays: "Italie", bouteilles: 3 },
    { pays: null, bouteilles: 1 },
  ]);
});

test("resumeCave : prix payé, sinon prix SAQ, sinon rien", () => {
  // 3 × 16 (payé) + 1 × 24,85 (SAQ) + 2 lots sans prix
  expect(resumeCave(lignes)).toEqual({ bouteilles: 6, valeur: 72.85 });
  expect(resumeCave([])).toEqual({ bouteilles: 0, valeur: 0 });
});

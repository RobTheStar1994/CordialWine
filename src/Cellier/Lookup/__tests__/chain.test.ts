import { cupPourSaq, lookupParCup, rechercherParNom, type DepsLookup } from "../chain";
import { ficheVide as fiche } from "../../Models/fiche";

const depsVides: DepsLookup = {
  seedCup: () => null,
  seedNom: () => [],
  off: async () => null,
  saqSearch: async () => [],
  web: async () => null,
};

const guigal = fiche({
  cup: "3536650591003",
  cups: ["3536650591003", "3536650000192"],
  codeSaq: "290296",
  nom: "E. Guigal Côtes du Rhône",
  millesimeFiche: 2025,
  pays: "France",
  prix: 24.85,
  source: "saq",
});

test("cupPourSaq : GTIN-14, quelle que soit la forme scannée", () => {
  expect(cupPourSaq("3536650591003")).toBe("03536650591003"); // EAN-13
  expect(cupPourSaq("631470000131")).toBe("00631470000131"); // UPC-A
  expect(cupPourSaq("03536650591003")).toBe("03536650591003");
});

test("la seed gagne sans appel réseau", async () => {
  const saqSearch = jest.fn();
  const f = await lookupParCup("111", {
    ...depsVides,
    seedCup: () => fiche({ cup: "111", source: "seed" }),
    saqSearch: saqSearch as any,
  });
  expect(f?.source).toBe("seed");
  expect(saqSearch).not.toHaveBeenCalled();
});

test("SAQ : cherche en GTIN-14, sans passer par Open Food Facts", async () => {
  const saqSearch = jest.fn(async () => [guigal]);
  const off = jest.fn();
  const f = await lookupParCup("3536650591003", { ...depsVides, saqSearch, off: off as any });
  expect(saqSearch).toHaveBeenCalledWith("03536650591003");
  expect(f).toEqual(guigal);
  expect(off).not.toHaveBeenCalled();
});

test("SAQ : une vieille bouteille est reconnue par son ancien CUP", async () => {
  const f = await lookupParCup("03536650000192", { ...depsVides, saqSearch: async () => [guigal] });
  expect(f?.codeSaq).toBe("290296");
});

test("SAQ : un résultat qui ne porte pas le code scanné est écarté", async () => {
  // la recherche est plein texte : un numéro peut ressortir un produit sans rapport
  const f = await lookupParCup("222", {
    ...depsVides,
    saqSearch: async () => [guigal],
    off: async () => fiche({ cup: "222", source: "off" }),
  });
  expect(f?.source).toBe("off");
});

test("cascade vers Open Food Facts puis le web", async () => {
  const parOff = await lookupParCup("222", {
    ...depsVides,
    off: async () => fiche({ cup: "222", source: "off" }),
  });
  expect(parOff?.source).toBe("off");
  const parWeb = await lookupParCup("222", {
    ...depsVides,
    web: async () => fiche({ cup: "222", source: "web" }),
  });
  expect(parWeb?.source).toBe("web");
});

test("tout échoue -> null", async () => {
  expect(await lookupParCup("333", depsVides)).toBeNull();
});

test("rechercherParNom : seed d'abord, puis SAQ sans les doublons", async () => {
  const fs = await rechercherParNom("mongrana", {
    ...depsVides,
    seedNom: () => [fiche({ codeSaq: "15340673", nom: "Mongrana Rosso", source: "seed" })],
    saqSearch: async () => [
      fiche({ codeSaq: "15340673", nom: "Querciabella Mongrana Rosso", source: "saq" }),
      fiche({ codeSaq: "15340745", nom: "Querciabella Mongrana Toscana Bianco", source: "saq" }),
    ],
  });
  expect(fs.map((f) => [f.codeSaq, f.source])).toEqual([
    ["15340673", "seed"],
    ["15340745", "saq"],
  ]);
});

test("rechercherParNom : hors ligne, la seed seule répond", async () => {
  const fs = await rechercherParNom("guigal", { ...depsVides, seedNom: () => [guigal] });
  expect(fs).toEqual([guigal]);
});

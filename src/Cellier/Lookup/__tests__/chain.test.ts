import { lookupParCup, lookupParNom, type DepsLookup } from "../chain";
import type { FicheVin } from "../../Models/types";

const fiche = (over: Partial<FicheVin>): FicheVin => ({
  cup: null, codeSaq: null, nom: "X", millesimeFiche: null, pays: null, region: null,
  appellation: null, cepages: null, alcool: null, tauxSucre: null, couleur: null,
  format: null, particularite: null, prix: null, photoUrl: null, source: "seed", ...over,
});

const depsVides: DepsLookup = {
  seedCup: () => null,
  seedNom: () => [],
  off: async () => null,
  saqSearch: async () => [],
  saqFiche: async () => null,
  web: async () => null,
};

test("la seed gagne sans appel réseau", async () => {
  const off = jest.fn();
  const f = await lookupParCup("111", {
    ...depsVides, seedCup: () => fiche({ cup: "111", source: "seed" }), off: off as any,
  });
  expect(f?.source).toBe("seed");
  expect(off).not.toHaveBeenCalled();
});

test("cascade jusqu au web quand tout échoue avant", async () => {
  const f = await lookupParCup("222", {
    ...depsVides, web: async () => fiche({ cup: "222", source: "web" }),
  });
  expect(f?.source).toBe("web");
});

test("tout échoue -> null", async () => {
  expect(await lookupParCup("333", depsVides)).toBeNull();
});

test("lookupParNom déduplique seed et SAQ par codeSaq", async () => {
  const fs = await lookupParNom("mongrana", {
    ...depsVides,
    seedNom: () => [fiche({ codeSaq: "15340673", nom: "Mongrana Rosso" })],
    saqSearch: async () => [
      { nom: "Mongrana Rosso 2022", codeSaq: "15340673" },
      { nom: "Mongrana Bianco 2022", codeSaq: "15340745" },
    ],
    saqFiche: async (code) => fiche({ codeSaq: code, nom: `SAQ ${code}`, source: "saq" }),
  });
  expect(fs.map((f) => f.codeSaq).sort()).toEqual(["15340673", "15340745"]);
});

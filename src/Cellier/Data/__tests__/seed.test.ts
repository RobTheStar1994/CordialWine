import { chargerSeed, seedFindByCup, seedSearchByName, seedVersion } from "../seed";
import type { FicheVin } from "../../Models/types";

const vin = (over: Partial<FicheVin>): FicheVin => ({
  cup: null, codeSaq: null, nom: "", millesimeFiche: null, pays: null, region: null,
  appellation: null, cepages: null, alcool: null, tauxSucre: null, couleur: null,
  format: null, particularite: null, prix: null, photoUrl: null, source: "seed", ...over,
});

beforeEach(() =>
  chargerSeed({
    version: "2026-07-07",
    vins: [
      vin({
        cup: "3536650591003",
        cups: ["3536650591003", "3536650000192"],
        codeSaq: "290296",
        nom: "E. Guigal Côtes du Rhône",
      }),
      vin({ cup: "631470000131", codeSaq: "363457", nom: "Famille Perrin Côtes du Rhône Réserve" }),
    ],
  }));

test("findByCup accepte les formats scannés et GTIN-14", () => {
  expect(seedFindByCup("3536650591003")?.codeSaq).toBe("290296");
  expect(seedFindByCup("03536650591003")?.codeSaq).toBe("290296");
  expect(seedFindByCup("0631470000131")?.codeSaq).toBe("363457");
  expect(seedFindByCup("03536650000192")?.codeSaq).toBe("290296"); // ancien CUP du même produit
  expect(seedFindByCup("9999999999999")).toBeNull();
});

test("searchByName ignore accents et casse, exige tous les mots", () => {
  expect(seedSearchByName("perrin cotes").map((v) => v.codeSaq)).toEqual(["363457"]);
  expect(seedSearchByName("CÔTES").length).toBe(2);
  expect(seedSearchByName("perrin bordeaux")).toEqual([]);
});

test("version exposée", () => {
  expect(seedVersion()).toBe("2026-07-07");
});

import {
  fetchFicheSaq,
  fetchFichesSaq,
  ficheDepuisProduit,
  MAX_SKUS,
  parseCups,
  searchSaq,
} from "../saqCatalog";
import { PRODUIT_DRAPPIER, PRODUIT_GUIGAL, RECETTE } from "../__fixtures__/saqCatalog";

afterEach(() => jest.restoreAllMocks());

const repondre = (data: unknown) =>
  jest
    .spyOn(global, "fetch")
    .mockImplementation(async () => new Response(JSON.stringify({ data }), { status: 200 }) as any);

test("parseCups : normalisés, du plus récent au plus ancien", () => {
  expect(parseCups("{'1999-09-29':'03536650000192','2005-02-02':'03536650591003'}")).toEqual([
    "3536650591003",
    "3536650000192",
  ]);
  expect(parseCups("{'1999-09-25':'00631470000131'}")).toEqual(["631470000131"]);
  expect(parseCups("")).toEqual([]);
  expect(parseCups(undefined)).toEqual([]);
});

test("ficheDepuisProduit : fiche complète, mise en forme comme sur saq.com", () => {
  expect(ficheDepuisProduit(PRODUIT_GUIGAL)).toEqual({
    cup: "3536650591003",
    cups: ["3536650591003", "3536650000192"],
    codeSaq: "290296",
    nom: "E. Guigal Côtes du Rhône",
    millesimeFiche: 2025,
    pays: "France",
    region: "Vallée du Rhône, Rhône méridional",
    appellation: "Côtes du Rhône",
    cepages: "Viognier 60 %, Autre (s) cépage (s) 15 %, Marsanne 10 %",
    alcool: "14 %",
    tauxSucre: "<1,2 g/L",
    couleur: "Blanc",
    format: "750 ml",
    particularite: null,
    prix: 24.85,
    photoUrl: "https://www.saq.com/media/catalog/product/2/9/290296-1_1580593514.png",
    source: "saq",
  });
});

test("ficheDepuisProduit : attributs vides, couleur déduite du type, décimales", () => {
  expect(ficheDepuisProduit(PRODUIT_DRAPPIER)).toMatchObject({
    codeSaq: "13842119",
    millesimeFiche: null,
    region: "Champagne",
    cepages: "Pinot noir",
    alcool: "12,5 %",
    tauxSucre: "2,2 g/L",
    couleur: "Rosé",
    particularite: "Produit bio",
    photoUrl: null,
  });
});

test("ficheDepuisProduit écarte ce qui n'a pas de code SAQ", () => {
  expect(ficheDepuisProduit(RECETTE)).toBeNull();
  expect(ficheDepuisProduit(null)).toBeNull();
});

test("searchSaq : une requête, des fiches complètes, les recettes écartées", async () => {
  const spy = repondre({
    productSearch: { items: [{ productView: PRODUIT_GUIGAL }, { productView: RECETTE }] },
  });
  const fiches = await searchSaq('guigal "cotes"');
  expect(fiches.map((f) => f.codeSaq)).toEqual(["290296"]);
  expect(spy).toHaveBeenCalledTimes(1);
  const [url, init] = spy.mock.calls[0];
  expect(url).toBe("https://catalog-service.adobe.io/graphql");
  expect((init!.headers as any)["Magento-Environment-Id"]).toBe(
    "2ce24571-9db9-4786-84a9-5f129257ccbb",
  );
  // la phrase est injectée dans le GraphQL : ses guillemets doivent être échappés
  expect(JSON.parse(String(init!.body)).query).toContain('phrase: "guigal \\"cotes\\""');
});

test("fetchFichesSaq : par lots, codes inconnus simplement absents", async () => {
  const spy = repondre({ products: [PRODUIT_GUIGAL] });
  expect((await fetchFichesSaq(["290296", "13188778"])).map((f) => f.codeSaq)).toEqual(["290296"]);
  expect(await fetchFicheSaq("290296")).toMatchObject({ nom: "E. Guigal Côtes du Rhône" });
  expect(await fetchFichesSaq([])).toEqual([]);
  expect(spy).toHaveBeenCalledTimes(2); // la liste vide ne part pas sur le réseau

  const trop = Array.from({ length: MAX_SKUS + 20 }, (_, i) => String(100000 + i));
  await fetchFichesSaq(trop);
  const skus = JSON.parse(String(spy.mock.calls[2][1]!.body)).query.match(/"\d+"/g);
  expect(skus).toHaveLength(MAX_SKUS);
});

test("pannes : erreur GraphQL, JSON invalide, réseau -> vide, jamais d'exception", async () => {
  jest
    .spyOn(global, "fetch")
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ errors: [{ message: "Validation error" }] }), { status: 200 }) as any,
    )
    .mockResolvedValueOnce(new Response("<html>502</html>", { status: 200 }) as any)
    .mockRejectedValueOnce(new Error("offline"));
  expect(await searchSaq("x")).toEqual([]);
  expect(await searchSaq("x")).toEqual([]);
  expect(await fetchFicheSaq("1")).toBeNull();
});

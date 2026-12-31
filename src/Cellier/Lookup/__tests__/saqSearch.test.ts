import { searchSaq, fetchFicheSaq } from "../saqSearch";
import { PAGE_GUIGAL } from "../__fixtures__/saqPage";

afterEach(() => jest.restoreAllMocks());

// Réponse réelle du 31 décembre 2026, abrégée.
const REPONSE = {
  data: {
    productSearch: {
      items: [
        {
          product: {
            name: "E. Guigal Côtes-du-Rhône",
            sku: "15375121",
            meta_title: "E. Guigal Côtes-du-Rhône 2023 | Fiche produit",
            meta_description:
              "Vin blanc. Format : 375 ml. Origine : Vallée du Rhône. France. Cépage : Autre (s) cépage (s), Marsanne, Roussanne, Viognier. Producteur : E. Guigal.",
            small_image: { url: "//www.saq.com/media/catalog/product/1/5/15375121-1.png" },
            price_range: { minimum_price: { final_price: { value: 12.8 } } },
          },
        },
        { product: { name: "Lan Rioja Reserva", sku: "11414145" } },
        { product: { name: "Carte-cadeau", sku: "CC-25" } }, // pas un code SAQ : écarté
      ],
    },
  },
};

test("searchSaq retourne des fiches complètes, sans seconde requête", async () => {
  const spy = jest.spyOn(global, "fetch").mockResolvedValue(
    new Response(JSON.stringify(REPONSE), { status: 200 }) as any,
  );
  const fiches = await searchSaq("guigal cotes");
  expect(fiches).toHaveLength(2);
  expect(fiches[0]).toEqual({
    cup: null,
    codeSaq: "15375121",
    nom: "E. Guigal Côtes-du-Rhône",
    millesimeFiche: 2023,
    pays: "France",
    region: "Vallée du Rhône",
    appellation: null,
    cepages: "Autre (s) cépage (s), Marsanne, Roussanne, Viognier",
    alcool: null,
    tauxSucre: null,
    couleur: "Blanc",
    format: "375 ml",
    particularite: null,
    prix: 12.8,
    photoUrl: "https://www.saq.com/media/catalog/product/1/5/15375121-1.png",
    source: "saq",
  });
  // sans meta : le nom et le code suffisent à faire un candidat
  expect(fiches[1]).toMatchObject({
    codeSaq: "11414145",
    nom: "Lan Rioja Reserva",
    millesimeFiche: null,
    couleur: null,
    prix: null,
    photoUrl: null,
  });
  expect(spy).toHaveBeenCalledTimes(1);
  const [, init] = spy.mock.calls[0];
  expect((init!.headers as any)["Magento-Environment-Id"]).toBe(
    "2ce24571-9db9-4786-84a9-5f129257ccbb",
  );
  // `productView` n'expose plus que `sku` : la requête doit passer par `product`
  expect(String(init!.body)).toContain("product { name sku");
});

test("réponse d'erreur GraphQL -> []", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue(
    new Response(JSON.stringify({ errors: [{ message: "Validation error" }] }), {
      status: 200,
    }) as any,
  );
  expect(await searchSaq("x")).toEqual([]);
});

test("échec réseau -> []", async () => {
  jest.spyOn(global, "fetch").mockRejectedValue(new Error("down"));
  expect(await searchSaq("x")).toEqual([]);
});

test("fetchFicheSaq télécharge et parse la page", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue(
    new Response(PAGE_GUIGAL, { status: 200 }) as any,
  );
  const f = await fetchFicheSaq("290296");
  expect(f?.cup).toBe("3536650591003");
});

import { lookupOff } from "../offLookup";

const REPONSE_OFF = {
  status: 1,
  product: {
    product_name: "Côtes du Rhône blanc",
    brands: "E. Guigal",
    countries: "France",
    quantity: "750 ml",
    image_front_url: "https://images.off.org/guigal.jpg",
    categories_tags: ["en:wines", "en:white-wines"],
  },
};

afterEach(() => jest.restoreAllMocks());

test("produit trouvé -> FicheVin", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue(
    new Response(JSON.stringify(REPONSE_OFF), { status: 200 }) as any,
  );
  const f = await lookupOff("3536650591003");
  expect(f).toMatchObject({
    cup: "3536650591003",
    nom: "E. Guigal Côtes du Rhône blanc",
    pays: "France",
    format: "750 ml",
    source: "off",
  });
});

test("status 0 (inconnu) -> null", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue(
    new Response(JSON.stringify({ status: 0 }), { status: 404 }) as any,
  );
  expect(await lookupOff("123")).toBeNull();
});

test("erreur réseau -> null, sans exception", async () => {
  jest.spyOn(global, "fetch").mockRejectedValue(new Error("offline"));
  expect(await lookupOff("123")).toBeNull();
});

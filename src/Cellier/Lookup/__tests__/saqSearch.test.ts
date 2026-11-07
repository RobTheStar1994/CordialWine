import { searchSaq, fetchFicheSaq } from "../saqSearch";
import { PAGE_GUIGAL } from "../__fixtures__/saqPage";

afterEach(() => jest.restoreAllMocks());

test("searchSaq retourne les candidats (nom + code)", async () => {
  const gql = {
    data: {
      productSearch: {
        items: [
          { productView: { name: "E. Guigal Côtes du Rhône 2023", sku: "290296" } },
          { productView: { name: "E. Guigal Crozes-Hermitage", sku: "739243" } },
        ],
      },
    },
  };
  const spy = jest.spyOn(global, "fetch").mockResolvedValue(
    new Response(JSON.stringify(gql), { status: 200 }) as any,
  );
  const cands = await searchSaq("guigal cotes du rhone");
  expect(cands).toEqual([
    { nom: "E. Guigal Côtes du Rhône 2023", codeSaq: "290296" },
    { nom: "E. Guigal Crozes-Hermitage", codeSaq: "739243" },
  ]);
  const [, init] = spy.mock.calls[0];
  expect((init!.headers as any)["Magento-Environment-Id"]).toBe(
    "2ce24571-9db9-4786-84a9-5f129257ccbb",
  );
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

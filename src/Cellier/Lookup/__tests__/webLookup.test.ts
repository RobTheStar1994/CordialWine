import { lookupWeb } from "../webLookup";
import { PRODUIT_GUIGAL } from "../__fixtures__/saqCatalog";

afterEach(() => jest.restoreAllMocks());

const PAGE_DDG = `<html><body>
<a class="result__a" href="https://www.saq.com/page/fr/saqcom/vin-blanc/e-guigal/290296">E. Guigal ...</a>
</body></html>`;

test("trouve le lien SAQ puis charge la fiche par son code", async () => {
  const spy = jest.spyOn(global, "fetch").mockImplementation(async (url: any) => {
    if (String(url).includes("duckduckgo")) return new Response(PAGE_DDG, { status: 200 }) as any;
    return new Response(JSON.stringify({ data: { products: [PRODUIT_GUIGAL] } }), { status: 200 }) as any;
  });
  const f = await lookupWeb("03536650591003");
  expect(f?.codeSaq).toBe("290296");
  expect(f?.source).toBe("web");
  expect(String(spy.mock.calls[1][1]!.body)).toContain('\\"290296\\"');
});

test("aucun lien SAQ -> null", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue(
    new Response("<html>rien</html>", { status: 200 }) as any,
  );
  expect(await lookupWeb("123")).toBeNull();
});

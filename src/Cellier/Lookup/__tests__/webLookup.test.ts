import { lookupWeb } from "../webLookup";
import { PAGE_GUIGAL } from "../__fixtures__/saqPage";

afterEach(() => jest.restoreAllMocks());

const PAGE_DDG = `<html><body>
<a class="result__a" href="https://www.saq.com/page/fr/saqcom/vin-blanc/e-guigal/290296">E. Guigal ...</a>
</body></html>`;

test("trouve le lien SAQ puis parse la fiche", async () => {
  jest.spyOn(global, "fetch").mockImplementation(async (url: any) => {
    if (String(url).includes("duckduckgo")) return new Response(PAGE_DDG, { status: 200 }) as any;
    return new Response(PAGE_GUIGAL, { status: 200 }) as any;
  });
  const f = await lookupWeb("03536650591003");
  expect(f?.codeSaq).toBe("290296");
  expect(f?.source).toBe("web");
});

test("aucun lien SAQ -> null", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue(
    new Response("<html>rien</html>", { status: 200 }) as any,
  );
  expect(await lookupWeb("123")).toBeNull();
});

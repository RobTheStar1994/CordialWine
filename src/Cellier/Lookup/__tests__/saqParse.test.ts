import { parseSaqProductPage } from "../saqParse";
import { PAGE_GUIGAL, PAGE_INTROUVABLE } from "../__fixtures__/saqPage";

test("extrait la fiche complète", () => {
  const f = parseSaqProductPage(PAGE_GUIGAL)!;
  expect(f).toMatchObject({
    cup: "3536650591003",
    codeSaq: "290296",
    nom: "E. Guigal Côtes du Rhône",
    millesimeFiche: 2023,
    pays: "France",
    appellation: "Côtes du Rhône",
    cepages: "Viognier 60 %, Roussanne 15 %",
    alcool: "14 %",
    tauxSucre: "1,4 g/L",
    couleur: "Blanc",
    format: "750 ml",
    particularite: "Produit bio",
    prix: 24.5,
    source: "saq",
  });
  expect(f.photoUrl).toContain("290296.png");
});

test("page non trouvée -> null", () => {
  expect(parseSaqProductPage(PAGE_INTROUVABLE)).toBeNull();
});

test("html quelconque -> null", () => {
  expect(parseSaqProductPage("<html><body>rien</body></html>")).toBeNull();
});

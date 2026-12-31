import { parseSaqProductPage } from "../saqParse";
import {
  PAGE_GUIGAL,
  PAGE_GUIGAL_2026,
  PAGE_INTROUVABLE,
  PAGE_KSARA_2026,
} from "../__fixtures__/saqPage";

test("extrait la fiche complète (ancienne structure data-th)", () => {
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

test("structure 2026 : fiche tirée du JSON-LD", () => {
  expect(parseSaqProductPage(PAGE_GUIGAL_2026)).toEqual({
    cup: null, // le CUP n'est plus dans le HTML : c'est le scan qui le fournit
    codeSaq: "290296",
    nom: "E. Guigal Côtes du Rhône",
    millesimeFiche: 2023,
    pays: "France",
    region: "Vallée du Rhône",
    appellation: null,
    cepages: "Autre (s) cépage (s), Marsanne, Roussanne, Viognier",
    alcool: null,
    tauxSucre: null,
    couleur: "Blanc",
    format: "750 ml",
    particularite: null,
    prix: 24.85,
    photoUrl: "https://www.saq.com/media/catalog/product/2/9/290296-1_1580593514.png",
    source: "saq",
  });
});

test("structure 2026 : pays seul, pas de cépage, prix en chaîne", () => {
  expect(parseSaqProductPage(PAGE_KSARA_2026)).toMatchObject({
    codeSaq: "443721",
    nom: "Château Ksara Réserve du Couvent",
    millesimeFiche: null,
    pays: "Liban",
    region: null,
    cepages: null,
    couleur: "Rouge",
    format: "750 ml",
    prix: 21.5,
  });
});

test("page non trouvée -> null", () => {
  expect(parseSaqProductPage(PAGE_INTROUVABLE)).toBeNull();
});

test("html quelconque -> null", () => {
  expect(parseSaqProductPage("<html><body>rien</body></html>")).toBeNull();
});

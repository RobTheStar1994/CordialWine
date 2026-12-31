import type { FicheVin } from "../Models/types";
import { fetchTexte } from "./http";
import { ficheDepuisMeta, parseSaqProductPage } from "./saqParse";

// En-têtes du moteur Adobe Live Search utilisés par saq.com (valeurs publiques,
// extraites du HTML de saq.com le 2026-07-06). À revalider si la recherche cesse
// de fonctionner — la chaîne de lookup continue sans cette source en cas d'échec.
const ENDPOINT = "https://commerce.adobe.io/search/graphql";
const HEADERS = {
  "Content-Type": "application/json",
  "Magento-Environment-Id": "2ce24571-9db9-4786-84a9-5f129257ccbb",
  "Magento-Website-Code": "base",
  "Magento-Store-Code": "main_website_store",
  "Magento-Store-View-Code": "fr",
  "X-Api-Key": "search_gql",
};

/**
 * Recherche par nom — ou par code CUP, à condition de le passer en GTIN-14
 * (voir `cupPourSaq` dans chain.ts). Chaque résultat est une fiche exploitable :
 * `meta_title` porte le millésime et `meta_description` le même texte que la page
 * produit, donc aucune seconde requête n'est nécessaire.
 *
 * Schéma revalidé le 2026-12-31 : `productView` n'expose plus que `sku`, les
 * champs utiles sont sous `product`. `custom_attributes` revient vide.
 */
export async function searchSaq(phrase: string, ms = 3000): Promise<FicheVin[]> {
  const query = `query { productSearch(phrase: ${JSON.stringify(phrase)}, page_size: 8) {
    items { product { name sku meta_title meta_description small_image { url }
      price_range { minimum_price { final_price { value } } } } } } }`;
  const texte = await fetchTexte(ENDPOINT, ms, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ query }),
  });
  if (!texte) return [];
  try {
    const items: any[] = JSON.parse(texte)?.data?.productSearch?.items ?? [];
    return items
      .map((i) => i?.product ?? {})
      .filter((p) => p.name && /^\d+$/.test(String(p.sku ?? ""))) // écarte cartes-cadeaux et accessoires
      .map((p) => {
        const prix = p.price_range?.minimum_price?.final_price?.value;
        return ficheDepuisMeta({
          titre: p.meta_title || p.name,
          description: p.meta_description ?? "",
          codeSaq: String(p.sku),
          prix: typeof prix === "number" ? prix : null,
          photoUrl: p.small_image?.url ?? null,
        });
      });
  } catch {
    return [];
  }
}

/** Page produit complète — ne sert plus qu'au dernier recours web (webLookup.ts). */
export async function fetchFicheSaq(codeSaq: string, ms = 4000): Promise<FicheVin | null> {
  const html = await fetchTexte(`https://www.saq.com/fr/${codeSaq}`, ms, {
    headers: { "Accept-Language": "fr-CA" },
  });
  return html ? parseSaqProductPage(html) : null;
}

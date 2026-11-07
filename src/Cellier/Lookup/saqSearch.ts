import type { FicheVin } from "../Models/types";
import { fetchTexte } from "./http";
import { parseSaqProductPage } from "./saqParse";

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

export async function searchSaq(
  phrase: string,
  ms = 3000,
): Promise<Array<{ nom: string; codeSaq: string }>> {
  const query = `query { productSearch(phrase: ${JSON.stringify(phrase)}, page_size: 8) {
    items { productView { name sku } } } }`;
  const texte = await fetchTexte(ENDPOINT, ms, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ query }),
  });
  if (!texte) return [];
  try {
    const items = JSON.parse(texte)?.data?.productSearch?.items ?? [];
    return items
      .map((i: any) => ({
        nom: i?.productView?.name ?? "",
        codeSaq: String(i?.productView?.sku ?? ""),
      }))
      .filter((c: any) => c.nom && /^\d+$/.test(c.codeSaq));
  } catch {
    return [];
  }
}

export async function fetchFicheSaq(codeSaq: string, ms = 4000): Promise<FicheVin | null> {
  const html = await fetchTexte(`https://www.saq.com/fr/${codeSaq}`, ms, {
    headers: { "Accept-Language": "fr-CA" },
  });
  return html ? parseSaqProductPage(html) : null;
}

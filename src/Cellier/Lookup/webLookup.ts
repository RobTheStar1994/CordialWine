import type { FicheVin } from "../Models/types";
import { fetchTexte } from "./http";
import { fetchFicheSaq } from "./saqCatalog";

/**
 * Dernier recours : chercher le CUP sur le web et suivre le premier lien saq.com.
 * Utile seulement si la recherche SAQ par code ne connaît pas (ou plus) ce CUP.
 */
export async function lookupWeb(cup: string, ms = 3000): Promise<FicheVin | null> {
  const html = await fetchTexte(
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(`"${cup}"`)}`,
    ms,
  );
  if (!html) return null;
  const m = html.match(/saq\.com\/(?:fr|en|page)\/(?:[^"'\s]*\/)?(\d{5,8})/);
  if (!m) return null;
  const fiche = await fetchFicheSaq(m[1], ms + 1000);
  return fiche ? { ...fiche, source: "web" } : null;
}

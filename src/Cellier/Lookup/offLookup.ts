import { normalizeCup } from "../Models/cup";
import type { FicheVin } from "../Models/types";
import { fetchTexte } from "./http";

/** Open Food Facts par code-barres : le code scanné tel quel, puis normalisé. */
export async function lookupOff(cupScanne: string, ms = 3000): Promise<FicheVin | null> {
  const codes = [...new Set([cupScanne.replace(/\D/g, ""), normalizeCup(cupScanne)])];
  for (const code of codes) {
    if (!code) continue;
    const texte = await fetchTexte(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json`,
      ms,
    );
    if (!texte) continue;
    try {
      const json = JSON.parse(texte);
      if (json.status !== 1 || !json.product) continue;
      const p = json.product;
      const nom = [p.brands, p.product_name].filter(Boolean).join(" ").trim();
      if (!nom) continue;
      return {
        cup: normalizeCup(cupScanne), codeSaq: null, nom, millesimeFiche: null,
        pays: p.countries ?? null, region: null, appellation: null,
        cepages: null, alcool: null, tauxSucre: null, couleur: null,
        format: p.quantity ?? null, particularite: null, prix: null,
        photoUrl: p.image_front_url ?? null, source: "off",
      };
    } catch {
      /* JSON invalide -> source suivante */
    }
  }
  return null;
}

import { normalizeCup } from "../Models/cup";
import type { FicheVin } from "../Models/types";
import { fetchTexte } from "./http";

// Catalog Service d'Adobe Commerce : c'est lui qui alimente la fiche produit de
// saq.com depuis que ses attributs ne sont plus dans le HTML. En-têtes publics, lus
// dans la page le 2026-07-06 et revalidés le 2026-12-31. Si la SAQ change de
// fournisseur, toutes les fonctions d'ici renvoient vide et la chaîne de lookup
// passe à la source suivante.
const ENDPOINT = "https://catalog-service.adobe.io/graphql";
const HEADERS = {
  "Content-Type": "application/json",
  "Magento-Environment-Id": "2ce24571-9db9-4786-84a9-5f129257ccbb",
  "Magento-Website-Code": "base",
  "Magento-Store-Code": "main_website_store",
  "Magento-Store-View-Code": "fr",
  "X-Api-Key": "search_gql",
};

/** Le service refuse plus de 100 codes par requête. */
export const MAX_SKUS = 100;

const ATTRIBUTS = [
  "appellation",
  "cepage",
  "cepage_display",
  "couleur",
  "cup",
  "format_contenant_ml",
  "identite_produit",
  "millesime_produit",
  "particularite",
  "pays_origine",
  "portrait_potentiel_de_garde",
  "pourcentage_alcool_par_volume",
  "region_origine",
  "sous_region_origine_1",
  "taux_sucre",
];

const CHAMPS = `sku name images(roles: ["image"]) { url }
  attributes(names: ${JSON.stringify(ATTRIBUTS)}) { name value }
  ... on SimpleProductView { price { final { amount { value } } } }`;

/** Une valeur d'attribut est une chaîne, une liste, ou absente. */
function texte(valeur: unknown): string | null {
  const t = Array.isArray(valeur) ? valeur.join(", ") : typeof valeur === "string" ? valeur : "";
  return t.trim() || null;
}

/** « 13.500000 » -> « 13,5 % », « <1.2 » -> « <1,2 g/L » : même forme que sur saq.com. */
function mesure(valeur: unknown, unite: string): string | null {
  const m = texte(valeur)?.match(/^([<>]?)\s*(\d+(?:\.\d+)?)$/);
  return m ? `${m[1]}${String(Number(m[2])).replace(".", ",")} ${unite}` : null;
}

/**
 * La SAQ garde l'historique des codes-barres d'un produit :
 * « {'1999-09-29':'03536650000192','2005-02-02':'03536650591003'} ».
 * Rendus normalisés, du plus récent au plus ancien — une vieille bouteille au
 * cellier porte souvent un ancien code.
 */
export function parseCups(valeur: unknown): string[] {
  const paires = [...(texte(valeur) ?? "").matchAll(/'(\d{4}-\d{2}-\d{2})'\s*:\s*'(\d+)'/g)];
  const cups = paires
    .sort((a, b) => b[1].localeCompare(a[1]))
    .map((p) => normalizeCup(p[2]))
    .filter(Boolean);
  return [...new Set(cups)];
}

function couleurDepuisIdentite(identite: string | null): string | null {
  if (!identite) return null;
  if (/rouge/i.test(identite)) return "Rouge";
  if (/blanc/i.test(identite)) return "Blanc";
  if (/ros[ée]/i.test(identite)) return "Rosé";
  return null;
}

/** null si ce n'est pas un produit à code SAQ (recettes de cocktails, cartes-cadeaux…). */
export function ficheDepuisProduit(produit: any): FicheVin | null {
  const codeSaq = String(produit?.sku ?? "");
  const nom = texte(produit?.name);
  if (!nom || !/^\d+$/.test(codeSaq)) return null;

  const attributs = new Map<string, unknown>(
    (produit.attributes ?? []).map((a: any) => [a.name, a.value]),
  );
  const a = (cle: string) => texte(attributs.get(cle));
  const cups = parseCups(attributs.get("cup"));
  const millesime = Number(a("millesime_produit"));
  const format = Number(a("format_contenant_ml"));
  const prix = produit.price?.final?.amount?.value;
  const garde = a("portrait_potentiel_de_garde");

  return {
    cup: cups[0] ?? null,
    cups,
    codeSaq,
    nom,
    millesimeFiche: millesime >= 1900 && millesime <= 2100 ? millesime : null,
    pays: a("pays_origine"),
    region: [a("region_origine"), a("sous_region_origine_1")].filter(Boolean).join(", ") || null,
    appellation: a("appellation"),
    cepages: a("cepage_display") ?? a("cepage"),
    alcool: mesure(attributs.get("pourcentage_alcool_par_volume"), "%"),
    tauxSucre: mesure(attributs.get("taux_sucre"), "g/L"),
    couleur: a("couleur") ?? couleurDepuisIdentite(a("identite_produit")),
    format: format > 0 ? `${format} ml` : null,
    particularite: a("particularite"),
    prix: typeof prix === "number" ? prix : null,
    photoUrl: texte(produit.images?.[0]?.url),
    // renseigné pour un vin sur huit environ; absent plutôt que null, comme `cups`
    ...(garde ? { garde } : {}),
    source: "saq",
  };
}

async function requete(query: string, ms: number): Promise<any | null> {
  const reponse = await fetchTexte(ENDPOINT, ms, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ query }),
  });
  if (!reponse) return null;
  try {
    return JSON.parse(reponse)?.data ?? null;
  } catch {
    return null;
  }
}

const fiches = (produits: unknown): FicheVin[] =>
  (Array.isArray(produits) ? produits : [])
    .map(ficheDepuisProduit)
    .filter((f): f is FicheVin => f !== null);

/**
 * Recherche plein texte : un nom, ou un code-barres — à condition de le passer en
 * GTIN-14 (voir `cupPourSaq` dans chain.ts). Chaque résultat est une fiche complète.
 */
export async function searchSaq(phrase: string, ms = 3000): Promise<FicheVin[]> {
  const data = await requete(
    `{ productSearch(phrase: ${JSON.stringify(phrase)}, page_size: 8) { items { productView { ${CHAMPS} } } } }`,
    ms,
  );
  return fiches(data?.productSearch?.items?.map((i: any) => i?.productView));
}

/** Fiches par code SAQ, `MAX_SKUS` au plus. Les codes inconnus ou retirés sont simplement absents. */
export async function fetchFichesSaq(codes: string[], ms = 8000): Promise<FicheVin[]> {
  if (!codes.length) return [];
  const data = await requete(
    `{ products(skus: ${JSON.stringify(codes.slice(0, MAX_SKUS))}) { ${CHAMPS} } }`,
    ms,
  );
  return fiches(data?.products);
}

export async function fetchFicheSaq(codeSaq: string, ms = 4000): Promise<FicheVin | null> {
  return (await fetchFichesSaq([codeSaq], ms))[0] ?? null;
}

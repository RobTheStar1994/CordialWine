import { normalizeCup } from "../Models/cup";
import type { FicheVin } from "../Models/types";

const ENTITES_NOMMEES: Record<string, string> = {
  amp: "&", nbsp: " ", quot: '"', apos: "'", lt: "<", gt: ">",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë",
  agrave: "à", acirc: "â", aacute: "á", atilde: "ã", auml: "ä",
  ocirc: "ô", oacute: "ó", otilde: "õ", ouml: "ö",
  ucirc: "û", ugrave: "ù", uacute: "ú", uuml: "ü",
  icirc: "î", iuml: "ï", iacute: "í",
  ccedil: "ç", ntilde: "ñ", oelig: "œ",
  Eacute: "É", Egrave: "È", Agrave: "À", Ccedil: "Ç", Ocirc: "Ô",
};

export const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-zA-Z]+);/g, (tout, nom) => ENTITES_NOMMEES[nom] ?? tout)
    .replace(/\s+/g, " ")
    .trim();

const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Ancienne structure (liste d'attributs `data-th`), retirée du HTML par la SAQ fin 2026. */
function attr(html: string, label: string): string | null {
  // label tel qu'il apparaît dans data-th (l'apostrophe y est encodée &#039;)
  const enc = label.replace(/'/g, "&#039;");
  const re = new RegExp(`data-th="${echapper(enc)}"[^>]*>([^<]+)`);
  const m = html.match(re);
  return m ? decode(m[1]) : null;
}

interface ProduitLd {
  name?: string;
  description?: string;
  image?: string;
  sku?: string;
  category?: string;
  offers?: { price?: number | string };
}

/** Bloc JSON-LD `Product` : la seule donnée structurée encore servie dans le HTML. */
function produitLd(html: string): ProduitLd | null {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    try {
      const json = JSON.parse(m[1]);
      if (json?.["@type"] === "Product") return json;
    } catch {
      /* bloc invalide -> suivant */
    }
  }
  return null;
}

const ETIQUETTES = ["Format", "Origine", "Cépage", "Producteur", "Pastille de goût"];

/**
 * La description a la forme :
 * « Vin rouge. Format : 750 ml. Origine : Toscane. Italie. Cépage : A, B. Producteur : X. »
 * Un découpage naïf sur les points casserait « E. Guigal » : on borne chaque valeur
 * par l'étiquette suivante.
 */
function champDescription(description: string, etiquette: string): string | null {
  const suivantes = ETIQUETTES.map(echapper).join("|");
  const re = new RegExp(`${echapper(etiquette)}\\s*:\\s*(.*?)(?=\\.\\s+(?:${suivantes})\\s*:|\\.?\\s*$)`);
  const m = description.match(re);
  return m && m[1].trim() ? m[1].trim() : null;
}

function couleurDepuisType(type: string | null): string | null {
  if (!type) return null;
  if (/rouge/i.test(type)) return "Rouge";
  if (/blanc/i.test(type)) return "Blanc";
  if (/ros[ée]/i.test(type)) return "Rosé";
  return null;
}

const MILLESIME_FINAL = /\b(19|20)\d{2}\b\s*$/;

/** Ce que la SAQ publie sur un produit, que ce soit dans sa page ou dans sa recherche. */
export interface MetaSaq {
  titre: string; // « E. Guigal Côtes du Rhône 2023 | Fiche produit » — seul endroit où figure le millésime
  description: string; // « Vin blanc. Format : 750 ml. Origine : … »
  codeSaq: string | null;
  prix: number | null;
  photoUrl: string | null;
}

/** Fiche tirée du titre et de la description : tout sauf appellation, alcool, sucre et CUP. */
export function ficheDepuisMeta(meta: MetaSaq): FicheVin {
  const titre = decode(meta.titre.split("|")[0]);
  const description = decode(meta.description);
  const origine = champDescription(description, "Origine");
  const coupe = origine ? origine.lastIndexOf(". ") : -1;
  const mMillesime = titre.match(MILLESIME_FINAL);

  return {
    cup: null,
    codeSaq: meta.codeSaq,
    nom: (mMillesime ? titre.slice(0, mMillesime.index) : titre).trim(),
    millesimeFiche: mMillesime ? Number(mMillesime[0]) : null,
    pays: origine ? origine.slice(coupe + 1).trim() : null,
    region: coupe > 0 ? origine!.slice(0, coupe).trim() : null,
    appellation: null,
    cepages: champDescription(description, "Cépage"),
    alcool: null,
    tauxSucre: null,
    couleur: couleurDepuisType(description.split(/\.\s/)[0]),
    format: champDescription(description, "Format"),
    particularite: null,
    prix: meta.prix,
    // les paramètres de redimensionnement de certaines URL sont vides : on garde l'image brute
    photoUrl: meta.photoUrl ? meta.photoUrl.split("?")[0].replace(/^\/\//, "https://") : null,
    source: "saq",
  };
}

export function parseSaqProductPage(html: string): FicheVin | null {
  const titreM = html.match(/<title>([^<]+)/);
  const titre = titreM ? decode(titreM[1]) : "";
  if (!titre || /page non trouv/i.test(titre)) return null;

  const ld = produitLd(html);
  const codeSaq = attr(html, "Code SAQ") ?? (ld?.sku ? String(ld.sku) : null);
  const cupBrut = attr(html, "Code CUP");
  if (!codeSaq && !cupBrut) return null; // pas une page produit

  const prixLd = ld?.offers?.price != null ? Number(ld.offers.price) : NaN;
  const prixM = html.match(/"price":\s*"?([0-9.]+)/);
  const photoM = html.match(/property="og:image" content="([^"]+)"/);
  const meta = ficheDepuisMeta({
    titre,
    description: ld?.description ?? ld?.category ?? "",
    codeSaq,
    prix: Number.isFinite(prixLd) ? prixLd : prixM ? Number(prixM[1]) : null,
    photoUrl: ld?.image ?? (photoM ? photoM[1] : null),
  });

  // Les attributs `data-th`, quand la page les sert encore, sont plus précis que la description.
  return {
    ...meta,
    cup: cupBrut ? normalizeCup(cupBrut) : null,
    pays: attr(html, "Pays") ?? meta.pays,
    region: attr(html, "Région") ?? meta.region,
    appellation: attr(html, "Appellation d'origine"),
    cepages: attr(html, "Cépage") ?? meta.cepages,
    alcool: attr(html, "Degré d'alcool"),
    tauxSucre: attr(html, "Taux de sucre"),
    couleur: attr(html, "Couleur") ?? meta.couleur,
    format: attr(html, "Format") ?? meta.format,
    particularite: attr(html, "Particularité"),
  };
}

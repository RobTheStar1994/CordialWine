import { normalizeCup } from "../Models/cup";
import type { FicheVin } from "../Models/types";

// Entités rencontrées en vrai sur saq.com (mêmes que celles décodées par
// scripts/harvest_saq.sh du dépôt parent).
const ENTITES: Array<[RegExp, string]> = [
  [/&#0?39;/g, "'"],
  [/&nbsp;/g, " "],
  [/&eacute;/g, "é"],
  [/&egrave;/g, "è"],
  [/&ecirc;/g, "ê"],
  [/&agrave;/g, "à"],
  [/&ocirc;/g, "ô"],
  [/&amp;/g, "&"],
];

const decode = (s: string) =>
  ENTITES.reduce((acc, [re, rep]) => acc.replace(re, rep), s)
    .replace(/\s+/g, " ")
    .trim();

const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function attr(html: string, label: string): string | null {
  // label tel qu'il apparaît dans data-th (l'apostrophe y est encodée &#039;)
  const enc = label.replace(/'/g, "&#039;");
  const re = new RegExp(`data-th="${echapper(enc)}"[^>]*>([^<]+)`);
  const m = html.match(re);
  return m ? decode(m[1]) : null;
}

export function parseSaqProductPage(html: string): FicheVin | null {
  const titreM = html.match(/<title>([^|<]+)/);
  const titre = titreM ? decode(titreM[1]) : "";
  if (!titre || /page non trouv/i.test(titre)) return null;

  const codeSaq = attr(html, "Code SAQ");
  const cupBrut = attr(html, "Code CUP");
  if (!codeSaq && !cupBrut) return null; // pas une page produit

  const mMillesime = titre.match(/\b(19|20)\d{2}\b\s*$/);
  const prixM = html.match(/"price":([0-9.]+)/);
  const photoM = html.match(/property="og:image" content="([^"]+)"/);

  return {
    cup: cupBrut ? normalizeCup(cupBrut) : null,
    codeSaq,
    nom: (mMillesime ? titre.slice(0, mMillesime.index) : titre).trim(),
    millesimeFiche: mMillesime ? Number(mMillesime[0]) : null,
    pays: attr(html, "Pays"),
    region: attr(html, "Région"),
    appellation: attr(html, "Appellation d'origine"),
    cepages: attr(html, "Cépage"),
    alcool: attr(html, "Degré d'alcool"),
    tauxSucre: attr(html, "Taux de sucre"),
    couleur: attr(html, "Couleur"),
    format: attr(html, "Format"),
    particularite: attr(html, "Particularité"),
    prix: prixM ? Number(prixM[1]) : null,
    photoUrl: photoM ? photoM[1] : null,
    source: "saq",
  };
}

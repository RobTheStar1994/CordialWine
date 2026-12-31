import type { AvisBacchus } from "../Models/types";

// Les Fidèles de Bacchus (fidelesdebacchus.com) publient leurs recommandations en
// pages HTML statiques, par tranche de prix. Chaque vin y a sa pastille de cote
// (« Images/91PTSweb.jpg »), son nom suivi du millésime, son code SAQ et son
// « Apogée anticipé: 2026-2029 ». On ne lit que ces chiffres : les textes de
// dégustation sont le travail de l'auteur et restent chez lui, d'où le lien `page`.
//
// Rien ici ne touche au réseau : la récolte (scripts/harvest_seed.ts) télécharge les
// pages, ce module les analyse. Si le site change de gabarit, les fonctions renvoient
// simplement moins d'avis, et la récolte garde ceux de la seed précédente.

export const SITE_BACCHUS = "https://www.fidelesdebacchus.com/";
export const INDEX_BACCHUS = "Recommandation.htm";

const PASTILLE = /<img[^>]+src\s*=\s*["']?Images\/(\d{2,3})\s*PTS[^"'>\s]*/gi;

const texteDe = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Un code SAQ s'écrit « 00521518 » chez Bacchus et « 521518 » au catalogue. */
export const codeSaqNormalise = (code: string) => code.replace(/\D/g, "").replace(/^0+/, "");

/** Les pages de recommandations liées depuis l'index (« Recomm25.htm », « Recomm20B.htm »…). */
export function pagesBacchus(indexHtml: string): string[] {
  const pages = [...indexHtml.matchAll(/href\s*=\s*["']?(Recomm\w*\.htm)/gi)].map((m) => m[1]);
  return [...new Set(pages)].filter((p) => p.toLowerCase() !== INDEX_BACCHUS.toLowerCase());
}

/** Les avis d'une page, par code SAQ. Un vin sans code (importation privée) est ignoré. */
export function parseAvisBacchus(html: string, page: string): Map<string, AvisBacchus> {
  const avis = new Map<string, AvisBacchus>();
  const pastilles = [...html.matchAll(PASTILLE)];

  pastilles.forEach((pastille, i) => {
    // Le vin tient entre sa pastille et la suivante.
    const debut = pastille.index ?? 0;
    const bloc = html.slice(debut, pastilles[i + 1]?.index ?? html.length);
    const texte = texteDe(bloc);

    const code = texte.match(/Code\s*:\s*(\d{5,8})\b/);
    if (!code) return;

    // La première ligne (jusqu'au premier saut) est le nom, millésime en fin.
    const ligneNom = bloc.slice(bloc.indexOf(">") + 1).split(/<br/i)[0];
    // L'année est souvent coupée par le balisage (« 20<font>21 ») : espaces tolérées.
    const annee = texteDe(ligneNom).match(/\b((?:1\s?9|2\s?0)\s?\d\s?\d)$/);
    const millesime = annee ? Number(annee[1].replace(/\s/g, "")) : null;
    const ancre = ligneNom.match(/<a\s+name\s*=\s*["']?([^"'>\s]+)/i);

    const note = Number(pastille[1]);
    const apogee = texte.match(/Apog[ée]e\s+anticip[ée]e?\s*:\s*(\d{4})\s*[-–]\s*(\d{4})\b/i);
    const de = apogee ? Number(apogee[1]) : null;
    const a = apogee ? Number(apogee[2]) : null;
    // une fenêtre incohérente (faute de frappe sur le site) vaut mieux absente que fausse
    const fenetreValide = de !== null && a !== null && de <= a && a - de <= 60 && de >= (millesime ?? 1980);

    const lu: AvisBacchus = {
      note: note >= 70 && note <= 100 ? note : null,
      millesime,
      boireDe: fenetreValide ? de : null,
      boireA: fenetreValide ? a : null,
      page: ancre ? `${page}#${ancre[1]}` : page,
    };
    if (lu.note === null && lu.boireDe === null) return;

    // Un vin recommandé sur deux pages : on garde le millésime le plus récent.
    const cle = codeSaqNormalise(code[1]);
    const connu = avis.get(cle);
    if (!connu || (lu.millesime ?? 0) > (connu.millesime ?? 0)) avis.set(cle, lu);
  });

  return avis;
}

/** Réunit les avis de plusieurs pages; à code égal, le millésime le plus récent l'emporte. */
export function fusionnerAvis(parPage: Array<Map<string, AvisBacchus>>): Record<string, AvisBacchus> {
  const tous: Record<string, AvisBacchus> = {};
  for (const page of parPage) {
    for (const [code, avis] of page) {
      const connu = tous[code];
      if (!connu || (avis.millesime ?? 0) > (connu.millesime ?? 0)) tous[code] = avis;
    }
  }
  return tous;
}

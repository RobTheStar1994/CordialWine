import type { AvisBacchus } from "../Models/types";

export interface Fenetre {
  boireDe: number;
  boireA: number;
}

/**
 * La fenêtre de consommation que donnent les Fidèles de Bacchus. L'avis porte sur un
 * millésime précis : pour un autre millésime du même vin, la fenêtre glisse d'autant
 * d'années (un 2022 dont le 2024 est donné 2026-2029 se propose à 2024-2027). Sans
 * millésime d'un côté ou de l'autre, on reprend la fenêtre telle quelle.
 */
export function fenetreSuggeree(
  avis: AvisBacchus | null | undefined,
  millesime: number | null,
): Fenetre | null {
  if (!avis || avis.boireDe == null || avis.boireA == null) return null;
  const decalage = millesime && avis.millesime ? millesime - avis.millesime : 0;
  return { boireDe: avis.boireDe + decalage, boireA: avis.boireA + decalage };
}

/**
 * Ce que dit la SAQ, quand elle le dit : « À boire ou à garder 6 ans suivant le
 * millésime » donne millésime à millésime + 6. « Prêt à boire » ne donne pas de fin,
 * donc pas de fenêtre : mieux vaut un champ vide qu'une année inventée.
 */
export function fenetreSaq(garde: string | null | undefined, millesime: number | null): Fenetre | null {
  const annees = garde?.match(/garder\s+(\d{1,2})\s+ans?\b/i);
  if (!annees || !millesime) return null;
  return { boireDe: millesime, boireA: millesime + Number(annees[1]) };
}

export type SourceFenetre = "bacchus" | "saq";

/** La fenêtre à proposer pour un lot : la critique d'abord (plus précise), la SAQ à défaut. */
export function suggestionFenetre(
  avis: AvisBacchus | null | undefined,
  garde: string | null | undefined,
  millesime: number | null,
): (Fenetre & { source: SourceFenetre }) | null {
  const bacchus = fenetreSuggeree(avis, millesime);
  if (bacchus) return { ...bacchus, source: "bacchus" };
  const saq = fenetreSaq(garde, millesime);
  return saq ? { ...saq, source: "saq" } : null;
}

export const NOM_SOURCE: Record<SourceFenetre, string> = {
  bacchus: "Les Fidèles de Bacchus",
  saq: "the SAQ",
};

/** « 91/100 (2023 vintage) » : la cote, et le millésime sur lequel elle porte. */
export function libelleAvis(avis: AvisBacchus | null | undefined): string | null {
  if (!avis || avis.note == null) return null;
  return avis.millesime ? `${avis.note}/100 (${avis.millesime} vintage)` : `${avis.note}/100`;
}

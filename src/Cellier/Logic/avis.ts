import type { AvisBacchus } from "../Models/types";

/**
 * La fenêtre de consommation à proposer pour un lot. L'avis porte sur un millésime
 * précis : pour un autre millésime du même vin, la fenêtre glisse d'autant d'années
 * (un 2022 dont le 2024 est donné 2026-2029 se propose à 2024-2027). Sans millésime
 * d'un côté ou de l'autre, on reprend la fenêtre telle quelle.
 */
export function fenetreSuggeree(
  avis: AvisBacchus | null | undefined,
  millesime: number | null,
): { boireDe: number; boireA: number } | null {
  if (!avis || avis.boireDe == null || avis.boireA == null) return null;
  const decalage = millesime && avis.millesime ? millesime - avis.millesime : 0;
  return { boireDe: avis.boireDe + decalage, boireA: avis.boireA + decalage };
}

/** « 91/100 (2023 vintage) » : la cote, et le millésime sur lequel elle porte. */
export function libelleAvis(avis: AvisBacchus | null | undefined): string | null {
  if (!avis || avis.note == null) return null;
  return avis.millesime ? `${avis.note}/100 (${avis.millesime} vintage)` : `${avis.note}/100`;
}

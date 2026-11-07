import type { Bouteille } from "../Models/types";

export type StatutApogee = "garder" | "pret" | "urgent" | "passe";

/** null si la bouteille est bue ou n'a pas de fenêtre de consommation. */
export function statutApogee(
  b: Pick<Bouteille, "boireDe" | "boireA" | "statut">,
  annee: number,
): StatutApogee | null {
  if (b.statut === "bue" || b.boireDe == null || b.boireA == null) return null;
  if (annee < b.boireDe) return "garder";
  if (annee > b.boireA) return "passe";
  if (annee === b.boireA) return "urgent";
  return "pret";
}

/** Découpe un texte collé (backlog Notion, notes) en noms de vins propres. */
export function parseListeSouhaits(texte: string): string[] {
  return texte
    .split("\n")
    .map((l) => l.replace(/^[\s#*•-]+/, "").trim())
    .filter(Boolean);
}

import { theme } from "~/Constants/theme";

import { categorieCouleur, type LigneCave, type StatutApogee } from "../Logic/cave";
import { zoneDuLot } from "../Logic/plan";
import type { FicheVin } from "../Models/types";

// Les fiches gardent les valeurs de la SAQ (« Rouge », « Vallée du Rhône »);
// seuls les libellés de l'interface sont en anglais, comme le reste de Cordial.

/** Valeurs proposées à la saisie. `value` est ce qui est enregistré sur la fiche. */
export const COULEURS = [
  { value: "Rouge", label: "Red" },
  { value: "Blanc", label: "White" },
  { value: "Rosé", label: "Rosé" },
];

export const libelleCouleur = (couleur: string | null) =>
  COULEURS.find((c) => c.value === couleur)?.label ?? couleur ?? "";

export const LIBELLE_APOGEE: Record<StatutApogee, string> = {
  garder: "Keep",
  pret: "Ready",
  urgent: "Drink this year",
  passe: "Past its window",
};

/**
 * Pastille de la carte : seul repère de couleur propre au cellier. Teintes assez
 * soutenues pour que le millésime, écrit en blanc par-dessus, reste lisible.
 */
export function teinteVin(couleur: string | null): string {
  if (couleur && /ros[ée]/i.test(couleur)) return "#c2677a";
  const categorie = categorieCouleur(couleur);
  if (categorie === "rouge") return "#7a1f3d";
  if (categorie === "blanc") return "#a3822c";
  return theme.colors.secondary;
}

export const formatPrix = (prix: number) =>
  `$${prix.toFixed(2).replace(/\.00$/, "")}`;

export const origine = (fiche: Pick<FicheVin, "region" | "pays">) =>
  [fiche.region, fiche.pays].filter(Boolean).join(", ");

/** « Sous-sol · Upper Zone · Shelf 3 · au fond » : du plus large au plus précis. */
export function lieu(ligne: LigneCave): string {
  const zone = zoneDuLot(ligne);
  return [ligne.cave?.nom, zone?.nom, zone ? `Shelf ${ligne.tablette}` : null, ligne.emplacement]
    .filter(Boolean)
    .join(" · ");
}

export const nomAvecMillesime = (nom: string, millesime: number | null) =>
  millesime ? `${nom} ${millesime}` : nom;

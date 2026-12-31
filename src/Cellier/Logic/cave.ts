import type { Bouteille, Cave, Vin } from "../Models/types";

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

/** Un lot, avec son vin et son cellier : ce que les écrans affichent. */
export interface LigneCave extends Bouteille {
  vin: Vin;
  cave: Cave | undefined;
}

export type CategorieCouleur = "rouge" | "blanc" | "autre";

/** Les sources écrivent « Rouge », « Vin rouge », « Blanc »… Tout le reste (rosé, ambré, inconnu) est « autre ». */
export function categorieCouleur(couleur: string | null): CategorieCouleur {
  if (couleur && /rouge/i.test(couleur)) return "rouge";
  if (couleur && /blanc/i.test(couleur)) return "blanc";
  return "autre";
}

export interface FiltresCave {
  recherche: string;
  caveId: string | null; // null = tous les celliers
  couleurs: CategorieCouleur[];
  aBoireSeulement: boolean;
}

const sansAccents = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Dans la fenêtre de consommation, ou au-delà : à boire sans attendre. */
export const estABoire = (b: Pick<Bouteille, "boireDe" | "boireA" | "statut">, annee: number) => {
  const statut = statutApogee(b, annee);
  return statut === "pret" || statut === "urgent" || statut === "passe";
};

/** Filtre puis trie par nom et millésime. Tous les mots de la recherche doivent apparaître. */
export function filtrerLignes(lignes: LigneCave[], filtres: FiltresCave, annee: number): LigneCave[] {
  const mots = sansAccents(filtres.recherche).split(/\s+/).filter(Boolean);
  return lignes
    .filter((l) => {
      if (filtres.caveId && l.caveId !== filtres.caveId) return false;
      if (!filtres.couleurs.includes(categorieCouleur(l.vin.couleur))) return false;
      if (filtres.aBoireSeulement && !estABoire(l, annee)) return false;
      if (!mots.length) return true;
      const texte = sansAccents(
        [l.vin.nom, l.millesime, l.vin.pays, l.vin.region, l.vin.appellation, l.vin.cepages, l.emplacement]
          .filter(Boolean)
          .join(" "),
      );
      return mots.every((m) => texte.includes(m));
    })
    .sort(
      (a, b) =>
        sansAccents(a.vin.nom).localeCompare(sansAccents(b.vin.nom)) ||
        (a.millesime ?? 0) - (b.millesime ?? 0),
    );
}

/** Valeur : prix payé, sinon prix SAQ de la fiche. Les lots sans aucun prix comptent pour 0. */
export function resumeCave(lignes: LigneCave[]): { bouteilles: number; valeur: number } {
  return lignes.reduce(
    (somme, l) => ({
      bouteilles: somme.bouteilles + l.quantite,
      valeur: somme.valeur + l.quantite * (l.prixPaye ?? l.vin.prix ?? 0),
    }),
    { bouteilles: 0, valeur: 0 },
  );
}

import type { Bouteille, Cave, Souhait, Vin } from "../Models/types";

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

/** Une ligne d'une liste collée : le vin, ce qu'on en disait, et son code SAQ s'il y figurait. */
export interface EntreeListe {
  nom: string;
  note: string;
  codeSaq: string | null;
}

const ENTETE_DE_TABLEAU = /^(vins?|wines?|nom|name)$/i;
const estLigneDeTableau = (ligne: string) => ligne.includes("|") || ligne.includes("\t");

/** Retire le balisage Markdown d'une cellule : gras, code, lien réduit à son texte. */
const sansMarkdown = (cellule: string) =>
  cellule
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|`/g, "")
    .trim();

const MOTIFS_CODE_SAQ = [
  /https?:\/\/(?:www\.)?saq\.com\/\S*?\/(\d{5,8})\b\S*/i,
  /\bSAQ\s*[:#]?\s*(\d{5,8})\b/i,
  /^(\d{6,8})$/,
];

/**
 * Sépare un code SAQ (« SAQ 12345678 », lien saq.com, ou cellule de 6 à 8 chiffres) du
 * reste. Le code se lit avant de retirer le Markdown : il est souvent dans l'adresse
 * d'un lien, que le nettoyage fait disparaître.
 */
function extraireCodeSaq(cellule: string): { reste: string; code: string | null } {
  const motif = MOTIFS_CODE_SAQ.find((m) => m.test(cellule.trim()));
  const code = motif ? cellule.trim().match(motif)![1].replace(/^0+/, "") : null;
  const reste = MOTIFS_CODE_SAQ.reduce((texte, m) => texte.replace(m, "").trim(), sansMarkdown(cellule));
  return { reste, code };
}

/**
 * Découpe un texte collé en vins à acheter. Deux formes :
 *  - une liste simple, un vin par ligne (puces et dièses retirés);
 *  - un tableau — copié de Notion ou d'un tableur, en Markdown (« | ») ou en
 *    tabulations : la première colonne est le vin, les suivantes deviennent sa note.
 *    Dès qu'il y a un tableau, le texte autour (titres, paragraphes) est ignoré.
 */
export function parseListeSouhaits(texte: string): EntreeListe[] {
  const lignes = texte
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const tableau = lignes.some(estLigneDeTableau);
  const entrees: EntreeListe[] = [];

  for (const ligne of lignes) {
    let cellules: string[];
    if (!tableau) {
      cellules = [ligne.replace(/^[\s#*•-]+/, "")];
    } else if (!estLigneDeTableau(ligne)) {
      continue;
    } else {
      cellules = ligne.includes("|") ? ligne.replace(/^\||\|$/g, "").split("|") : ligne.split("\t");
      if (cellules.every((c) => /^[\s:-]*$/.test(c))) continue; // ligne de séparation « |---|---| »
    }

    let codeSaq: string | null = null;
    const textes = cellules.map((cellule) => {
      const { reste, code } = extraireCodeSaq(cellule);
      codeSaq = codeSaq ?? code;
      return reste;
    });
    const nom = textes[0] || (codeSaq ? `SAQ ${codeSaq}` : "");
    if (!nom || (tableau && ENTETE_DE_TABLEAU.test(nom))) continue;
    entrees.push({ nom, note: textes.slice(1).filter(Boolean).join(" · "), codeSaq });
  }
  return entrees;
}

/**
 * La liste d'achats en texte, à emporter en succursale :
 * « • Muga Reserva — SAQ 855007 — $28.95 — prêt + 5-8 ans ». Un prix à jour
 * (`prixActuels`, par code SAQ) remplace celui mémorisé avec le souhait.
 */
export function texteListeSouhaits(souhaits: Souhait[], prixActuels: Record<string, number> = {}): string {
  return souhaits
    .map((s) => {
      const code = s.fiche?.codeSaq ?? null;
      const prix = (code ? prixActuels[code] : undefined) ?? s.fiche?.prix ?? null;
      return [`• ${s.nom}`, code ? `SAQ ${code}` : "", prix != null ? `$${prix.toFixed(2)}` : "", s.note ?? ""]
        .filter(Boolean)
        .join(" — ");
    })
    .join("\n");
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

/**
 * nom : alphabétique. boire : fin de fenêtre la plus proche d'abord (ce qui presse).
 * millesime : le plus vieux d'abord. prix : le plus cher. achat : le plus récent.
 * cote : la meilleure cote d'abord. pays : par pays puis région.
 */
export type TriCave = "nom" | "boire" | "millesime" | "prix" | "achat" | "cote" | "pays";

export interface FiltresCave {
  recherche: string;
  caveId: string | null; // null = tous les celliers
  couleurs: CategorieCouleur[];
  aBoireSeulement: boolean;
  tri?: TriCave; // « nom » par défaut
  /** La cote d'un lot, pour le tri « cote » (elle vit dans la seed, pas dans le cellier). */
  cote?: (ligne: LigneCave) => number | null;
}

export const sansAccents = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Compare deux valeurs; celles qui manquent vont à la fin, dans les deux sens. */
function comparer<T extends number | string>(a: T | null, b: T | null, sens: 1 | -1): number {
  if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1;
  return a < b ? -sens : a > b ? sens : 0;
}

export const prixDuLot = (l: LigneCave) => l.prixPaye ?? l.vin.prix ?? null;

const lieuNormalise = (texte: string | null) => (texte ? sansAccents(texte) : null);

function comparateur(filtres: FiltresCave): (a: LigneCave, b: LigneCave) => number {
  const cote = filtres.cote ?? (() => null);
  switch (filtres.tri) {
    case "boire":
      return (a, b) => comparer(a.boireA, b.boireA, 1) || comparer(a.boireDe, b.boireDe, 1);
    case "millesime":
      return (a, b) => comparer(a.millesime, b.millesime, 1);
    case "prix":
      return (a, b) => comparer(prixDuLot(a), prixDuLot(b), -1);
    case "achat":
      return (a, b) => comparer(a.dateAchat, b.dateAchat, -1);
    case "cote":
      return (a, b) => comparer(cote(a), cote(b), -1);
    case "pays":
      return (a, b) =>
        comparer(lieuNormalise(a.vin.pays), lieuNormalise(b.vin.pays), 1) ||
        comparer(lieuNormalise(a.vin.region), lieuNormalise(b.vin.region), 1);
    default:
      return () => 0;
  }
}

/** Dans la fenêtre de consommation, ou au-delà : à boire sans attendre. */
export const estABoire = (b: Pick<Bouteille, "boireDe" | "boireA" | "statut">, annee: number) => {
  const statut = statutApogee(b, annee);
  return statut === "pret" || statut === "urgent" || statut === "passe";
};

/**
 * Filtre puis trie. Tous les mots de la recherche doivent apparaître. Quel que soit
 * le tri, le nom puis le millésime départagent les égalités.
 */
export function filtrerLignes(lignes: LigneCave[], filtres: FiltresCave, annee: number): LigneCave[] {
  const mots = sansAccents(filtres.recherche).split(/\s+/).filter(Boolean);
  const tri = comparateur(filtres);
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
        tri(a, b) ||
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

export interface StatsCave {
  bouteilles: number;
  parCouleur: Record<CategorieCouleur, number>;
  /** Du pays le plus représenté au moins représenté; `pays: null` = origine inconnue. */
  parPays: Array<{ pays: string | null; bouteilles: number }>;
  aBoire: number; // dans leur fenêtre, ou au-delà
  aGarder: number; // fenêtre pas encore ouverte
  sansFenetre: number;
}

/** Le portrait du cellier, en nombre de bouteilles (pas de lots). */
export function statsCave(lignes: LigneCave[], annee: number): StatsCave {
  const stats: StatsCave = {
    bouteilles: 0,
    parCouleur: { rouge: 0, blanc: 0, autre: 0 },
    parPays: [],
    aBoire: 0,
    aGarder: 0,
    sansFenetre: 0,
  };
  const pays = new Map<string | null, number>();
  for (const l of lignes) {
    stats.bouteilles += l.quantite;
    stats.parCouleur[categorieCouleur(l.vin.couleur)] += l.quantite;
    pays.set(l.vin.pays, (pays.get(l.vin.pays) ?? 0) + l.quantite);
    const statut = statutApogee(l, annee);
    if (statut === null) stats.sansFenetre += l.quantite;
    else if (statut === "garder") stats.aGarder += l.quantite;
    else stats.aBoire += l.quantite;
  }
  stats.parPays = [...pays]
    .map(([nom, bouteilles]) => ({ pays: nom, bouteilles }))
    .sort((a, b) => b.bouteilles - a.bouteilles || (a.pays ?? "~").localeCompare(b.pays ?? "~"));
  return stats;
}

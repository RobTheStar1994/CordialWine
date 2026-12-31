/**
 * Le scanner rend un EAN-13, la SAQ stocke un GTIN-14 : on compare toujours normalisé.
 * Le CUP identifie le produit, jamais le millésime — celui-ci vit sur la bouteille.
 */
export function normalizeCup(code: string): string {
  return code.replace(/\D/g, "").replace(/^0+/, "");
}

/** Vrai si `code` est le CUP courant du produit ou l'un de ses anciens CUP. */
export function porteLeCup(
  fiche: { cup: string | null; cups?: string[] },
  code: string,
): boolean {
  const cherche = normalizeCup(code);
  if (!cherche) return false;
  return [fiche.cup, ...(fiche.cups ?? [])].some((c) => !!c && normalizeCup(c) === cherche);
}

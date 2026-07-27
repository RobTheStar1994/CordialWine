/**
 * Le scanner rend un EAN-13, la SAQ stocke un GTIN-14 : on compare toujours normalisé.
 * Le CUP identifie le produit, jamais le millésime — celui-ci vit sur la bouteille.
 */
export function normalizeCup(code: string): string {
  return code.replace(/\D/g, "").replace(/^0+/, "");
}

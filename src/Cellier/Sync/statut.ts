/**
 * État de la synchro, pour l'affichage. Volontairement hors de Redux : c'est l'état
 * d'une connexion, pas une donnée du cellier — il ne doit être ni persisté ni sauvegardé.
 */
export interface StatutSync {
  etat: "inactif" | "connexion" | "actif" | "erreur";
  message: string | null; // détail de l'erreur
  dernierEchange: number | null; // Date.now() du dernier envoi ou de la dernière réception
}

let statut: StatutSync = { etat: "inactif", message: null, dernierEchange: null };
const abonnes = new Set<() => void>();

export const lireStatut = () => statut;

export function publierStatut(partiel: Partial<StatutSync>): void {
  statut = { ...statut, ...partiel };
  abonnes.forEach((prevenir) => prevenir());
}

/** Compatible avec `useSyncExternalStore`. */
export function sAbonner(prevenir: () => void): () => void {
  abonnes.add(prevenir);
  return () => abonnes.delete(prevenir);
}

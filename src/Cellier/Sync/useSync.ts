import { useEffect, useSyncExternalStore } from "react";
import { useSelector, useStore } from "react-redux";

import { foyerIdSelector } from "../Utils/selectors";
import { assurerConnexion, configFirebase, servicesFirebase } from "./firebase";
import { demarrerSync, type StoreCellier } from "./moteur";
import { lireStatut, publierStatut, sAbonner } from "./statut";

/**
 * Tient la synchro en marche tant que l'appareil est relié à un foyer. À monter une
 * seule fois, dans l'écran du cellier : tant qu'il n'a pas été ouvert, rien du
 * cellier ne peut avoir changé sur cet appareil, donc rien ne presse.
 */
export function useSyncFamiliale(): void {
  const store = useStore() as unknown as StoreCellier;
  const foyerId = useSelector(foyerIdSelector);

  useEffect(() => {
    if (!foyerId || !configFirebase()) {
      publierStatut({ etat: "inactif", message: null });
      return;
    }
    let arreter = () => {};
    let annule = false;
    publierStatut({ etat: "connexion", message: null });
    (async () => {
      try {
        await assurerConnexion();
        if (!annule) arreter = demarrerSync(servicesFirebase().db, foyerId, store, publierStatut);
      } catch (e) {
        if (!annule) publierStatut({ etat: "erreur", message: (e as any)?.message ?? String(e) });
      }
    })();
    return () => {
      annule = true;
      arreter();
    };
  }, [foyerId, store]);
}

export const useStatutSync = () => useSyncExternalStore(sAbonner, lireStatut, lireStatut);

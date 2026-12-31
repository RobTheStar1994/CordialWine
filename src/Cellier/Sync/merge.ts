import type { Enregistrement } from "../Reducers/cellierActions";

// La règle de toute la synchro tient ici : pour un même identifiant, l'enregistrement
// dont `majLe` est le plus grand gagne (« dernière écriture gagne »). Une suppression
// est un enregistrement comme un autre (`supprime: true`), donc elle se propage et
// peut être battue par une modification plus récente.

/** Ce qui vient du réseau n'est retenu que s'il a la forme minimale d'un enregistrement. */
export function estEnregistrement(valeur: unknown): valeur is Enregistrement {
  const e = valeur as Enregistrement | null;
  return !!e && typeof e.id === "string" && e.id !== "" && Number.isFinite(e.majLe);
}

/**
 * Intègre des enregistrements reçus d'un autre appareil. Rend la liste d'origine,
 * à l'identique, si rien n'était plus récent — le reducer s'en sert pour ne pas
 * redessiner l'écran à chaque écho du serveur.
 */
export function fusionner<T extends Enregistrement>(locaux: T[], distants: Enregistrement[]): T[] {
  const index = new Map(locaux.map((e, i) => [e.id, i]));
  let resultat = locaux;
  for (const distant of distants) {
    if (!estEnregistrement(distant)) continue;
    const i = index.get(distant.id);
    if (i === undefined) {
      if (resultat === locaux) resultat = [...locaux];
      index.set(distant.id, resultat.length);
      resultat.push(distant as T);
    } else if (distant.majLe > resultat[i].majLe) {
      if (resultat === locaux) resultat = [...locaux];
      resultat[i] = distant as T;
    }
  }
  return resultat;
}

/**
 * Les enregistrements locaux que le serveur n'a pas, ou a en plus ancien.
 * `connus` : identifiant -> `majLe` de la version présente sur le serveur.
 */
export function aEnvoyer<T extends Enregistrement>(locaux: T[], connus: Map<string, number>): T[] {
  return locaux.filter((e) => {
    const distant = connus.get(e.id);
    return distant === undefined || e.majLe > distant;
  });
}

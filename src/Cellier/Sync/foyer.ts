import { deleteField, doc, getDoc, setDoc, updateDoc, type Firestore } from "firebase/firestore";

// Un foyer = un cellier familial partagé. Son identifiant Firestore EST le code
// d'invitation : le connaître suffit pour s'y joindre (voir firestore.rules). Ce
// fichier ne dépend que du SDK Firebase, pas de React Native, pour pouvoir être
// exercé tel quel contre l'émulateur (scripts/sync_emulator_check.ts).

// Sans I, L, O, 0 ni 1 : le code se dicte et se tape au téléphone.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LONGUEUR = 8;

function octetsAleatoires(n: number): number[] {
  const crypto = (globalThis as any).crypto;
  if (crypto?.getRandomValues) return [...crypto.getRandomValues(new Uint8Array(n))];
  return Array.from({ length: n }, () => Math.floor(Math.random() * 256));
}

export const nouveauCode = () =>
  octetsAleatoires(LONGUEUR)
    .map((o) => ALPHABET[o % ALPHABET.length])
    .join("");

/** « k7qm-4txp » -> « K7QM4TXP ». Rend "" si ce n'est pas un code plausible. */
export function normaliserCode(saisie: string): string {
  const code = saisie.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === LONGUEUR && [...code].every((c) => ALPHABET.includes(c)) ? code : "";
}

/** « K7QM4TXP » -> « K7QM-4TXP », pour l'affichage. */
export const afficherCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

const refFoyer = (db: Firestore, code: string) => doc(db, "foyers", code);

/** Crée un foyer dont `uid` est le premier membre. Rend son code d'invitation. */
export async function creerFoyer(db: Firestore, uid: string, nom: string): Promise<string> {
  let derniereErreur: unknown;
  for (let essai = 0; essai < 3; essai++) {
    const code = nouveauCode();
    try {
      // Si le code existe déjà, ce setDoc est une mise à jour d'un foyer dont on
      // n'est pas membre : les règles la refusent, et on tire un autre code.
      await setDoc(refFoyer(db, code), { nom, membres: { [uid]: true }, creeLe: Date.now() });
      return code;
    } catch (e) {
      derniereErreur = e;
      if ((e as any)?.code !== "permission-denied") break;
    }
  }
  throw derniereErreur;
}

/** false si aucun foyer ne porte ce code. */
export async function joindreFoyer(db: Firestore, uid: string, code: string): Promise<boolean> {
  const instantane = await getDoc(refFoyer(db, code));
  if (!instantane.exists()) return false;
  await updateDoc(refFoyer(db, code), { [`membres.${uid}`]: true });
  return true;
}

/** Retire `uid` des membres. Les données du foyer restent en ligne pour les autres. */
export async function quitterFoyer(db: Firestore, uid: string, code: string): Promise<void> {
  await updateDoc(refFoyer(db, code), { [`membres.${uid}`]: deleteField() });
}

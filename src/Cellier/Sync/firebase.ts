import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getApps, initializeApp } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { Platform } from "react-native";

// Seul fichier de la synchro qui dépend de l'app (Expo, React Native). La
// configuration vient de `firebase.config.json` à la racine du dépôt, injecté dans
// `extra.firebase` par app.config.js. Sans ce fichier, la synchro est simplement
// indisponible : rien de Firebase n'est initialisé et le cellier reste local.

interface ConfigFirebase {
  apiKey: string;
  projectId: string;
  appId?: string;
  authDomain?: string;
  /** Développement : viser l'émulateur local (`npm run sync:emulators`) plutôt que le vrai projet. */
  emulator?: { host: string; auth: number; firestore: number };
}

export function configFirebase(): ConfigFirebase | null {
  const config = Constants.expoConfig?.extra?.firebase as ConfigFirebase | undefined;
  return config?.apiKey && config?.projectId ? config : null;
}

let services: { auth: firebaseAuth.Auth; db: Firestore } | null = null;

/** Initialise Firebase au premier appel. Lance si la synchro n'est pas configurée. */
export function servicesFirebase() {
  if (services) return services;
  const config = configFirebase();
  if (!config) throw new Error("Family sync is not configured in this build.");
  const { emulator, ...options } = config;

  const dejaInitialise = getApps().length > 0; // rechargement à chaud en développement
  const app = dejaInitialise ? getApps()[0] : initializeApp(options);

  let auth: firebaseAuth.Auth;
  let db: Firestore;
  if (dejaInitialise) {
    auth = firebaseAuth.getAuth(app);
    db = getFirestore(app);
  } else {
    // Sur téléphone, l'identité anonyme doit survivre aux redémarrages : c'est elle
    // qui est membre du foyer. `getReactNativePersistence` n'existe que dans la
    // variante React Native du SDK, d'où l'accès non typé.
    const persistanceRN = (firebaseAuth as any).getReactNativePersistence;
    auth =
      Platform.OS === "web" || !persistanceRN
        ? firebaseAuth.getAuth(app)
        : firebaseAuth.initializeAuth(app, { persistence: persistanceRN(AsyncStorage) });
    // Les enregistrements du cellier ont des champs facultatifs laissés à `undefined`.
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
    if (emulator) {
      firebaseAuth.connectAuthEmulator(auth, `http://${emulator.host}:${emulator.auth}`, {
        disableWarnings: true,
      });
      connectFirestoreEmulator(db, emulator.host, emulator.firestore);
    }
  }
  services = { auth, db };
  return services;
}

/**
 * Identité de cet appareil. Anonyme : pas de compte à créer, c'est le code
 * d'invitation du foyer qui donne accès au cellier partagé.
 */
export async function assurerConnexion(): Promise<string> {
  const { auth } = servicesFirebase();
  await auth.authStateReady(); // laisse le temps de relire l'identité persistée
  if (!auth.currentUser) await firebaseAuth.signInAnonymously(auth);
  return auth.currentUser!.uid;
}

// Vérifie la synchro familiale de bout en bout contre l'émulateur Firebase :
// deux « téléphones » (chacun son store Redux et son identité anonyme) reliés au
// même foyer, plus un intrus pour les règles de sécurité.
//
//   npm run sync:check      (lance l'émulateur, exécute ce script, l'arrête)
//
// Aucun projet Firebase réel n'est touché : le projet « demo-… » n'existe que dans
// l'émulateur. Java 11+ requis.
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously } from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  initializeFirestore,
  setDoc,
  updateDoc,
  type Firestore,
} from "firebase/firestore";
import { combineReducers, legacy_createStore } from "redux";

import { ficheVide } from "../src/Cellier/Models/fiche";
import {
  addBouteille,
  addSouhaits,
  adjustQuantite,
  deleteBouteille,
  drinkBouteille,
  updateBouteille,
  type SaisieBouteille,
} from "../src/Cellier/Reducers/cellierActions";
import cellierReducer, { DEFAULT_CAVE_ID } from "../src/Cellier/Reducers/cellierReducer";
import { creerFoyer, joindreFoyer, normaliserCode, quitterFoyer } from "../src/Cellier/Sync/foyer";
import { demarrerSync, type StoreCellier } from "../src/Cellier/Sync/moteur";
import {
  degustationsSelector,
  ligneSelector,
  lignesCaveSelector,
  souhaitsSelector,
} from "../src/Cellier/Utils/selectors";

const [hoteFirestore, portFirestore] = (process.env.FIRESTORE_EMULATOR_HOST ?? "").split(":");
const hoteAuth = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!hoteFirestore || !hoteAuth) {
  console.error("Émulateur introuvable. Lancer ce script avec : npm run sync:check");
  process.exit(2);
}

let echecs = 0;
const verifier = (condition: boolean, quoi: string) => {
  console.log(`${condition ? "  ok  " : "  FAIL"} ${quoi}`);
  if (!condition) echecs++;
};
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Attend qu'une condition devienne vraie; la synchro est asynchrone par nature.
 *
 * Le délai par défaut est long exprès. Après `enableNetwork`, la connexion du SDK à
 * l'émulateur rend parfois une trame corrompue (« Received message larger than max »),
 * et le SDK attend alors jusqu'à une minute avant de rouvrir son écoute. Tout finit
 * par converger; il faut seulement laisser passer ce délai. Sans incident, les
 * conditions sont vraies en moins d'une seconde.
 */
async function attendre(condition: () => boolean, quoi: string, ms = 90000): Promise<void> {
  const limite = Date.now() + ms;
  while (!condition() && Date.now() < limite) await pause(50);
  verifier(condition(), quoi);
}

async function refuse(operation: () => Promise<unknown>, quoi: string): Promise<void> {
  try {
    await operation();
    verifier(false, `${quoi} (aurait dû être refusé)`);
  } catch (e) {
    verifier((e as any)?.code === "permission-denied", quoi);
  }
}

async function appareil(nom: string) {
  const app = initializeApp({ projectId: "demo-cordial-wine", apiKey: "demo" }, nom);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${hoteAuth}`, { disableWarnings: true });
  const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  connectFirestoreEmulator(db, hoteFirestore, Number(portFirestore));
  const { user } = await signInAnonymously(auth);
  const store = legacy_createStore(combineReducers({ cellier: cellierReducer })) as unknown as StoreCellier;
  return { nom, db, uid: user.uid, store, etat: () => store.getState() };
}

const saisie = (over: Partial<SaisieBouteille> = {}): SaisieBouteille => ({
  caveId: DEFAULT_CAVE_ID,
  millesime: 2022,
  quantite: 2,
  emplacement: "",
  dateAchat: "2026-12-31",
  prixPaye: null,
  boireDe: null,
  boireA: null,
  notes: "",
  ...over,
});
const vin = (codeSaq: string, nom: string) => ficheVide({ codeSaq, nom, couleur: "Rouge", source: "saq" });

/** Ce que l'écran montrerait : de quoi comparer deux téléphones. */
const vue = (a: { etat: () => any }) =>
  JSON.stringify({
    lots: lignesCaveSelector(a.etat())
      .map((l) => [l.id, l.vin.nom, l.millesime, l.quantite, l.emplacement, l.notes])
      .sort(),
    degustations: degustationsSelector(a.etat()).map((d) => [d.id, d.nomVin, d.note]).sort(),
    souhaits: souhaitsSelector(a.etat()).map((s) => s.nom).sort(),
  });

async function main() {
  const alice = await appareil("alice");
  const bob = await appareil("bob");
  const intrus = await appareil("intrus");

  console.log("\n== Foyer et règles de sécurité");
  const code = await creerFoyer(alice.db, alice.uid, "Family Cellar");
  verifier(normaliserCode(code) === code, `code d'invitation bien formé (${code})`);
  verifier(normaliserCode(`${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`) === code, "le code se saisit avec tiret et minuscules");

  const bouteilles = (db: Firestore) => collection(db, "foyers", code, "bouteilles");
  await setDoc(doc(bouteilles(alice.db), "sonde"), { id: "sonde", majLe: 1, supprime: true });
  await refuse(() => getDocs(bouteilles(intrus.db)), "un non-membre ne lit pas les bouteilles");
  await refuse(() => setDoc(doc(bouteilles(intrus.db), "x"), { id: "x", majLe: 1 }), "un non-membre n'écrit pas de bouteille");
  await refuse(() => getDocs(collection(intrus.db, "foyers")), "personne ne peut énumérer les foyers (donc les codes)");
  await refuse(() => updateDoc(doc(intrus.db, "foyers", code), { nom: "Piraté" }), "un non-membre ne modifie pas le foyer");
  await refuse(
    () => updateDoc(doc(intrus.db, "foyers", code), { [`membres.${bob.uid}`]: true }),
    "un non-membre ne peut inscrire que lui-même",
  );
  await refuse(
    () => setDoc(doc(intrus.db, "foyers", "AAAAAAAA"), { nom: "x", membres: { [intrus.uid]: true, [bob.uid]: true } }),
    "on ne crée pas un foyer avec d'autres membres que soi",
  );
  verifier((await joindreFoyer(bob.db, bob.uid, "ZZZZZZZZ")) === false, "un code inconnu ne joint rien");

  console.log("\n== Premier téléphone : son cellier existant monte au serveur");
  alice.store.dispatch(addBouteille({ id: "a1", fiche: vin("290296", "Guigal"), saisie: saisie() }));
  alice.store.dispatch(addBouteille({ id: "a2", fiche: vin("363457", "Perrin"), saisie: saisie({ quantite: 6 }) }));
  let arreterAlice = demarrerSync(alice.db, code, alice.store);
  const surServeur = async (id: string) => (await getDoc(doc(bouteilles(alice.db), id))).data();
  await attendre(() => true, "synchro démarrée");
  await pause(1500);
  verifier((await surServeur("a2"))?.quantite === 6, "les bouteilles d'avant la synchro sont sur le serveur");

  console.log("\n== Deuxième téléphone : rejoint avec le code, les deux celliers fusionnent");
  bob.store.dispatch(addBouteille({ id: "b1", fiche: vin("741108", "Lan"), saisie: saisie({ quantite: 1 }) }));
  verifier(await joindreFoyer(bob.db, bob.uid, code), "rejoint avec le bon code");
  let arreterBob = demarrerSync(bob.db, code, bob.store);
  await attendre(() => lignesCaveSelector(bob.etat()).length === 3, "Bob voit les 2 bouteilles d'Alice et la sienne");
  await attendre(() => lignesCaveSelector(alice.etat()).length === 3, "Alice voit la bouteille de Bob");
  await attendre(() => vue(alice) === vue(bob), "les deux téléphones affichent le même cellier");

  console.log("\n== Usage courant");
  alice.store.dispatch(drinkBouteille({ id: "a2", note: 4, commentaire: "Très bon" }));
  await attendre(
    () => ligneSelector(bob.etat(), "a2")?.quantite === 5 && degustationsSelector(bob.etat()).length === 1,
    "Alice en boit une : Bob voit 5 bouteilles et la dégustation",
  );
  bob.store.dispatch(deleteBouteille({ id: "b1" }));
  await attendre(() => !ligneSelector(alice.etat(), "b1"), "Bob supprime un lot : il disparaît chez Alice");

  console.log("\n== Conflit : la dernière modification gagne, des deux côtés");
  alice.store.dispatch(updateBouteille({ id: "a1", fiche: vin("290296", "Guigal"), saisie: saisie({ emplacement: "Casier A" }) }));
  await pause(20);
  bob.store.dispatch(updateBouteille({ id: "a1", fiche: vin("290296", "Guigal"), saisie: saisie({ emplacement: "Casier B" }) }));
  await attendre(
    () => ligneSelector(alice.etat(), "a1")?.emplacement === "Casier B" && ligneSelector(bob.etat(), "a1")?.emplacement === "Casier B",
    "les deux gardent la modification la plus récente (Casier B)",
  );

  console.log("\n== Hors ligne (le sous-sol)");
  await disableNetwork(bob.db);
  bob.store.dispatch(addBouteille({ id: "b2", fiche: vin("15340673", "Mongrana"), saisie: saisie({ quantite: 3 }) }));
  bob.store.dispatch(adjustQuantite({ id: "a2", delta: -1 })); // modification ancienne…
  await pause(30);
  alice.store.dispatch(updateBouteille({ id: "a2", fiche: vin("363457", "Perrin"), saisie: saisie({ quantite: 12, notes: "Racheté" }) })); // …battue par celle-ci
  await pause(800);
  verifier(!ligneSelector(alice.etat(), "b2"), "tant que Bob est hors ligne, Alice ne voit pas son ajout");
  verifier(lignesCaveSelector(bob.etat()).some((l) => l.id === "b2"), "Bob, lui, voit son ajout tout de suite");
  await enableNetwork(bob.db);
  await attendre(() => ligneSelector(alice.etat(), "b2")?.quantite === 3, "au retour du réseau, l'ajout de Bob arrive chez Alice");
  await attendre(
    () => ligneSelector(bob.etat(), "a2")?.quantite === 12 && ligneSelector(alice.etat(), "a2")?.quantite === 12,
    "la modification hors ligne, plus ancienne, n'écrase pas celle d'Alice",
  );

  console.log("\n== App fermée puis rouverte");
  arreterBob();
  bob.store.dispatch(addSouhaits([{ nom: "Paterna Chianti" }]));
  alice.store.dispatch(adjustQuantite({ id: "a1", delta: 4 }));
  await pause(800);
  verifier(souhaitsSelector(alice.etat()).length === 0, "synchro arrêtée : rien ne part");
  arreterBob = demarrerSync(bob.db, code, bob.store);
  await attendre(() => souhaitsSelector(alice.etat()).length === 1, "à la réouverture, ce qui manquait au serveur est envoyé");
  await attendre(() => ligneSelector(bob.etat(), "a1")?.quantite === 6, "et ce qui a changé entre-temps est reçu");

  console.log("\n== Gros envoi (import d'une liste)");
  alice.store.dispatch(addSouhaits(Array.from({ length: 450 }, (_, i) => ({ nom: `Vin ${String(i).padStart(3, "0")}` }))));
  await attendre(() => souhaitsSelector(bob.etat()).length === 451, "450 souhaits d'un coup arrivent tous chez Bob");
  await attendre(() => vue(alice) === vue(bob), "les deux téléphones affichent toujours le même cellier");

  console.log("\n== Quitter le foyer");
  arreterBob();
  await quitterFoyer(bob.db, bob.uid, code);
  await refuse(() => getDocs(bouteilles(bob.db)), "après son départ, Bob ne lit plus le cellier partagé");
  verifier(lignesCaveSelector(bob.etat()).length === 3, "mais ses bouteilles restent sur son téléphone");
  alice.store.dispatch(adjustQuantite({ id: "a1", delta: 1 }));
  await pause(800);
  verifier((await surServeur("a1"))?.quantite === 7, "Alice continue de synchroniser");

  arreterAlice();
  console.log(echecs ? `\n${echecs} vérification(s) en échec.` : "\nTout est bon.");
  process.exit(echecs ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

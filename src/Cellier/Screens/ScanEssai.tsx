/**
 * BANC D'ESSAI — temporaire.
 *
 * But unique : valider la chaîne de lookup (seed → Open Food Facts → SAQ → web)
 * sur de vraies bouteilles, avant d'investir dans Firebase. Ne dépend donc NI de
 * Firestore NI du foyer, ce qui le rend utilisable dans Expo Go et dans le
 * navigateur.
 *
 * À supprimer quand le vrai ScanScreen de la Task 13 arrive.
 */
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

import { chargerSeed, seedVersion } from "~/Cellier/Data/seed";
import { chargerSeedLocale } from "~/Cellier/Data/seedUpdate";
import { lookupParCup } from "~/Cellier/Lookup/chain";
import { normalizeCup } from "~/Cellier/Models/cup";
import type { FicheVin } from "~/Cellier/Models/types";

type Etat =
  | { phase: "attente" }
  | { phase: "recherche"; cup: string }
  | { phase: "trouve"; cup: string; fiche: FicheVin; ms: number }
  | { phase: "introuvable"; cup: string; ms: number }
  | { phase: "erreur"; cup: string; message: string };

const LIGNES: Array<[string, keyof FicheVin]> = [
  ["Millésime fiche", "millesimeFiche"],
  ["Pays", "pays"],
  ["Région", "region"],
  ["Appellation", "appellation"],
  ["Cépages", "cepages"],
  ["Couleur", "couleur"],
  ["Format", "format"],
  ["Alcool", "alcool"],
  ["Taux de sucre", "tauxSucre"],
  ["Particularité", "particularite"],
  ["Prix", "prix"],
  ["Code SAQ", "codeSaq"],
  ["CUP", "cup"],
];

export default function ScanEssai() {
  const [permission, demanderPermission] = useCameraPermissions();
  const [etat, setEtat] = useState<Etat>({ phase: "attente" });
  const [saisie, setSaisie] = useState("");
  const [version, setVersion] = useState("");
  const dernierCode = useRef("");

  useEffect(() => {
    chargerSeed();
    setVersion(seedVersion());
    // Si une seed plus récente a déjà été téléchargée, elle remplace l'embarquée.
    // (Le téléchargement lui-même, verifierMiseAJourSeed, attend qu'une release existe.)
    chargerSeedLocale().then(() => setVersion(seedVersion()));
  }, []);

  const chercher = async (codeBrut: string) => {
    const cup = normalizeCup(codeBrut);
    if (!cup || etat.phase === "recherche") return;
    dernierCode.current = cup;
    setEtat({ phase: "recherche", cup });
    const depart = Date.now();
    try {
      const fiche = await lookupParCup(cup);
      const ms = Date.now() - depart;
      setEtat(fiche ? { phase: "trouve", cup, fiche, ms } : { phase: "introuvable", cup, ms });
    } catch (e) {
      setEtat({ phase: "erreur", cup, message: String(e) });
    } finally {
      // laisse re-scanner la même bouteille après 3 s
      setTimeout(() => {
        dernierCode.current = "";
      }, 3000);
    }
  };

  const camera = permission?.granted ? (
    <CameraView
      style={styles.camera}
      barcodeScannerSettings={{ barcodeTypes: ["ean13", "upc_a", "ean8"] }}
      onBarcodeScanned={({ data }) => {
        if (normalizeCup(data) !== dernierCode.current) chercher(data);
      }}
    />
  ) : (
    <View style={styles.cameraVide}>
      <Text style={styles.aide}>
        {Platform.OS === "web"
          ? "Caméra indisponible en mode web — utilise la saisie manuelle."
          : "Caméra non autorisée."}
      </Text>
      {Platform.OS !== "web" && (
        <Pressable style={styles.bouton} onPress={demanderPermission}>
          <Text style={styles.boutonTexte}>Autoriser la caméra</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.titre}>Banc d'essai — chaîne de lookup</Text>
      <Text style={styles.sousTitre}>seed {version || "…"} → Open Food Facts → SAQ → web</Text>

      {camera}

      <View style={styles.saisieRangee}>
        <TextInput
          style={styles.champ}
          value={saisie}
          onChangeText={setSaisie}
          placeholder="Code-barres à la main"
          keyboardType="number-pad"
          onSubmitEditing={() => chercher(saisie)}
        />
        <Pressable style={styles.bouton} onPress={() => chercher(saisie)}>
          <Text style={styles.boutonTexte}>Chercher</Text>
        </Pressable>
      </View>

      <Resultat etat={etat} />
    </ScrollView>
  );
}

function Resultat({ etat }: { etat: Etat }) {
  if (etat.phase === "attente") {
    return <Text style={styles.aide}>Scanne une bouteille ou tape un code.</Text>;
  }
  if (etat.phase === "recherche") {
    return (
      <View style={styles.carte}>
        <ActivityIndicator />
        <Text style={styles.aide}>Recherche de {etat.cup}…</Text>
      </View>
    );
  }
  if (etat.phase === "erreur") {
    return (
      <View style={styles.carte}>
        <Text style={styles.echec}>Erreur sur {etat.cup}</Text>
        <Text style={styles.aide}>{etat.message}</Text>
      </View>
    );
  }
  if (etat.phase === "introuvable") {
    return (
      <View style={styles.carte}>
        <Text style={styles.echec}>Introuvable : {etat.cup}</Text>
        <Text style={styles.aide}>Toutes les sources ont échoué ({etat.ms} ms).</Text>
      </View>
    );
  }

  const { fiche, ms } = etat;
  return (
    <View style={styles.carte}>
      <Text style={styles.source}>
        source : {fiche.source} · {ms} ms
      </Text>
      <Text style={styles.nom}>{fiche.nom || "(sans nom)"}</Text>
      {LIGNES.map(([label, cle]) => {
        const valeur = fiche[cle];
        if (valeur === null || valeur === undefined || valeur === "") return null;
        return (
          <View key={label} style={styles.ligne}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.valeur}>{String(valeur)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48 },
  titre: { fontSize: 20, fontWeight: "600", marginBottom: 2 },
  sousTitre: { fontSize: 12, opacity: 0.6, marginBottom: 12 },
  camera: { height: 240, borderRadius: 8, overflow: "hidden", backgroundColor: "#000" },
  cameraVide: {
    height: 120,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ccc",
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  saisieRangee: { flexDirection: "row", gap: 8, marginTop: 12 },
  champ: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bouton: { backgroundColor: "#011327", borderRadius: 6, paddingHorizontal: 14, justifyContent: "center" },
  boutonTexte: { color: "#fff", fontWeight: "600" },
  carte: { marginTop: 16, padding: 12, borderRadius: 8, backgroundColor: "#f3f3f3", gap: 4 },
  source: { fontSize: 11, textTransform: "uppercase", letterSpacing: 1, opacity: 0.6 },
  nom: { fontSize: 17, fontWeight: "600", marginBottom: 6 },
  ligne: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  label: { opacity: 0.6, flexShrink: 0 },
  valeur: { flex: 1, textAlign: "right" },
  echec: { fontSize: 16, fontWeight: "600" },
  aide: { opacity: 0.7, marginTop: 8, textAlign: "center" },
});

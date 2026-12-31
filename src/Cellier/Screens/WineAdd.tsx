import React, { useEffect, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { ActivityIndicator, Button, Divider, Searchbar, Text } from "react-native-paper";
import { useDispatch, useSelector } from "react-redux";

import { theme } from "~/Constants/theme";

import BottleCard from "../Components/BottleCard";
import WineCard from "../Components/WineCard";
import { chargerSeed, seedVersion } from "../Data/seed";
import { chargerSeedLocale } from "../Data/seedUpdate";
import type { LigneCave } from "../Logic/cave";
import { lookupParCup, rechercherParNom } from "../Lookup/chain";
import { normalizeCup } from "../Models/cup";
import { ficheDe, ficheVide } from "../Models/fiche";
import type { FicheVin } from "../Models/types";
import { addSouhaits } from "../Reducers/cellierActions";
import { lignesCaveSelector } from "../Utils/selectors";

type Etat = "idle" | "searching" | "empty";

const estUnCode = (texte: string) => /^\d{8,14}$/.test(texte.replace(/\s/g, ""));

/**
 * Trouver un vin : scan du code-barres, recherche par nom, ou saisie manuelle.
 * `mode: "cellar"` mène au formulaire du lot; `mode: "wish"` ajoute à la liste de souhaits.
 */
const WineAdd = ({ navigation, route }: any) => {
  const { mode = "cellar", search = "", souhaitId } = route.params ?? {};
  const dispatch = useDispatch();
  const isFocused = useIsFocused();
  const lignes = useSelector(lignesCaveSelector);
  const [permission, requestPermission] = useCameraPermissions();
  const [searchQuery, setSearchQuery] = useState<string>(search);
  const [results, setResults] = useState<FicheVin[]>([]);
  const [owned, setOwned] = useState<LigneCave[]>([]);
  const [etat, setEtat] = useState<Etat>("idle");
  const [unknownCode, setUnknownCode] = useState("");
  const busy = useRef(false);
  const lastCode = useRef("");
  const requestNumber = useRef(0);

  useEffect(() => {
    navigation.setOptions({ title: mode === "wish" ? "Add to Wishlist" : "Add Wine" });
  }, [mode]);

  useEffect(() => {
    if (!seedVersion()) chargerSeed();
    // une seed plus récente déjà téléchargée remplace l'embarquée
    chargerSeedLocale();
  }, []);

  const finish = (fiche: FicheVin) => {
    if (mode === "wish") {
      dispatch(addSouhaits([{ nom: fiche.nom, fiche }]));
      navigation.goBack();
    } else {
      navigation.navigate("BottleEdit", { fiche, souhaitId });
    }
  };

  // Recherche par nom, au fil de la frappe.
  useEffect(() => {
    const texte = searchQuery.trim();
    const numero = ++requestNumber.current;
    if (estUnCode(texte)) return;
    setOwned([]);
    setUnknownCode("");
    if (texte.length < 3) {
      setResults([]);
      setEtat("idle");
      return;
    }
    setEtat("searching");
    const timer = setTimeout(async () => {
      const candidats = await rechercherParNom(texte);
      if (numero !== requestNumber.current) return; // une frappe plus récente a pris le relais
      setResults(candidats);
      setEtat(candidats.length ? "idle" : "empty");
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const lookupCode = async (codeBrut: string) => {
    const cup = normalizeCup(codeBrut);
    if (!cup || busy.current) return;
    busy.current = true;
    lastCode.current = cup;
    ++requestNumber.current;
    setResults([]);
    setOwned([]);
    setUnknownCode("");
    try {
      // Déjà au cellier : aucun réseau requis, et on évite un doublon involontaire.
      const lots = lignes.filter((l) => l.vin.cup && normalizeCup(l.vin.cup) === cup);
      if (lots.length && mode === "cellar") {
        setOwned(lots);
        setEtat("idle");
        return;
      }
      setEtat("searching");
      const fiche = await lookupParCup(cup);
      if (fiche) {
        setEtat("idle");
        finish(fiche);
      } else {
        setUnknownCode(cup);
        setEtat("empty");
      }
    } finally {
      busy.current = false;
      // laisse re-scanner la même bouteille après 3 s
      setTimeout(() => {
        lastCode.current = "";
      }, 3000);
    }
  };

  const handleManualPress = () => {
    const texte = searchQuery.trim();
    finish(
      ficheVide({
        nom: estUnCode(texte) ? "" : texte,
        cup: unknownCode || (estUnCode(texte) ? normalizeCup(texte) : null),
      }),
    );
  };

  const camera =
    Platform.OS === "web" ? null : permission?.granted ? (
      // démontée hors focus : pas de scan en arrière-plan pendant qu'on remplit le formulaire
      isFocused && (
        <CameraView
          style={styles.camera}
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "upc_a", "ean8", "upc_e"] }}
          onBarcodeScanned={({ data }) => {
            if (normalizeCup(data) !== lastCode.current) lookupCode(data);
          }}
        />
      )
    ) : (
      <Button icon="barcode-scan" mode="contained" onPress={requestPermission} style={styles.buttonStyle}>
        Scan a Barcode
      </Button>
    );

  const manualDisabled = mode === "wish" && (estUnCode(searchQuery.trim()) || !searchQuery.trim());

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      {camera}
      <Searchbar
        placeholder="Wine name or barcode number"
        onChangeText={setSearchQuery}
        value={searchQuery}
        onSubmitEditing={() => estUnCode(searchQuery.trim()) && lookupCode(searchQuery)}
        theme={{ colors: { elevation: { level3: theme.colors.elevation.level0 } } }}
        style={styles.searchbar}
      />
      {etat === "searching" && <ActivityIndicator style={styles.status} />}
      {etat === "empty" && (
        <Text style={styles.status}>
          {unknownCode
            ? `No wine found for barcode ${unknownCode}. Search by name, or enter it manually.`
            : "No wine found. Check the spelling, or enter it manually."}
        </Text>
      )}
      {owned.length > 0 && (
        <View style={styles.subContainer}>
          <Text style={styles.subtitles} variant="headlineMedium">
            In your cellar
          </Text>
          {owned.map((lot) => (
            <BottleCard
              key={lot.id}
              item={lot}
              onCardPress={() => navigation.navigate("BottleDetails", { bouteilleId: lot.id })}
            />
          ))}
          <Button
            icon="plus"
            mode="outlined"
            onPress={() => finish(ficheDe(owned[0].vin))}
            style={styles.buttonStyle}
          >
            Add Another Vintage or Spot
          </Button>
        </View>
      )}
      {results.map((fiche, index) => (
        <WineCard
          key={`${fiche.codeSaq ?? fiche.cup ?? fiche.nom}-${index}`}
          fiche={fiche}
          onCardPress={() => finish(fiche)}
        />
      ))}
      <Divider style={styles.divider} />
      <Button
        icon="pen"
        mode="outlined"
        onPress={handleManualPress}
        style={styles.buttonStyle}
        disabled={manualDisabled}
      >
        Enter Manually
      </Button>
      <View style={styles.footer} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 5,
  },
  camera: {
    height: 220,
    marginBottom: 5,
    borderRadius: theme.roundness * 3,
    overflow: "hidden",
  },
  searchbar: {
    marginVertical: 5,
  },
  status: {
    margin: 16,
    textAlign: "center",
    color: "grey",
  },
  subContainer: {
    marginVertical: 10,
  },
  subtitles: {
    marginLeft: 5,
  },
  divider: {
    marginTop: 10,
  },
  buttonStyle: {
    margin: 10,
  },
  footer: {
    height: 80,
  },
});

export default WineAdd;

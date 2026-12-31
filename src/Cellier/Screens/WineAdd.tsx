import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { ActivityIndicator, Button, Divider, Portal, Searchbar, Snackbar, Text } from "react-native-paper";
import { useDispatch, useSelector } from "react-redux";

import { theme } from "~/Constants/theme";

import BarcodeScanner from "../Components/BarcodeScanner";
import BottleCard from "../Components/BottleCard";
import { DrinkDialog } from "../Components/DrinkDialog";
import WineCard from "../Components/WineCard";
import { preparerSeed } from "../Data/seedUpdate";
import { sansAccents, type LigneCave } from "../Logic/cave";
import { lookupParCup, rechercherParNom } from "../Lookup/chain";
import { normalizeCup, porteLeCup } from "../Models/cup";
import { ficheDe, ficheVide } from "../Models/fiche";
import type { FicheVin } from "../Models/types";
import { addSouhaits } from "../Reducers/cellierActions";
import { lignesCaveSelector } from "../Utils/selectors";

type Etat = "idle" | "searching" | "empty";
type Mode = "cellar" | "wish" | "drink";

const TITRES: Record<Mode, string> = {
  cellar: "Add Wine",
  wish: "Add to Wishlist",
  drink: "Scan to Drink",
};

const estUnCode = (texte: string) => /^\d{8,14}$/.test(texte.replace(/\s/g, ""));

/**
 * Trouver un vin : scan du code-barres, recherche par nom, ou saisie manuelle.
 * `mode: "cellar"` mène au formulaire du lot; `mode: "wish"` ajoute à la liste de
 * souhaits; `mode: "drink"` retrouve la bouteille qu'on sort du cellier pour la boire.
 */
const WineAdd = ({ navigation, route }: any) => {
  const { search = "", souhaitId } = route.params ?? {};
  const mode: Mode = route.params?.mode ?? "cellar";
  const dispatch = useDispatch();
  const isFocused = useIsFocused();
  const lignes = useSelector(lignesCaveSelector);
  const [searchQuery, setSearchQuery] = useState<string>(search);
  const [results, setResults] = useState<FicheVin[]>([]);
  // le code scanné dont on montre les lots; les lots eux-mêmes sont relus du cellier,
  // pour que la quantité affichée suive ce qu'on vient de boire
  const [ownedCup, setOwnedCup] = useState("");
  const [etat, setEtat] = useState<Etat>("idle");
  const [unknownCode, setUnknownCode] = useState("");
  const [notOwned, setNotOwned] = useState(false);
  const [drinking, setDrinking] = useState<LigneCave | null>(null);
  const [snackbar, setSnackbar] = useState("");
  const busy = useRef(false);
  const lastCode = useRef("");
  const autoDrink = useRef("");
  const requestNumber = useRef(0);

  useEffect(() => {
    navigation.setOptions({ title: TITRES[mode] });
  }, [mode]);

  useEffect(preparerSeed, []);

  const texte = searchQuery.trim();
  const owned = useMemo(() => {
    if (ownedCup) return lignes.filter((l) => porteLeCup(l.vin, ownedCup));
    // Pour boire, la recherche par nom fouille le cellier : une bouteille sans
    // code-barres lisible se retrouve quand même.
    if (mode !== "drink" || texte.length < 2 || estUnCode(texte)) return [];
    const mots = sansAccents(texte).split(/\s+/).filter(Boolean);
    return lignes.filter((l) => {
      const nom = sansAccents(`${l.vin.nom} ${l.millesime ?? ""}`);
      return mots.every((m) => nom.includes(m));
    });
  }, [lignes, ownedCup, mode, texte]);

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
    const numero = ++requestNumber.current;
    if (estUnCode(texte)) return;
    setOwnedCup("");
    setUnknownCode("");
    setNotOwned(false);
    if (mode === "drink" || texte.length < 3) {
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
    setOwnedCup("");
    setUnknownCode("");
    setNotOwned(false);
    try {
      // Déjà au cellier : aucun réseau requis, et on évite un doublon involontaire.
      const lots = lignes.filter((l) => porteLeCup(l.vin, cup));
      if (lots.length && mode !== "wish") {
        setOwnedCup(cup);
        setEtat("idle");
        // Un seul lot : c'est forcément celui qu'on tient dans la main. Proposé une seule
        // fois par code : la bouteille reste devant la caméra, et la relire ne doit ni
        // rouvrir un dialogue qu'on vient de fermer, ni faire boire deux fois.
        if (mode === "drink" && lots.length === 1 && autoDrink.current !== cup) {
          autoDrink.current = cup;
          setDrinking(lots[0]);
        }
        return;
      }
      setEtat("searching");
      const fiche = await lookupParCup(cup);
      if (!fiche) {
        setUnknownCode(cup);
        setEtat("empty");
      } else if (mode === "drink") {
        // pas au cellier : on le dit, et on laisse le choix de l'y ajouter
        setNotOwned(true);
        setResults([fiche]);
        setEtat("idle");
      } else {
        setEtat("idle");
        finish(fiche);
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
    finish(
      ficheVide({
        nom: estUnCode(texte) ? "" : texte,
        cup: unknownCode || (estUnCode(texte) ? normalizeCup(texte) : null),
      }),
    );
  };

  const manualDisabled = mode === "wish" && (estUnCode(texte) || !texte);

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <BarcodeScanner
        // éteinte hors focus : pas de scan en arrière-plan pendant qu'on remplit le formulaire
        active={isFocused && !drinking}
        onScanned={(code) => {
          if (normalizeCup(code) !== lastCode.current) lookupCode(code);
        }}
      />
      <Searchbar
        placeholder={mode === "drink" ? "Barcode number, or a name in your cellar" : "Wine name or barcode number"}
        onChangeText={setSearchQuery}
        value={searchQuery}
        onSubmitEditing={() => estUnCode(texte) && lookupCode(searchQuery)}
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
      {notOwned && (
        <Text style={styles.status}>This bottle is not in your cellar. Tap it to add it.</Text>
      )}
      {mode === "drink" && !ownedCup && texte.length >= 2 && !estUnCode(texte) && owned.length === 0 && (
        <Text style={styles.status}>No bottle in your cellar matches.</Text>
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
              onDrinkPress={() => setDrinking(lot)}
            />
          ))}
          {mode === "cellar" && (
            <Button
              icon="plus"
              mode="outlined"
              onPress={() => finish(ficheDe(owned[0].vin))}
              style={styles.buttonStyle}
            >
              Add Another Vintage or Spot
            </Button>
          )}
        </View>
      )}
      {results.map((fiche, index) => (
        <WineCard
          key={`${fiche.codeSaq ?? fiche.cup ?? fiche.nom}-${index}`}
          fiche={fiche}
          onCardPress={() => finish(fiche)}
        />
      ))}
      {mode !== "drink" && (
        <>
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
        </>
      )}
      <View style={styles.footer} />
      <DrinkDialog
        ligne={drinking}
        hideDialog={() => setDrinking(null)}
        onDrunk={(restantes) =>
          setSnackbar(restantes > 0 ? `Cheers! ${restantes} left in the cellar` : "Cheers! That was the last one")
        }
      />
      <Portal>
        <Snackbar
          visible={!!snackbar}
          onDismiss={() => setSnackbar("")}
          duration={2500}
          elevation={1}
          action={{ label: "OK", onPress: () => setSnackbar("") }}
        >
          {snackbar}
        </Snackbar>
      </Portal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 5,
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

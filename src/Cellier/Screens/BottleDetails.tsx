import React, { useEffect, useState } from "react";
import { Dimensions, Image, ScrollView, StyleSheet, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Button, Chip, Divider, FAB, IconButton, Portal, Snackbar, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";

import { theme } from "~/Constants/theme";

import { DrinkDialog } from "../Components/DrinkDialog";
import TastingCard from "../Components/TastingCard";
import { SITE_BACCHUS } from "../Data/bacchus";
import { seedAvis } from "../Data/seed";
import { preparerSeed } from "../Data/seedUpdate";
import { fenetreSuggeree, libelleAvis } from "../Logic/avis";
import { statutApogee } from "../Logic/cave";
import { zoneDuLot } from "../Logic/plan";
import { adjustQuantite, deleteDegustation } from "../Reducers/cellierActions";
import { LIBELLE_APOGEE, formatPrix, libelleCouleur, nomAvecMillesime, origine } from "../Utils/labels";
import {
  degustationsDeBouteilleSelector,
  ligneSelector,
  type EtatAvecCellier,
} from "../Utils/selectors";

const Row = ({ label, value }: { label: string; value: string | number | null | undefined }) =>
  value === null || value === undefined || value === "" ? null : (
    <View style={styles.line}>
      <Text variant="bodyLarge" style={styles.label}>
        {label}
      </Text>
      <Text variant="bodyLarge" style={styles.value}>
        {value}
      </Text>
    </View>
  );

const BottleDetails = ({ navigation, route }: any) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { bouteilleId } = route.params;
  const ligne = useSelector((state: EtatAvecCellier) => ligneSelector(state, bouteilleId));
  const degustations = useSelector((state: EtatAvecCellier) =>
    degustationsDeBouteilleSelector(state, bouteilleId),
  );
  const [isDrinkVisible, setDrinkVisible] = useState(false);
  const [snackbar, setSnackbar] = useState("");
  // la seed porte les avis des Fidèles de Bacchus; chargée avant le premier rendu utile
  useState(() => preparerSeed());

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <IconButton
          icon="pen"
          size={24}
          onPress={() => navigation.navigate("BottleEdit", { bouteilleId })}
          style={styles.headerButton}
          iconColor={theme.colors.tertiary}
          accessibilityLabel="Edit bottle"
        />
      ),
    });
  }, [bouteilleId]);

  // le lot vient d'être supprimé : l'écran est en train de se fermer
  if (!ligne) return null;

  const { vin } = ligne;
  const avis = seedAvis(vin.codeSaq);
  const fenetreBacchus = fenetreSuggeree(avis, ligne.millesime);
  const apogee = statutApogee(ligne, new Date().getFullYear());
  const zone = zoneDuLot(ligne);

  const handleSearchPress = async () => {
    const url = vin.codeSaq
      ? `https://www.saq.com/fr/${vin.codeSaq}`
      : `https://www.google.com/search?q=${encodeURIComponent(`${vin.nom} wine`)}`;
    await WebBrowser.openBrowserAsync(url);
  };

  const handleAddOne = () => {
    dispatch(adjustQuantite({ id: ligne.id, delta: 1 }));
    setSnackbar(`Added one — ${ligne.quantite + 1} in the cellar`);
  };

  return (
    <View style={styles.container}>
      <ScrollView>
        {vin.photoUrl && <Image style={styles.image} source={{ uri: vin.photoUrl }} />}
        <View style={styles.titleContainer}>
          <Text variant="headlineLarge" numberOfLines={5} style={styles.title}>
            {nomAvecMillesime(vin.nom, ligne.millesime)}
          </Text>
          <IconButton icon="open-in-new" onPress={handleSearchPress} />
        </View>
        <View style={styles.tagsContainer}>
          {!!vin.couleur && (
            <Chip compact={true} mode="outlined" style={styles.tag}>
              {libelleCouleur(vin.couleur)}
            </Chip>
          )}
          {apogee && (
            <Chip compact={true} mode="outlined" style={styles.tag}>
              {LIBELLE_APOGEE[apogee]}
            </Chip>
          )}
          {!!vin.particularite && (
            <Chip compact={true} mode="outlined" style={styles.tag}>
              {vin.particularite}
            </Chip>
          )}
        </View>
        <View style={styles.subContainerDescription}>
          <Row label="Origin" value={origine(vin)} />
          <Row label="Appellation" value={vin.appellation} />
          <Row label="Grapes" value={vin.cepages} />
          <Row label="Alcohol" value={vin.alcool} />
          <Row label="Sugar" value={vin.tauxSucre} />
          <Row label="Format" value={vin.format} />
          <Row label="SAQ price" value={vin.prix != null ? formatPrix(vin.prix) : null} />
          <Row label="SAQ code" value={vin.codeSaq} />
          <Row label="Fidèles de Bacchus" value={libelleAvis(avis)} />
          <Row
            label="Their window"
            value={fenetreBacchus ? `${fenetreBacchus.boireDe} – ${fenetreBacchus.boireA}` : null}
          />
          <Row label="SAQ keeping" value={vin.garde} />
        </View>
        {avis && (
          <Button
            icon="open-in-new"
            mode="text"
            onPress={() => WebBrowser.openBrowserAsync(SITE_BACCHUS + avis.page)}
            style={styles.reviewButton}
          >
            Read the Review
          </Button>
        )}
        <Divider />
        <View style={styles.subContainer}>
          <Text style={styles.subtitles} variant="headlineMedium">
            My Bottles
          </Text>
          <View style={styles.subContainerDescription}>
            <Row label="Quantity" value={ligne.quantite} />
            <Row label="Cellar" value={ligne.cave?.nom} />
            <Row label="Zone" value={zone?.nom} />
            <Row label="Shelf" value={zone ? ligne.tablette : null} />
            <Row label="Spot" value={ligne.emplacement} />
            <Row label="Price paid" value={ligne.prixPaye != null ? formatPrix(ligne.prixPaye) : null} />
            <Row label="Purchased" value={ligne.dateAchat} />
            <Row
              label="Drink"
              value={ligne.boireDe != null && ligne.boireA != null ? `${ligne.boireDe} – ${ligne.boireA}` : null}
            />
            <Row label="Notes" value={ligne.notes} />
          </View>
        </View>
        <Divider />
        <View style={styles.subContainer}>
          <Text style={styles.subtitles} variant="headlineMedium">
            Tastings
          </Text>
          {degustations.length === 0 && (
            <Text style={styles.empty}>Nothing yet. Tap the glass when you open one.</Text>
          )}
          {degustations.map((d) => (
            <TastingCard
              key={d.id}
              item={d}
              showWine={false}
              onDelete={() => dispatch(deleteDegustation({ id: d.id }))}
            />
          ))}
        </View>
        <View style={styles.footer} />
      </ScrollView>
      <View style={[styles.fabRow, { bottom: insets.bottom }]}>
        <FAB icon="plus" onPress={handleAddOne} variant="surface" accessibilityLabel="Add one bottle" />
        <FAB
          icon="glass-wine"
          onPress={() => setDrinkVisible(true)}
          disabled={ligne.quantite < 1}
          accessibilityLabel="Drink one"
          theme={{
            colors: {
              primaryContainer: theme.colors.primary,
              onPrimaryContainer: theme.colors.onPrimary,
            },
          }}
        />
      </View>
      <DrinkDialog
        ligne={isDrinkVisible ? ligne : null}
        hideDialog={() => setDrinkVisible(false)}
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
          style={styles.snackbar}
          action={{ label: "OK", onPress: () => setSnackbar("") }}
        >
          {snackbar}
        </Snackbar>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  image: {
    width: Dimensions.get("window").width,
    height: 260,
    resizeMode: "contain",
    backgroundColor: "white",
  },
  // Pas de `flex: 1` sur les blocs, contrairement aux écrans de détail de Cordial :
  // dans un ScrollView ils s'écrasent et se chevauchent dès qu'ils ont plusieurs lignes.
  titleContainer: {
    marginHorizontal: 5,
    marginVertical: 5,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  title: {
    width: Dimensions.get("window").width * 0.8,
    marginTop: 10,
    marginLeft: 5,
  },
  tagsContainer: {
    marginHorizontal: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-start",
  },
  tag: {
    marginHorizontal: 2,
    marginVertical: 2,
  },
  subContainer: {
    marginHorizontal: 5,
    marginVertical: 10,
  },
  subContainerDescription: {
    marginHorizontal: 15,
    marginVertical: 10,
  },
  subtitles: {
    marginLeft: 5,
  },
  reviewButton: {
    alignSelf: "flex-end",
    marginRight: 8,
    marginTop: -8,
    marginBottom: 4,
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginVertical: 2,
  },
  label: {
    color: "grey",
  },
  value: {
    flex: 1,
    textAlign: "right",
  },
  empty: {
    marginHorizontal: 15,
    marginVertical: 10,
    color: "grey",
  },
  footer: {
    height: 150,
  },
  fabRow: {
    position: "absolute",
    margin: 16,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    gap: 10,
  },
  headerButton: {
    marginHorizontal: 0,
  },
  snackbar: {
    bottom: 80,
  },
});

export default BottleDetails;

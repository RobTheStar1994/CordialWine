import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import {
  Button,
  Dialog,
  FAB,
  IconButton,
  Portal,
  Searchbar,
  SegmentedButtons,
  Snackbar,
  Text,
  TextInput,
} from "react-native-paper";
import { useDispatch, useSelector } from "react-redux";

import { theme } from "~/Constants/theme";
import { useModalToggler } from "../Utils/useModalToggler";

import BottleCard from "../Components/BottleCard";
import CellarPlan from "../Components/CellarPlan";
import { CellarSelectorModal } from "../Components/CellarSelectorModal";
import { DrinkDialog } from "../Components/DrinkDialog";
import TastingCard from "../Components/TastingCard";
import WineCard from "../Components/WineCard";
import {
  filtrerLignes,
  parseListeSouhaits,
  resumeCave,
  type CategorieCouleur,
  type LigneCave,
} from "../Logic/cave";
import { planDeCave } from "../Logic/plan";
import type { Souhait } from "../Models/types";
import { addSouhaits, deleteDegustation, deleteSouhait } from "../Reducers/cellierActions";
import { useStatutSync, useSyncFamiliale } from "../Sync/useSync";
import { formatPrix } from "../Utils/labels";
import {
  cavesSelector,
  degustationsSelector,
  foyerIdSelector,
  lignesCaveSelector,
  selectedCaveIdSelector,
  souhaitsSelector,
} from "../Utils/selectors";

type Vue = "cellar" | "layout" | "wishlist" | "history";

const SYNC_ICON = {
  inactif: "cloud-off-outline",
  connexion: "cloud-sync-outline",
  actif: "cloud-check-outline",
  erreur: "cloud-alert",
};

const sansAccents = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const ListFooter = () => <View style={styles.listFooter} />;

const CellarScreen = ({ navigation }: any) => {
  const dispatch = useDispatch();
  const [vue, setVue] = useState<Vue>("cellar");
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<string[]>(["rouge", "blanc", "autre"]);
  const lignes = useSelector(lignesCaveSelector);
  const souhaits = useSelector(souhaitsSelector);
  const degustations = useSelector(degustationsSelector);
  const caves = useSelector(cavesSelector);
  const selectedCaveId = useSelector(selectedCaveIdSelector);
  const selectedCave = caves.find((c) => c.id === selectedCaveId);
  const foyerId = useSelector(foyerIdSelector);
  const statutSync = useStatutSync();
  useSyncFamiliale();

  const [isFiltersVisible, hideFilters, showFilters] = useModalToggler();
  const [isCellarsVisible, hideCellars, showCellars] = useModalToggler();
  const [isPasteVisible, hidePaste, showPaste] = useModalToggler();
  const [pastedList, setPastedList] = useState("");
  const [drinking, setDrinking] = useState<LigneCave | null>(null);
  // la tablette dont on consulte le contenu, dans la vue Layout
  const [shelf, setShelf] = useState<{ caveId: string; zoneId: string; numero: number } | null>(null);
  const [snackbar, setSnackbar] = useState("");

  const bottles = useMemo(
    () =>
      filtrerLignes(
        lignes,
        {
          recherche: searchQuery,
          caveId: selectedCave ? selectedCave.id : null,
          couleurs: filters.filter((f) => f !== "ready") as CategorieCouleur[],
          aBoireSeulement: filters.includes("ready"),
        },
        new Date().getFullYear(),
      ),
    [lignes, searchQuery, selectedCave, filters],
  );
  const resume = resumeCave(bottles);

  const plans = useMemo(
    () => (selectedCave ? [selectedCave] : caves).map((cave) => planDeCave(cave, lignes)),
    [selectedCave, caves, lignes],
  );
  const shelfZone = plans
    .find((plan) => plan.cave.id === shelf?.caveId)
    ?.zones.find((z) => z.zone.id === shelf?.zoneId);
  const shelfLots = shelfZone?.tablettes.find((t) => t.numero === shelf?.numero)?.lots ?? [];

  const query = sansAccents(searchQuery.trim());
  const wishes = souhaits.filter((s) => sansAccents(s.nom).includes(query));
  const tastings = degustations.filter((d) =>
    sansAccents(`${d.nomVin} ${d.millesime ?? ""} ${d.commentaire}`).includes(query),
  );

  const handleFabPress = () => {
    navigation.navigate("WineAdd", { mode: vue === "wishlist" ? "wish" : "cellar" });
  };

  // Un souhait exaucé : on passe par le formulaire d'ajout, qui le retirera de la liste.
  const handleWishBought = (souhait: Souhait) => {
    if (souhait.fiche) {
      navigation.navigate("BottleEdit", { fiche: souhait.fiche, souhaitId: souhait.id });
    } else {
      navigation.navigate("WineAdd", { mode: "cellar", search: souhait.nom, souhaitId: souhait.id });
    }
  };

  const handlePasteOk = () => {
    const noms = parseListeSouhaits(pastedList);
    dispatch(addSouhaits(noms.map((nom) => ({ nom }))));
    setPastedList("");
    hidePaste();
    if (noms.length) setSnackbar(`Added ${noms.length} wine${noms.length > 1 ? "s" : ""} to the wishlist`);
  };

  const searchBarButtons = () => (
    <View style={styles.row}>
      {vue === "cellar" && (
        <>
          <IconButton
            style={styles.searchBarButton}
            icon="home-variant"
            onPress={showCellars}
            accessibilityLabel="Choose cellar"
          />
          <IconButton
            style={styles.searchBarButton}
            icon="filter"
            onPress={isFiltersVisible ? hideFilters : showFilters}
            accessibilityLabel="Filters"
          />
        </>
      )}
      {vue === "wishlist" && (
        <IconButton
          style={styles.searchBarButton}
          icon="clipboard-text"
          onPress={showPaste}
          accessibilityLabel="Paste a list"
        />
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchbarContainer}>
        <SegmentedButtons
          value={vue}
          onValueChange={(v) => setVue(v as Vue)}
          style={styles.group}
          buttons={[
            { style: styles.button, value: "cellar", label: "Cellar" },
            { style: styles.button, value: "layout", label: "Layout" },
            { style: styles.button, value: "wishlist", label: "Wishlist" },
            { style: styles.button, value: "history", label: "History" },
          ]}
        />
        {vue !== "layout" && (
          <Searchbar
            placeholder="Search"
            onChangeText={setSearchQuery}
            value={searchQuery}
            theme={{ colors: { elevation: { level3: theme.colors.elevation.level0 } } }}
            right={searchBarButtons}
          />
        )}
        {vue === "cellar" && isFiltersVisible && (
          <SegmentedButtons
            multiSelect
            onValueChange={setFilters}
            value={filters}
            style={styles.group}
            density="regular"
            buttons={[
              { style: styles.button, value: "rouge", label: "Red" },
              { style: styles.button, value: "blanc", label: "White" },
              { style: styles.button, value: "autre", label: "Other" },
              { style: styles.button, value: "ready", label: "Ready Only" },
            ]}
          />
        )}
        {vue === "cellar" && (
          <View style={styles.summaryRow}>
            <Text variant="labelLarge" style={styles.summary}>
              {selectedCave ? selectedCave.nom : "All cellars"} · {resume.bouteilles} bottle
              {resume.bouteilles === 1 ? "" : "s"}
              {resume.valeur > 0 ? ` · ${formatPrix(Math.round(resume.valeur))}` : ""}
            </Text>
            <IconButton
              icon={foyerId ? SYNC_ICON[statutSync.etat] : "cloud-off-outline"}
              size={20}
              style={styles.syncButton}
              iconColor={
                foyerId && statutSync.etat === "erreur" ? theme.colors.error : theme.colors.secondary
              }
              onPress={() => navigation.navigate("FamilySync")}
              accessibilityLabel="Family sync"
            />
          </View>
        )}
      </View>
      <View style={styles.list}>
        {vue === "layout" && (
          <ScrollView>
            {plans.map((plan) => {
              const nonPlacees = plan.nonPlaces.reduce((somme, l) => somme + l.quantite, 0);
              return (
                <View key={plan.cave.id} style={styles.plan}>
                  <View style={styles.planHeader}>
                    <Text variant="headlineSmall" style={styles.planTitle}>
                      {plan.cave.nom}
                    </Text>
                    {plan.zones.length > 0 && (
                      <IconButton
                        icon="pen"
                        onPress={() => navigation.navigate("CellarLayoutEdit", { caveId: plan.cave.id })}
                        accessibilityLabel={`Edit ${plan.cave.nom} layout`}
                      />
                    )}
                  </View>
                  {plan.zones.length === 0 ? (
                    <>
                      <Text style={styles.empty}>
                        No layout yet. Describe the zones and shelves of this cellar to see where every
                        bottle is.
                      </Text>
                      <Button
                        icon="view-grid-plus"
                        mode="contained"
                        onPress={() => navigation.navigate("CellarLayoutEdit", { caveId: plan.cave.id })}
                        style={styles.planButton}
                      >
                        Set Up Layout
                      </Button>
                    </>
                  ) : (
                    <>
                      <CellarPlan
                        plan={plan}
                        onShelfPress={(zone, tablette) =>
                          setShelf({ caveId: plan.cave.id, zoneId: zone.zone.id, numero: tablette.numero })
                        }
                      />
                      {nonPlacees > 0 && (
                        <Text style={styles.unplaced}>
                          {nonPlacees} bottle{nonPlacees === 1 ? " is" : "s are"} not on a shelf yet. Open a
                          bottle and edit it to choose its zone and shelf.
                        </Text>
                      )}
                    </>
                  )}
                </View>
              );
            })}
            <ListFooter />
          </ScrollView>
        )}
        {vue === "cellar" && (
          <FlashList
            data={bottles}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <BottleCard
                item={item}
                onCardPress={() => navigation.navigate("BottleDetails", { bouteilleId: item.id })}
                onDrinkPress={() => setDrinking(item)}
              />
            )}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {lignes.length
                  ? "No bottle matches."
                  : "Your cellar is empty. Tap + to scan a bottle or search the SAQ."}
              </Text>
            }
            ListFooterComponent={ListFooter}
          />
        )}
        {vue === "wishlist" && (
          <FlashList
            data={wishes}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <WineCard
                fiche={item.fiche}
                title={item.nom}
                onCardPress={() => handleWishBought(item)}
                right={() => (
                  <View style={styles.row}>
                    <IconButton
                      icon="cart-check"
                      mode="contained"
                      onPress={() => handleWishBought(item)}
                      accessibilityLabel="Bought, add to cellar"
                    />
                    <IconButton
                      icon="close-circle-outline"
                      iconColor={theme.colors.error}
                      onPress={() => dispatch(deleteSouhait({ id: item.id }))}
                      accessibilityLabel="Remove from wishlist"
                    />
                  </View>
                )}
              />
            )}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {souhaits.length
                  ? "No wine matches."
                  : "Nothing on the wishlist. Tap + to look up a wine, or paste a list with the clipboard button."}
              </Text>
            }
            ListFooterComponent={ListFooter}
          />
        )}
        {vue === "history" && (
          <FlashList
            data={tastings}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TastingCard item={item} onDelete={() => dispatch(deleteDegustation({ id: item.id }))} />
            )}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {degustations.length ? "No tasting matches." : "Bottles you drink will show up here."}
              </Text>
            }
            ListFooterComponent={ListFooter}
          />
        )}
      </View>
      {(vue === "cellar" || vue === "wishlist") && (
        <FAB
          icon="plus"
          style={styles.fab}
          onPress={handleFabPress}
          theme={{
            colors: {
              primaryContainer: theme.colors.primary,
              onPrimaryContainer: theme.colors.onPrimary,
            },
          }}
        />
      )}
      <CellarSelectorModal isVisible={isCellarsVisible} hideModal={hideCellars} />
      <DrinkDialog
        ligne={drinking}
        hideDialog={() => setDrinking(null)}
        onDrunk={(restantes) =>
          setSnackbar(restantes > 0 ? `Cheers! ${restantes} left in the cellar` : "Cheers! That was the last one")
        }
      />
      <Portal>
        <Dialog visible={!!shelf} onDismiss={() => setShelf(null)} style={styles.shelfDialog}>
          <Dialog.Title>
            {shelfZone?.zone.nom} · Shelf {shelf?.numero}
          </Dialog.Title>
          <Dialog.ScrollArea style={styles.shelfArea}>
            <ScrollView>
              {shelfLots.length === 0 && <Text style={styles.empty}>This shelf is empty.</Text>}
              {shelfLots.map((lot) => (
                <BottleCard
                  key={lot.id}
                  item={lot}
                  onCardPress={() => {
                    setShelf(null);
                    navigation.navigate("BottleDetails", { bouteilleId: lot.id });
                  }}
                />
              ))}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button mode="contained" onPress={() => setShelf(null)} style={styles.dialogButton}>
              Ok
            </Button>
          </Dialog.Actions>
        </Dialog>
        <Dialog visible={isPasteVisible} onDismiss={hidePaste}>
          <Dialog.Title>Paste a list</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="One wine per line"
              value={pastedList}
              onChangeText={setPastedList}
              mode="outlined"
              multiline={true}
              numberOfLines={6}
              style={styles.pasteInput}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button mode="contained" onPress={handlePasteOk} style={styles.dialogButton}>
              Ok
            </Button>
            <Button mode="contained" onPress={hidePaste} style={styles.dialogButton}>
              Cancel
            </Button>
          </Dialog.Actions>
        </Dialog>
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
  searchbarContainer: {
    margin: 5,
  },
  group: {
    justifyContent: "center",
    marginVertical: 5,
  },
  button: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  searchBarButton: {
    marginHorizontal: 0,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  summary: {
    flex: 1,
    marginHorizontal: 8,
    color: theme.colors.secondary,
  },
  syncButton: {
    margin: 0,
  },
  list: {
    marginHorizontal: 3,
    flex: 1,
  },
  plan: {
    marginBottom: 10,
  },
  planHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
  },
  planTitle: {
    marginLeft: 8,
  },
  planButton: {
    marginHorizontal: 16,
  },
  unplaced: {
    marginHorizontal: 10,
    marginTop: 4,
    color: "grey",
  },
  shelfDialog: {
    maxHeight: "80%",
  },
  shelfArea: {
    paddingHorizontal: 0,
  },
  listFooter: {
    height: 150,
  },
  empty: {
    margin: 24,
    textAlign: "center",
    color: "grey",
  },
  fab: {
    position: "absolute",
    margin: 16,
    right: 0,
    bottom: 0,
  },
  pasteInput: {
    minHeight: 140,
  },
  dialogButton: {
    marginVertical: 10,
    width: "30%",
  },
  snackbar: {
    bottom: 80,
  },
});

export default CellarScreen;

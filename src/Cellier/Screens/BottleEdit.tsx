import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import DropDownPicker from "react-native-dropdown-picker";
import {
  Button,
  Chip,
  Divider,
  FAB,
  HelperText,
  SegmentedButtons,
  Text,
  TextInput,
} from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";

import { ConfirmationDialog } from "~/Components/ConfirmationDialog";
import { theme } from "~/Constants/theme";
import { useModalToggler } from "../Utils/useModalToggler";

import { seedAvis } from "../Data/seed";
import { preparerSeed } from "../Data/seedUpdate";
import { NOM_SOURCE, suggestionFenetre } from "../Logic/avis";
import { ficheDe, ficheVide } from "../Models/fiche";
import type { FicheVin } from "../Models/types";
import {
  addBouteille,
  aujourdhui,
  deleteBouteille,
  updateBouteille,
  type SaisieBouteille,
} from "../Reducers/cellierActions";
import { DEFAULT_CAVE_ID } from "../Reducers/cellierReducer";
import { COULEURS } from "../Utils/labels";
import {
  cavesSelector,
  ligneSelector,
  selectedCaveIdSelector,
  type EtatAvecCellier,
} from "../Utils/selectors";

const texte = (valeur: string | number | null | undefined) => (valeur == null ? "" : String(valeur));
const ouNull = (valeur: string) => valeur.trim() || null;

/** "" -> null; sinon l'année, ou NaN si ce n'en est pas une. */
const annee = (valeur: string) => {
  const v = valeur.trim();
  if (!v) return null;
  return /^(19|20)\d{2}$/.test(v) ? Number(v) : NaN;
};

/** Accepte la virgule décimale. "" -> null; NaN si illisible. */
const montant = (valeur: string) => {
  const v = valeur.trim().replace("$", "").replace(",", ".");
  if (!v) return null;
  return /^\d+(\.\d{1,2})?$/.test(v) ? Number(v) : NaN;
};

/**
 * Formulaire d'un lot. Sans `bouteilleId` : création à partir de `fiche` (scan,
 * recherche ou fiche vierge). Avec : modification d'un lot existant.
 */
const BottleEdit = ({ navigation, route }: any) => {
  const { bouteilleId, fiche: ficheRecue, souhaitId } = route.params ?? {};
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const ligne = useSelector((state: EtatAvecCellier) => ligneSelector(state, bouteilleId));
  const caves = useSelector(cavesSelector);
  const selectedCaveId = useSelector(selectedCaveIdSelector);
  const create = !bouteilleId;
  const [base] = useState<FicheVin>(() =>
    ligne ? ficheDe(ligne.vin) : (ficheRecue ?? ficheVide()),
  );

  const [name, setName] = useState(base.nom);
  const [couleur, setCouleur] = useState(texte(base.couleur));
  const [pays, setPays] = useState(texte(base.pays));
  const [region, setRegion] = useState(texte(base.region));
  const [appellation, setAppellation] = useState(texte(base.appellation));
  const [cepages, setCepages] = useState(texte(base.cepages));

  const [millesime, setMillesime] = useState(texte(ligne ? ligne.millesime : base.millesimeFiche));
  const [quantite, setQuantite] = useState(texte(ligne?.quantite ?? 1));
  const [caveId, setCaveId] = useState<string>(
    ligne?.caveId ?? selectedCaveId ?? caves[0]?.id ?? DEFAULT_CAVE_ID,
  );
  const [zoneId, setZoneId] = useState<string | null>(ligne?.zoneId ?? null);
  const [tablette, setTablette] = useState<number | null>(ligne?.tablette ?? null);
  const [emplacement, setEmplacement] = useState(ligne?.emplacement ?? "");
  const [prixPaye, setPrixPaye] = useState(texte(ligne ? ligne.prixPaye : base.prix));
  const [dateAchat, setDateAchat] = useState(ligne ? texte(ligne.dateAchat) : aujourdhui());
  const [boireDe, setBoireDe] = useState(texte(ligne?.boireDe));
  const [boireA, setBoireA] = useState(texte(ligne?.boireA));
  const [notes, setNotes] = useState(ligne?.notes ?? "");

  // La fenêtre à proposer pour ce millésime : celle des Fidèles de Bacchus s'ils ont
  // recommandé le vin, sinon le potentiel de garde de la SAQ quand elle en donne un.
  // Un millésime en cours de frappe ne propose rien.
  const [avis] = useState(() => {
    preparerSeed();
    return seedAvis(base.codeSaq);
  });
  const anneeLot = annee(millesime);
  const suggestion = Number.isNaN(anneeLot) ? null : suggestionFenetre(avis, base.garde, anneeLot);
  const suggestionDe = texte(suggestion?.boireDe);
  const suggestionA = texte(suggestion?.boireA);
  const suggestionAppliquee = !!suggestion && boireDe === suggestionDe && boireA === suggestionA;
  // À la création, la proposition remplit les champs tant qu'on n'y a pas touché :
  // changer le millésime la fait suivre, une saisie à la main la fige.
  const [rempliAuto, setRempliAuto] = useState<string | null>(null);
  useEffect(() => {
    if (!create || !suggestion) return;
    const intact = (!boireDe && !boireA) || `${boireDe}-${boireA}` === rempliAuto;
    if (!intact) return;
    setBoireDe(suggestionDe);
    setBoireA(suggestionA);
    setRempliAuto(`${suggestionDe}-${suggestionA}`);
  }, [suggestionDe, suggestionA]);
  const applySuggestion = () => {
    setBoireDe(suggestionDe);
    setBoireA(suggestionA);
  };

  const [showDropDown, setShowDropDown] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isDeleteVisible, hideDeleteModal, showDeleteModal] = useModalToggler();

  useEffect(() => {
    navigation.setOptions({ title: create ? "Add Bottle" : "Edit Bottle" });
  }, [create]);

  // Le plan du cellier choisi, s'il en a un. Une zone ou une tablette mémorisée qui
  // n'existe pas dans ce cellier (on vient d'en changer, ou le plan a été refait) est ignorée.
  const zones = caves.find((c) => c.id === caveId)?.zones ?? [];
  const zone = zones.find((z) => z.id === zoneId) ?? null;
  const shelf = zone && tablette && tablette <= zone.tablettes ? tablette : null;

  const nbQuantite = /^\d+$/.test(quantite.trim()) ? Number(quantite) : NaN;
  const de = annee(boireDe);
  const a = annee(boireA);
  const errors = {
    name: !name.trim() && "A name is required.",
    millesime: Number.isNaN(annee(millesime)) && "Enter a four-digit year, or leave empty.",
    quantite:
      (Number.isNaN(nbQuantite) || (create && nbQuantite < 1)) && "Enter a whole number of bottles.",
    place: !!zone && !shelf && "Choose the shelf, or unselect the zone.",
    prixPaye: Number.isNaN(montant(prixPaye)) && "Enter an amount such as 24.85.",
    dateAchat:
      !!dateAchat.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(dateAchat.trim()) && "Use the format YYYY-MM-DD.",
    fenetre:
      ((Number.isNaN(de) || Number.isNaN(a)) && "Enter four-digit years, or leave empty.") ||
      ((de === null) !== (a === null) && "Fill in both years, or neither.") ||
      (de !== null && a !== null && de > a && "The first year must come before the second."),
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const shown = (message: string | false) => (submitted && message ? message : "");

  const adjustQuantity = (delta: number) => {
    const actuelle = Number.isNaN(nbQuantite) ? 0 : nbQuantite;
    setQuantite(String(Math.max(create ? 1 : 0, actuelle + delta)));
  };

  const handleSave = () => {
    setSubmitted(true);
    if (hasErrors) return;
    const fiche: FicheVin = {
      ...base,
      nom: name.trim(),
      couleur: ouNull(couleur),
      pays: ouNull(pays),
      region: ouNull(region),
      appellation: ouNull(appellation),
      cepages: ouNull(cepages),
    };
    const saisie: SaisieBouteille = {
      caveId,
      zoneId: zone && shelf ? zone.id : null,
      tablette: zone && shelf ? shelf : null,
      millesime: annee(millesime),
      quantite: nbQuantite,
      emplacement: emplacement.trim(),
      dateAchat: ouNull(dateAchat),
      prixPaye: montant(prixPaye),
      boireDe: de,
      boireA: a,
      notes: notes.trim(),
    };
    if (create) {
      dispatch(addBouteille({ fiche, saisie, souhaitId }));
      navigation.popToTop();
    } else {
      dispatch(updateBouteille({ id: bouteilleId, fiche, saisie }));
      navigation.goBack();
    }
  };

  const handleDelete = () => {
    navigation.pop(2);
    dispatch(deleteBouteille({ id: bouteilleId }));
  };

  return (
    <View style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <Text variant="headlineMedium">Wine</Text>
        <TextInput
          label="Name"
          value={name}
          onChangeText={setName}
          mode="outlined"
          error={!!shown(errors.name)}
          style={styles.textInput}
        />
        {!!shown(errors.name) && <HelperText type="error">{shown(errors.name)}</HelperText>}
        <SegmentedButtons
          value={couleur}
          onValueChange={(v) => setCouleur(v === couleur ? "" : v)}
          style={styles.group}
          buttons={COULEURS.map((c) => ({ ...c, style: styles.button }))}
        />
        <View style={styles.row}>
          <TextInput
            label="Country"
            value={pays}
            onChangeText={setPays}
            mode="outlined"
            style={styles.half}
          />
          <TextInput
            label="Region"
            value={region}
            onChangeText={setRegion}
            mode="outlined"
            style={styles.half}
          />
        </View>
        <TextInput
          label="Appellation"
          value={appellation}
          onChangeText={setAppellation}
          mode="outlined"
          style={styles.textInput}
        />
        <TextInput
          label="Grapes"
          value={cepages}
          onChangeText={setCepages}
          mode="outlined"
          style={styles.textInput}
        />
        <Divider />
        <Text variant="headlineMedium">Bottles</Text>
        <View style={styles.row}>
          <TextInput
            label="Vintage"
            value={millesime}
            onChangeText={setMillesime}
            mode="outlined"
            keyboardType="number-pad"
            maxLength={4}
            error={!!shown(errors.millesime)}
            style={styles.half}
          />
          <TextInput
            label="Quantity"
            value={quantite}
            onChangeText={setQuantite}
            mode="outlined"
            keyboardType="number-pad"
            error={!!shown(errors.quantite)}
            left={<TextInput.Icon icon="minus" onPress={() => adjustQuantity(-1)} />}
            right={<TextInput.Icon icon="plus" onPress={() => adjustQuantity(1)} />}
            style={styles.half}
          />
        </View>
        {!!shown(errors.millesime) && <HelperText type="error">{shown(errors.millesime)}</HelperText>}
        {!!shown(errors.quantite) && <HelperText type="error">{shown(errors.quantite)}</HelperText>}
        <View style={styles.dropdown}>
          <DropDownPicker
            open={showDropDown}
            value={caveId}
            items={caves.map((c) => ({ label: c.nom, value: c.id }))}
            setOpen={setShowDropDown}
            setValue={setCaveId}
            placeholder="Cellar"
            listMode="MODAL"
          />
        </View>
        {zones.length > 0 && (
          <>
            <SegmentedButtons
              value={zone?.id ?? ""}
              onValueChange={(id) => {
                setZoneId(id === zone?.id ? null : id);
                setTablette(null);
              }}
              style={styles.group}
              buttons={zones.map((z) => ({ value: z.id, label: z.nom, style: styles.button }))}
            />
            {zone && (
              <View style={styles.shelves}>
                <Text variant="labelLarge" style={styles.shelvesLabel}>
                  Shelf
                </Text>
                {Array.from({ length: zone.tablettes }, (_, i) => i + 1).map((numero) => (
                  <Chip
                    key={numero}
                    compact={true}
                    mode={shelf === numero ? "flat" : "outlined"}
                    selected={shelf === numero}
                    showSelectedCheck={false}
                    onPress={() => setTablette(shelf === numero ? null : numero)}
                    accessibilityLabel={`Shelf ${numero}`}
                  >
                    {numero}
                  </Chip>
                ))}
              </View>
            )}
            {!!shown(errors.place) && <HelperText type="error">{shown(errors.place)}</HelperText>}
          </>
        )}
        <TextInput
          label={zones.length > 0 ? "Spot note (optional)" : "Spot (shelf, rack, bin)"}
          value={emplacement}
          onChangeText={setEmplacement}
          mode="outlined"
          style={styles.textInput}
        />
        <View style={styles.row}>
          <TextInput
            label="Price paid"
            value={prixPaye}
            onChangeText={setPrixPaye}
            mode="outlined"
            keyboardType="decimal-pad"
            error={!!shown(errors.prixPaye)}
            left={<TextInput.Affix text="$" />}
            style={styles.half}
          />
          <TextInput
            label="Purchase date"
            value={dateAchat}
            onChangeText={setDateAchat}
            mode="outlined"
            placeholder="YYYY-MM-DD"
            error={!!shown(errors.dateAchat)}
            style={styles.half}
          />
        </View>
        {!!shown(errors.prixPaye) && <HelperText type="error">{shown(errors.prixPaye)}</HelperText>}
        {!!shown(errors.dateAchat) && <HelperText type="error">{shown(errors.dateAchat)}</HelperText>}
        <View style={styles.row}>
          <TextInput
            label="Drink from"
            value={boireDe}
            onChangeText={setBoireDe}
            mode="outlined"
            keyboardType="number-pad"
            maxLength={4}
            placeholder="Year"
            error={!!shown(errors.fenetre)}
            style={styles.half}
          />
          <TextInput
            label="Drink until"
            value={boireA}
            onChangeText={setBoireA}
            mode="outlined"
            keyboardType="number-pad"
            maxLength={4}
            placeholder="Year"
            error={!!shown(errors.fenetre)}
            style={styles.half}
          />
        </View>
        {!!shown(errors.fenetre) && <HelperText type="error">{shown(errors.fenetre)}</HelperText>}
        {!!suggestion && suggestionAppliquee && (
          <HelperText type="info" style={styles.suggestion}>
            Window suggested by {NOM_SOURCE[suggestion.source]}.
          </HelperText>
        )}
        {!!suggestion && !suggestionAppliquee && (
          <Button icon="lightbulb-outline" mode="text" onPress={applySuggestion} style={styles.suggestion}>
            Use {suggestion.source === "bacchus" ? "Fidèles de Bacchus" : "SAQ"}: {suggestionDe} – {suggestionA}
          </Button>
        )}
        <TextInput
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          mode="outlined"
          multiline={true}
          style={styles.textInput}
        />
        {!create && (
          <Button
            icon="delete"
            mode="outlined"
            onPress={showDeleteModal}
            style={styles.buttonStyle}
            textColor={theme.colors.onError}
            buttonColor={theme.colors.error}
          >
            Delete Bottle
          </Button>
        )}
        <View style={styles.footer} />
      </ScrollView>
      <FAB
        icon="check"
        label={create ? "Add to Cellar" : "Save"}
        style={[styles.fab, { bottom: insets.bottom }]}
        onPress={handleSave}
        theme={{
          colors: {
            primaryContainer: theme.colors.primary,
            onPrimaryContainer: theme.colors.onPrimary,
          },
        }}
      />
      <ConfirmationDialog
        isVisible={isDeleteVisible}
        onOkPress={handleDelete}
        hideDialog={hideDeleteModal}
        text="Are you sure you want to delete this bottle permanently? To record that you drank it, use Drink One instead."
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 10,
  },
  textInput: {
    marginBottom: 10,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  half: {
    flex: 1,
  },
  group: {
    marginBottom: 10,
  },
  button: {
    flex: 1,
  },
  dropdown: {
    marginBottom: 10,
  },
  shelves: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  shelvesLabel: {
    marginRight: 4,
    color: "grey",
  },
  buttonStyle: {
    margin: 10,
  },
  suggestion: {
    alignSelf: "flex-start",
    marginTop: -6,
    marginBottom: 6,
  },
  footer: {
    height: 150,
  },
  fab: {
    position: "absolute",
    margin: 16,
    right: 0,
    bottom: 0,
  },
});

export default BottleEdit;

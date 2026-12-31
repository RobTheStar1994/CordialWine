import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Card, FAB, HelperText, IconButton, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";

import { theme } from "~/Constants/theme";

import { nomDeZoneSuggere } from "../Logic/plan";
import type { Zone } from "../Models/types";
import { nouvelId, setZonesCave } from "../Reducers/cellierActions";
import { cavesSelector } from "../Utils/selectors";

/** Une zone en cours de saisie : les nombres restent du texte tant qu'on tape. */
interface ZoneSaisie {
  id: string;
  nom: string;
  tablettes: string;
  capacite: string;
}

const entier = (texte: string) => (/^\d+$/.test(texte.trim()) ? Number(texte) : NaN);

/**
 * Décrire un cellier : ses zones, et pour chacune le nombre de tablettes. C'est tout
 * ce qu'il faut pour le dessiner et pour proposer une place à chaque bouteille.
 */
const CellarLayoutEdit = ({ navigation, route }: any) => {
  const { caveId } = route.params;
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const cave = useSelector(cavesSelector).find((c) => c.id === caveId);
  const [zones, setZones] = useState<ZoneSaisie[]>(() =>
    (cave?.zones ?? []).map((z) => ({
      id: z.id,
      nom: z.nom,
      tablettes: String(z.tablettes),
      capacite: z.capacite ? String(z.capacite) : "",
    })),
  );
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: cave ? `${cave.nom} Layout` : "Cellar Layout" });
  }, [cave?.nom]);

  const modifier = (id: string, champ: Partial<ZoneSaisie>) =>
    setZones((actuelles) => actuelles.map((z) => (z.id === id ? { ...z, ...champ } : z)));

  const addZone = () =>
    setZones((actuelles) => [
      ...actuelles,
      { id: nouvelId(), nom: nomDeZoneSuggere(actuelles.length), tablettes: "6", capacite: "" },
    ]);

  const erreur = (z: ZoneSaisie) => {
    if (!z.nom.trim()) return "Give the zone a name.";
    const tablettes = entier(z.tablettes);
    if (!(tablettes >= 1 && tablettes <= 40)) return "Enter a number of shelves between 1 and 40.";
    if (z.capacite.trim() && !(entier(z.capacite) >= 1)) return "Bottles per shelf must be a whole number, or empty.";
    return "";
  };

  const handleSave = () => {
    setSubmitted(true);
    if (zones.some(erreur)) return;
    const propres: Zone[] = zones.map((z) => ({
      id: z.id,
      nom: z.nom.trim(),
      tablettes: entier(z.tablettes),
      capacite: z.capacite.trim() ? entier(z.capacite) : null,
    }));
    dispatch(setZonesCave({ id: caveId, zones: propres }));
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <Text variant="bodyLarge" style={styles.intro}>
          Describe the cellar as it is: one zone per compartment, with its number of shelves. Shelf 1 is
          the top one.
        </Text>
        {zones.map((z) => (
          <Card key={z.id} style={styles.card}>
            <Card.Content>
              <View style={styles.row}>
                <TextInput
                  label="Zone name"
                  value={z.nom}
                  onChangeText={(nom) => modifier(z.id, { nom })}
                  mode="outlined"
                  style={styles.name}
                />
                <IconButton
                  icon="close-circle-outline"
                  iconColor={theme.colors.error}
                  onPress={() => setZones((actuelles) => actuelles.filter((autre) => autre.id !== z.id))}
                  accessibilityLabel={`Remove ${z.nom}`}
                />
              </View>
              <View style={styles.row}>
                <TextInput
                  label="Shelves"
                  value={z.tablettes}
                  onChangeText={(tablettes) => modifier(z.id, { tablettes })}
                  mode="outlined"
                  keyboardType="number-pad"
                  style={styles.half}
                />
                <TextInput
                  label="Bottles per shelf"
                  value={z.capacite}
                  onChangeText={(capacite) => modifier(z.id, { capacite })}
                  mode="outlined"
                  keyboardType="number-pad"
                  placeholder="Optional"
                  style={styles.half}
                />
              </View>
              {submitted && !!erreur(z) && <HelperText type="error">{erreur(z)}</HelperText>}
            </Card.Content>
          </Card>
        ))}
        <Button icon="plus" mode="outlined" onPress={addZone} style={styles.buttonStyle}>
          Add Zone
        </Button>
        {zones.length === 0 && !!cave?.zones?.length && (
          <HelperText type="info">
            Saving with no zone removes the layout. Bottles keep their cellar and spot note.
          </HelperText>
        )}
        <View style={styles.footer} />
      </ScrollView>
      <FAB
        icon="check"
        label="Save"
        style={[styles.fab, { bottom: insets.bottom }]}
        onPress={handleSave}
        theme={{
          colors: {
            primaryContainer: theme.colors.primary,
            onPrimaryContainer: theme.colors.onPrimary,
          },
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 10,
  },
  intro: {
    marginBottom: 10,
  },
  card: {
    marginVertical: 5,
    backgroundColor: theme.colors.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  name: {
    flex: 1,
  },
  half: {
    flex: 1,
  },
  buttonStyle: {
    margin: 10,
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

export default CellarLayoutEdit;

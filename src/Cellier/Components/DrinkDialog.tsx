import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Dialog, IconButton, Portal, Text, TextInput } from "react-native-paper";
import { useDispatch } from "react-redux";

import { NOOP } from "~/Constants/constants";
import { theme } from "~/Constants/theme";

import type { LigneCave } from "../Logic/cave";
import { drinkBouteille } from "../Reducers/cellierActions";
import { nomAvecMillesime } from "../Utils/labels";

interface Props {
  /** Le lot dont on boit une bouteille; null = dialogue fermé. */
  ligne: LigneCave | null | undefined;
  hideDialog?: () => void;
  onDrunk?: (restantes: number) => void;
}

/** « Drink one » : retire une bouteille du lot, avec une note sur 5 et un mot, tous deux facultatifs. */
export const DrinkDialog = ({ ligne, hideDialog = NOOP, onDrunk = NOOP }: Props) => {
  const dispatch = useDispatch();
  const [note, setNote] = useState<number | null>(null);
  const [commentaire, setCommentaire] = useState("");

  useEffect(() => {
    setNote(null);
    setCommentaire("");
  }, [ligne?.id]);

  const handleOk = () => {
    if (!ligne) return;
    dispatch(drinkBouteille({ id: ligne.id, note, commentaire: commentaire.trim() }));
    hideDialog();
    onDrunk(ligne.quantite - 1);
  };

  return (
    <Portal>
      <Dialog visible={!!ligne} onDismiss={hideDialog}>
        <Dialog.Title>Drink one</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyLarge">{ligne ? nomAvecMillesime(ligne.vin.nom, ligne.millesime) : ""}</Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <IconButton
                key={n}
                icon={note !== null && n <= note ? "star" : "star-outline"}
                iconColor={theme.colors.tertiary}
                style={styles.star}
                // retoucher la note courante l'efface
                onPress={() => setNote(note === n ? null : n)}
                accessibilityLabel={`${n} out of 5`}
              />
            ))}
          </View>
          <TextInput
            label="Tasting note"
            value={commentaire}
            onChangeText={setCommentaire}
            mode="outlined"
            multiline={true}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button mode="contained" onPress={handleOk} style={styles.button}>
            Ok
          </Button>
          <Button mode="contained" onPress={hideDialog} style={styles.button}>
            Cancel
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
};

const styles = StyleSheet.create({
  stars: {
    flexDirection: "row",
    justifyContent: "center",
    marginVertical: 5,
  },
  star: {
    marginHorizontal: 0,
  },
  button: {
    marginVertical: 10,
    width: "30%",
  },
});

import React from "react";
import { StyleSheet } from "react-native";
import { Card, IconButton } from "react-native-paper";

import { theme } from "~/Constants/theme";

import type { Degustation } from "../Models/types";
import { nomAvecMillesime } from "../Utils/labels";

interface Props {
  item: Degustation;
  /** Sur la fiche d'un lot, le nom du vin est déjà à l'écran. */
  showWine?: boolean;
  onDelete?: () => void;
}

export const etoiles = (note: number | null) =>
  note ? "★".repeat(note) + "☆".repeat(5 - note) : "";

const TastingCard = ({ item, showWine = true, onDelete }: Props) => {
  const entete = [item.date, etoiles(item.note)].filter(Boolean).join("  ");
  return (
    <Card style={styles.card}>
      <Card.Title
        title={showWine ? nomAvecMillesime(item.nomVin, item.millesime) : entete}
        subtitle={showWine ? [entete, item.commentaire].filter(Boolean).join("\n") : item.commentaire}
        subtitleNumberOfLines={3}
        subtitleStyle={styles.subtitle}
        right={
          onDelete
            ? () => (
                <IconButton
                  icon="close-circle-outline"
                  onPress={onDelete}
                  iconColor={theme.colors.error}
                  accessibilityLabel="Delete tasting"
                />
              )
            : undefined
        }
      />
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    minHeight: 80,
    marginHorizontal: 6,
    marginVertical: 3,
    backgroundColor: theme.colors.surface,
  },
  subtitle: {
    color: "grey",
  },
});

export default TastingCard;

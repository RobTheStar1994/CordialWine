import React from "react";
import { StyleSheet } from "react-native";
import { Card } from "react-native-paper";

import { NOOP } from "~/Constants/constants";
import { theme } from "~/Constants/theme";

import type { FicheVin } from "../Models/types";
import { formatPrix, origine } from "../Utils/labels";
import WineAvatar from "./WineAvatar";

interface Props {
  /** null : un souhait pas encore associé à un produit — seul `title` s'affiche. */
  fiche: FicheVin | null;
  title?: string;
  onCardPress?: () => void;
  right?: () => React.ReactNode;
}

/** Un vin hors cellier : résultat de recherche ou souhait. */
const WineCard = ({ fiche, title, onCardPress = NOOP, right }: Props) => {
  // Le prix et le format d'abord : ce sont eux qui distinguent deux résultats du même nom
  // (demi-bouteille, magnum), et la fin de ligne est tronquée sur un petit écran.
  const details = fiche
    ? [
        fiche.prix != null ? formatPrix(fiche.prix) : "",
        fiche.format && !/^750\s*ml$/i.test(fiche.format) ? fiche.format : "",
        origine(fiche),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <Card onPress={onCardPress} style={styles.card}>
      <Card.Title
        title={title ?? fiche?.nom ?? ""}
        titleNumberOfLines={2}
        subtitle={details}
        subtitleStyle={styles.subtitle}
        leftStyle={styles.imageStyle}
        left={() => (
          <WineAvatar couleur={fiche?.couleur ?? null} millesime={fiche?.millesimeFiche ?? null} />
        )}
        right={right}
      />
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    height: 80,
    marginHorizontal: 6,
    marginVertical: 3,
    backgroundColor: theme.colors.surface,
  },
  imageStyle: {
    left: -10,
    top: 3,
    marginRight: 20,
  },
  subtitle: {
    color: "grey",
  },
});

export default WineCard;

import React from "react";
import { StyleSheet } from "react-native";
import { Card } from "react-native-paper";

import { NOOP } from "~/Constants/constants";
import { theme } from "~/Constants/theme";

import { seedAvis } from "../Data/seed";
import type { FicheVin } from "../Models/types";
import { formatPrix, origine } from "../Utils/labels";
import WineAvatar from "./WineAvatar";

interface Props {
  /** null : un souhait pas encore associé à un produit — seul `title` s'affiche. */
  fiche: FicheVin | null;
  title?: string;
  /** Le mot laissé avec un souhait (prix visé, garde…) : affiché avant les détails de la fiche. */
  note?: string;
  onCardPress?: () => void;
  right?: () => React.ReactNode;
}

/** Un vin hors cellier : résultat de recherche ou souhait. */
const WineCard = ({ fiche, title, note, onCardPress = NOOP, right }: Props) => {
  const cote = seedAvis(fiche?.codeSaq)?.note;
  // Le prix et le format d'abord : ce sont eux qui distinguent deux résultats du même nom
  // (demi-bouteille, magnum), et la fin de ligne est tronquée sur un petit écran.
  const details = [
    fiche?.prix != null ? formatPrix(fiche.prix) : "",
    fiche?.format && !/^750\s*ml$/i.test(fiche.format) ? fiche.format : "",
    cote ? `${cote} pts` : "",
    fiche ? origine(fiche) : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card onPress={onCardPress} style={styles.card}>
      <Card.Title
        title={title ?? fiche?.nom ?? ""}
        // la carte a une hauteur fixe : trois lignes en tout, réparties selon ce qu'il y a à dire
        titleNumberOfLines={note ? 1 : 2}
        subtitle={[note, details].filter(Boolean).join("\n")}
        subtitleNumberOfLines={note ? 2 : 1}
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

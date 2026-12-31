import React from "react";
import { StyleSheet, View } from "react-native";
import { Card, IconButton, Text } from "react-native-paper";

import { NOOP } from "~/Constants/constants";
import { theme } from "~/Constants/theme";

import { estABoire, type LigneCave } from "../Logic/cave";
import { lieu, origine } from "../Utils/labels";
import WineAvatar from "./WineAvatar";

interface Props {
  item: LigneCave;
  /** Remplace l'origine sous l'emplacement : la valeur sur laquelle la liste est triée. */
  detail?: string;
  onCardPress?: () => void;
  onDrinkPress?: () => void;
}

/** Un lot du cellier. Fond accentué quand il est dans sa fenêtre de consommation. */
const BottleCard = ({ item, detail, onCardPress = NOOP, onDrinkPress }: Props) => {
  const aBoire = estABoire(item, new Date().getFullYear());
  // l'emplacement d'abord : une longue origine ne doit pas le pousser hors de la carte
  const subtitle = [lieu(item), detail ?? origine(item.vin)].filter(Boolean).join("\n");

  return (
    <Card onPress={onCardPress} style={aBoire ? styles.cardAvailable : styles.card}>
      <Card.Title
        title={item.vin.nom}
        subtitle={subtitle}
        subtitleNumberOfLines={2}
        subtitleStyle={styles.subtitle}
        leftStyle={styles.imageStyle}
        left={() => <WineAvatar couleur={item.vin.couleur} millesime={item.millesime} />}
        right={() => (
          <View style={styles.row}>
            <Text variant="titleMedium">×{item.quantite}</Text>
            {onDrinkPress && (
              <IconButton
                icon="glass-wine"
                mode="contained"
                onPress={onDrinkPress}
                accessibilityLabel="Drink one"
              />
            )}
          </View>
        )}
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
  cardAvailable: {
    height: 80,
    marginHorizontal: 6,
    marginVertical: 3,
    backgroundColor: theme.colors.primaryContainer,
  },
  imageStyle: {
    left: -10,
    top: 3,
    marginRight: 20,
  },
  subtitle: {
    color: "grey",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 4,
  },
});

export default BottleCard;

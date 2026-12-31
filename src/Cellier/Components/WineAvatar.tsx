import React from "react";
import { StyleSheet } from "react-native";
import { Avatar } from "react-native-paper";

import { theme } from "~/Constants/theme";

import { teinteVin } from "../Utils/labels";

interface Props {
  couleur: string | null;
  millesime: number | null;
}

/**
 * La pastille des cartes : sa teinte dit la couleur du vin, son contenu le millésime.
 * Les noms de vins sont longs et se font tronquer — le millésime, lui, reste lisible ici.
 */
const WineAvatar = ({ couleur, millesime }: Props) => {
  const style = { backgroundColor: teinteVin(couleur) };
  return millesime ? (
    <Avatar.Text
      size={60}
      label={String(millesime)}
      color={theme.colors.onPrimary}
      labelStyle={styles.label}
      style={style}
    />
  ) : (
    <Avatar.Icon size={60} icon="bottle-wine" color={theme.colors.onPrimary} style={style} />
  );
};

const styles = StyleSheet.create({
  label: {
    fontSize: 18,
    fontWeight: "bold",
  },
});

export default WineAvatar;

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";

import { NOOP } from "~/Constants/constants";
import { theme } from "~/Constants/theme";

import type { PlanCave, TablettePlan, ZonePlan } from "../Logic/plan";
import { teinteVin } from "../Utils/labels";

interface Props {
  plan: PlanCave;
  onShelfPress?: (zone: ZonePlan, tablette: TablettePlan) => void;
}

// Au-delà, les pastilles déborderaient de la ligne : le reste est résumé par « +n ».
const MAX_PASTILLES = 14;

/** Une pastille par bouteille, de la couleur du vin; les places libres en contour. */
const Shelf = ({ tablette, capacite }: { tablette: TablettePlan; capacite: number | null }) => {
  const teintes = tablette.lots.flatMap((l) => Array(l.quantite).fill(teinteVin(l.vin.couleur)));
  const visibles = teintes.slice(0, MAX_PASTILLES);
  const libres = capacite ? Math.max(0, Math.min(capacite, MAX_PASTILLES) - visibles.length) : 0;
  const enTrop = capacite !== null && tablette.bouteilles > capacite;
  return (
    <>
      <Text variant="labelLarge" style={styles.shelfNumber}>
        {tablette.numero}
      </Text>
      <View style={styles.dots}>
        {visibles.map((teinte, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: teinte }]} />
        ))}
        {Array.from({ length: libres }, (_, i) => (
          <View key={`libre-${i}`} style={styles.emptyDot} />
        ))}
        {teintes.length > MAX_PASTILLES && (
          <Text variant="labelMedium" style={styles.more}>
            +{teintes.length - MAX_PASTILLES}
          </Text>
        )}
      </View>
      <Text variant="labelLarge" style={enTrop ? styles.countOver : styles.count}>
        {capacite ? `${tablette.bouteilles}/${capacite}` : tablette.bouteilles || ""}
      </Text>
    </>
  );
};

/** Le plan d'un cellier : un rectangle par zone, une ligne par tablette. */
const CellarPlan = ({ plan, onShelfPress = NOOP }: Props) => (
  <View>
    {plan.zones.map((zonePlan) => (
      <View key={zonePlan.zone.id} style={styles.zone}>
        <View style={styles.zoneHeader}>
          <Text variant="titleMedium" style={styles.zoneTitle}>
            {zonePlan.zone.nom}
          </Text>
          <Text variant="labelLarge" style={styles.zoneTitle}>
            {zonePlan.bouteilles} bottle{zonePlan.bouteilles === 1 ? "" : "s"}
          </Text>
        </View>
        {zonePlan.tablettes.map((tablette, i) => (
          <Pressable
            key={tablette.numero}
            onPress={() => onShelfPress(zonePlan, tablette)}
            style={i === zonePlan.tablettes.length - 1 ? styles.lastShelf : styles.shelf}
            accessibilityRole="button"
            accessibilityLabel={`${zonePlan.zone.nom}, shelf ${tablette.numero}, ${tablette.bouteilles} bottles`}
          >
            <Shelf tablette={tablette} capacite={zonePlan.zone.capacite} />
          </Pressable>
        ))}
      </View>
    ))}
  </View>
);

const shelf = {
  flexDirection: "row",
  alignItems: "center",
  minHeight: 34,
  paddingHorizontal: 8,
} as const;

const styles = StyleSheet.create({
  zone: {
    marginHorizontal: 6,
    marginVertical: 6,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    borderRadius: theme.roundness * 2,
    backgroundColor: theme.colors.surface,
    overflow: "hidden",
  },
  zoneHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: theme.colors.primary,
  },
  zoneTitle: {
    color: theme.colors.onPrimary,
  },
  // le trait sous chaque ligne figure la tablette
  shelf: {
    ...shelf,
    borderBottomWidth: 2,
    borderBottomColor: theme.colors.outlineVariant,
  },
  lastShelf: shelf,
  shelfNumber: {
    width: 22,
    color: "grey",
  },
  dots: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "nowrap",
    overflow: "hidden",
    gap: 4,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  emptyDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.outlineVariant,
  },
  more: {
    color: "grey",
  },
  count: {
    minWidth: 40,
    textAlign: "right",
    color: theme.colors.secondary,
  },
  countOver: {
    minWidth: 40,
    textAlign: "right",
    color: theme.colors.error,
  },
});

export default CellarPlan;

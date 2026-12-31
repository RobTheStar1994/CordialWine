import { createSelector } from "@reduxjs/toolkit";

import type { LigneCave } from "../Logic/cave";
import type { EtatCellier } from "../Reducers/cellierReducer";

export interface EtatAvecCellier {
  cellier: EtatCellier;
}

const toutesLesCaves = (state: EtatAvecCellier) => state.cellier.caves;
const tousLesVins = (state: EtatAvecCellier) => state.cellier.vins;
const toutesLesBouteilles = (state: EtatAvecCellier) => state.cellier.bouteilles;
const toutesLesDegustations = (state: EtatAvecCellier) => state.cellier.degustations;
const tousLesSouhaits = (state: EtatAvecCellier) => state.cellier.souhaits;

const etatCellier = (state: EtatAvecCellier) => state.cellier;

/** Le cellier tel qu'il part dans une sauvegarde : sans le code du foyer, qui est un secret. */
export const cellierSelector = createSelector([etatCellier], (cellier) => ({
  ...cellier,
  foyerId: null,
}));

export const foyerIdSelector = (state: EtatAvecCellier) => state.cellier.foyerId;
export const selectedCaveIdSelector = (state: EtatAvecCellier) => state.cellier.selectedCaveId;

export const cavesSelector = createSelector([toutesLesCaves], (caves) =>
  caves.filter((c) => !c.supprime),
);

/** Tous les lots non supprimés, bus compris, joints à leur vin et à leur cellier. */
const lignesSelector = createSelector(
  [toutesLesBouteilles, tousLesVins, toutesLesCaves],
  (bouteilles, vins, caves): LigneCave[] => {
    const vinParId = new Map(vins.map((v) => [v.id, v]));
    const caveParId = new Map(caves.map((c) => [c.id, c]));
    const lignes: LigneCave[] = [];
    for (const b of bouteilles) {
      const vin = vinParId.get(b.vinId);
      if (b.supprime || !vin) continue;
      lignes.push({ ...b, vin, cave: caveParId.get(b.caveId) });
    }
    return lignes;
  },
);

/** Ce qui est physiquement au cellier. */
export const lignesCaveSelector = createSelector([lignesSelector], (lignes) =>
  lignes.filter((l) => l.statut === "enCave"),
);

export const ligneSelector = createSelector(
  [lignesSelector, (_state: EtatAvecCellier, bouteilleId: string | undefined) => bouteilleId],
  (lignes, bouteilleId) => lignes.find((l) => l.id === bouteilleId),
);

/** Du plus récent au plus ancien. */
export const degustationsSelector = createSelector([toutesLesDegustations], (degustations) =>
  degustations
    .filter((d) => !d.supprime)
    .sort((a, b) => b.date.localeCompare(a.date) || b.majLe - a.majLe),
);

export const degustationsDeBouteilleSelector = createSelector(
  [degustationsSelector, (_state: EtatAvecCellier, bouteilleId: string | undefined) => bouteilleId],
  (degustations, bouteilleId) => degustations.filter((d) => d.bouteilleId === bouteilleId),
);

export const souhaitsSelector = createSelector([tousLesSouhaits], (souhaits) =>
  souhaits
    .filter((s) => !s.supprime)
    .sort((a, b) => a.nom.localeCompare(b.nom)),
);

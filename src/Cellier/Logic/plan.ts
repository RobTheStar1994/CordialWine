import type { Cave, Zone } from "../Models/types";
import type { LigneCave } from "./cave";

// Le plan d'un cellier : ses zones (des rectangles) et, dans chacune, ses tablettes
// avec les lots qui s'y trouvent. Calculé à partir des lots; rien n'est stocké en double.

export interface TablettePlan {
  numero: number; // 1 = en haut
  lots: LigneCave[];
  bouteilles: number;
}

export interface ZonePlan {
  zone: Zone;
  tablettes: TablettePlan[];
  bouteilles: number;
}

export interface PlanCave {
  cave: Cave;
  zones: ZonePlan[];
  /**
   * Lots du cellier sans place sur le plan : jamais placés, ou placés sur une zone ou
   * une tablette qui a été retirée depuis.
   */
  nonPlaces: LigneCave[];
}

const total = (lots: LigneCave[]) => lots.reduce((somme, l) => somme + l.quantite, 0);

/** `lignes` : les lots au cellier (tous celliers confondus, ils sont filtrés ici). */
export function planDeCave(cave: Cave, lignes: LigneCave[]): PlanCave {
  const lots = lignes.filter((l) => l.caveId === cave.id);
  const places = new Set<string>();
  const zones = (cave.zones ?? []).map((zone): ZonePlan => {
    const tablettes = Array.from({ length: Math.max(0, zone.tablettes) }, (_, i): TablettePlan => {
      const surTablette = lots.filter((l) => l.zoneId === zone.id && l.tablette === i + 1);
      surTablette.forEach((l) => places.add(l.id));
      return { numero: i + 1, lots: surTablette, bouteilles: total(surTablette) };
    });
    return { zone, tablettes, bouteilles: tablettes.reduce((somme, t) => somme + t.bouteilles, 0) };
  });
  return { cave, zones, nonPlaces: lots.filter((l) => !places.has(l.id)) };
}

/** La zone d'un lot, si elle existe toujours et que sa tablette aussi. */
export function zoneDuLot(ligne: LigneCave): Zone | null {
  const zone = ligne.cave?.zones?.find((z) => z.id === ligne.zoneId);
  if (!zone || !ligne.tablette || ligne.tablette > zone.tablettes) return null;
  return zone;
}

/** Noms proposés pour une nouvelle zone : les celliers à deux zones sont les plus courants. */
export function nomDeZoneSuggere(existantes: number): string {
  return ["Upper Zone", "Lower Zone"][existantes] ?? `Zone ${existantes + 1}`;
}

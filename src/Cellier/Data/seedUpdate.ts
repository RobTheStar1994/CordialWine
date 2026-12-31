import { File, Paths } from "expo-file-system";

import { fetchTexte } from "../Lookup/http";
import { chargerSeed, seedVersion, type SeedJson } from "./seed";

// La seed mensuelle est publiée en release de ce dépôt par
// .github/workflows/seed-update.yml (récolte : scripts/harvest_seed.ts).
const RELEASES = "https://api.github.com/repos/RobTheStar1994/CordialWine/releases/latest";

const fichierSeed = () => new File(Paths.document, "seed_vins.json");

/** Dates ISO : l'ordre lexicographique est l'ordre chronologique. */
export function versionPlusRecente(candidate: string, actuelle: string): boolean {
  return !!candidate && candidate > actuelle;
}

/** À appeler au démarrage : charge la seed téléchargée si elle est plus récente. */
export async function chargerSeedLocale(): Promise<void> {
  try {
    const f = fichierSeed();
    if (!f.exists) return;
    const json: SeedJson = JSON.parse(await f.text());
    if (versionPlusRecente(json.version, seedVersion())) chargerSeed(json);
  } catch {
    /* seed embarquée conservée */
  }
}

/** Vérifie la release GitHub et télécharge une seed plus récente. Jamais bloquant. */
export async function verifierMiseAJourSeed(urlReleases = RELEASES): Promise<boolean> {
  const texte = await fetchTexte(urlReleases, 5000);
  if (!texte) return false;
  try {
    const release = JSON.parse(texte);
    const asset = (release.assets ?? []).find((a: any) => a.name === "vins.json");
    if (!asset) return false;
    const contenu = await fetchTexte(asset.browser_download_url, 30000);
    if (!contenu) return false;
    const json: SeedJson = JSON.parse(contenu);
    if (!versionPlusRecente(json.version, seedVersion())) return false;
    fichierSeed().write(contenu);
    chargerSeed(json);
    return true;
  } catch {
    return false;
  }
}

let preparee = false;

/**
 * À appeler avant la première recherche : seed embarquée, puis celle déjà
 * téléchargée si elle est plus récente, puis — une fois par session, en
 * arrière-plan — vérification d'une nouvelle release. Rien ici ne bloque ni n'échoue.
 */
export function preparerSeed(): void {
  if (!seedVersion()) chargerSeed();
  if (preparee) return;
  preparee = true;
  chargerSeedLocale().then(() => verifierMiseAJourSeed());
}

import { statutApogee, parseListeSouhaits } from "../cave";

test("statutApogee", () => {
  const b = (
    boireDe: number | null,
    boireA: number | null,
    statut: "enCave" | "bue" = "enCave",
  ) => ({ boireDe, boireA, statut });
  expect(statutApogee(b(2028, 2032), 2026)).toBe("garder");
  expect(statutApogee(b(2025, 2030), 2026)).toBe("pret");
  expect(statutApogee(b(2022, 2026), 2026)).toBe("urgent");
  expect(statutApogee(b(2020, 2024), 2026)).toBe("passe");
  expect(statutApogee(b(null, null), 2026)).toBeNull();
  expect(statutApogee(b(2020, 2024, "bue"), 2026)).toBeNull();
});

test("parseListeSouhaits nettoie le texte collé", () => {
  const texte = `# Bodegas LAN Rioja Crianza\n\n- Mas Lou Faugères Aksou\n  * Paterna Chianti  \n\n`;
  expect(parseListeSouhaits(texte)).toEqual([
    "Bodegas LAN Rioja Crianza",
    "Mas Lou Faugères Aksou",
    "Paterna Chianti",
  ]);
});

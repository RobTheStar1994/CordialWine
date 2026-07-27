import { normalizeCup } from "../cup";

test("retire les zéros de tête et les caractères non numériques", () => {
  expect(normalizeCup("03536650591003")).toBe("3536650591003"); // GTIN-14 SAQ
  expect(normalizeCup("3536650591003")).toBe("3536650591003"); // EAN-13 scanné
  expect(normalizeCup(" 0063 1470-000131 ")).toBe("631470000131");
  expect(normalizeCup("0000")).toBe("");
});

test("un GTIN-14 et l'EAN-13 correspondant se comparent égaux", () => {
  expect(normalizeCup("00631470000131")).toBe(normalizeCup("631470000131"));
});

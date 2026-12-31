import { fenetreSuggeree, libelleAvis } from "../avis";
import type { AvisBacchus } from "../../Models/types";

const avis = (over: Partial<AvisBacchus> = {}): AvisBacchus => ({
  note: 91,
  millesime: 2023,
  boireDe: 2025,
  boireA: 2030,
  page: "Recomm25.htm#Brolio",
  ...over,
});

test("fenetreSuggeree : la fenêtre suit le millésime du lot", () => {
  expect(fenetreSuggeree(avis(), 2023)).toEqual({ boireDe: 2025, boireA: 2030 });
  expect(fenetreSuggeree(avis(), 2021)).toEqual({ boireDe: 2023, boireA: 2028 });
  expect(fenetreSuggeree(avis(), 2024)).toEqual({ boireDe: 2026, boireA: 2031 });
});

test("fenetreSuggeree : sans millésime d'un côté ou de l'autre, la fenêtre telle quelle", () => {
  expect(fenetreSuggeree(avis(), null)).toEqual({ boireDe: 2025, boireA: 2030 });
  expect(fenetreSuggeree(avis({ millesime: null }), 2019)).toEqual({ boireDe: 2025, boireA: 2030 });
});

test("fenetreSuggeree : rien à proposer sans avis ou sans fenêtre", () => {
  expect(fenetreSuggeree(null, 2023)).toBeNull();
  expect(fenetreSuggeree(avis({ boireDe: null, boireA: null }), 2023)).toBeNull();
});

test("libelleAvis", () => {
  expect(libelleAvis(avis())).toBe("91/100 (2023 vintage)");
  expect(libelleAvis(avis({ millesime: null }))).toBe("91/100");
  expect(libelleAvis(avis({ note: null }))).toBeNull();
  expect(libelleAvis(null)).toBeNull();
});

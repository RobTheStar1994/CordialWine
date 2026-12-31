import { fenetreSaq, fenetreSuggeree, libelleAvis, suggestionFenetre } from "../avis";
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

test("fenetreSaq : « garder N ans suivant le millésime » seulement, et seulement avec un millésime", () => {
  const garde = "À boire ou à garder 6 ans suivant le millésime";
  expect(fenetreSaq(garde, 2022)).toEqual({ boireDe: 2022, boireA: 2028 });
  expect(fenetreSaq("À boire ou à garder 1 an suivant le millésime", 2024)).toEqual({ boireDe: 2024, boireA: 2025 });
  expect(fenetreSaq(garde, null)).toBeNull();
  // pas de fin annoncée : pas de fenêtre inventée
  expect(fenetreSaq("Prêt à boire", 2022)).toBeNull();
  expect(fenetreSaq(undefined, 2022)).toBeNull();
});

test("suggestionFenetre : la critique d'abord, la SAQ à défaut", () => {
  const garde = "À boire ou à garder 6 ans suivant le millésime";
  expect(suggestionFenetre(avis(), garde, 2023)).toEqual({ boireDe: 2025, boireA: 2030, source: "bacchus" });
  expect(suggestionFenetre(null, garde, 2023)).toEqual({ boireDe: 2023, boireA: 2029, source: "saq" });
  // une critique sans fenêtre laisse la place à la SAQ
  expect(suggestionFenetre(avis({ boireDe: null, boireA: null }), garde, 2023)?.source).toBe("saq");
  expect(suggestionFenetre(null, "Prêt à boire", 2023)).toBeNull();
  expect(suggestionFenetre(null, undefined, 2023)).toBeNull();
});

test("libelleAvis", () => {
  expect(libelleAvis(avis())).toBe("91/100 (2023 vintage)");
  expect(libelleAvis(avis({ millesime: null }))).toBe("91/100");
  expect(libelleAvis(avis({ note: null }))).toBeNull();
  expect(libelleAvis(null)).toBeNull();
});

import { versionPlusRecente } from "../seedUpdate";

test("compare les versions de seed (dates ISO)", () => {
  expect(versionPlusRecente("2026-08-01", "2026-07-07")).toBe(true);
  expect(versionPlusRecente("2026-07-07", "2026-07-07")).toBe(false);
  expect(versionPlusRecente("", "2026-07-07")).toBe(false);
});

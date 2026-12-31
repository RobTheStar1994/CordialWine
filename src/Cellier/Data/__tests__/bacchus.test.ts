import { codeSaqNormalise, fusionnerAvis, pagesBacchus, parseAvisBacchus } from "../bacchus";

// Balisage recopié de Recomm25.htm et Recomm79.htm (décembre 2026), textes de
// dégustation raccourcis. Les pages sont du HTML d'éditeur visuel : balises <font>
// imbriquées, année parfois coupée en deux, ancre au milieu du nom.
const vin = (pastille: string, nom: string, suite: string) => `
  <tr><td valign="top" height="140"><p align="justify">
  <span style="font-style: normal; font-weight: 700">
  <img border="0" src="Images/${pastille}" width="65" height="65" align="right"><font color="#068460" face="Verdana" size="1"><img border="0" src="Images/vinrouge.gif" width="15" height="25"></font><font face="Verdana" size="2" color="#068460">${nom}</font><font face="Verdana" size="1" color="#068460">&nbsp;
  <br></font>${suite}</td></tr>`;

const PAGE = [
  vin(
    "91PTSweb.jpg",
    'Barone Ricasoli, <a name="Brolio">Brolio</a> 2023',
    `Toscane, Italie / Chianti-Classico DOCG<br>
     <span style="background-color: #E6BCA6">Prix:<span> 24,95 $ / </span>Code: </span><span>00003962</span>
     <p>Un Chianti de 2019 revisité… Apogée anticipé: 2025-2030 C&eacute;pages: Sangiovese</p>`,
  ),
  vin(
    "93PTSweb.jpg",
    "Château de Sales 20<font>21</font>",
    `Bordeaux, France / Pomerol AOC<br>Prix: 75,00 $ / Code: 14991343
     <p>Le Château de Sales… Apogée anticipé: 2025-2040</p>`,
  ),
  vin(
    "88PTSweb.jpg",
    "Taylor Fladgate, Late Bottled Vintage",
    `Douro, Portugal<br>Prix: 22,00 $ / Code: 00046946 <p>Prêt. Apogée anticipé: Prêt à boire</p>`,
  ),
  vin(
    "90PTSweb.jpg",
    "Domaine Sans Code 2022",
    `Loire, France<br>Prix: 30,00 $ <p>Importation privée. Apogée anticipé: 2024-2027</p>`,
  ),
  vin(
    "92PTSweb.jpg",
    "Faute de Frappe 2022",
    `Rhône, France<br>Prix: 30,00 $ / Code: 12345678 <p>Apogée anticipé: 2029-2026</p>`,
  ),
].join("\n");

test("parseAvisBacchus lit la cote, le millésime, la fenêtre et l'ancre", () => {
  const avis = parseAvisBacchus(PAGE, "Recomm25.htm");
  expect(avis.get("3962")).toEqual({
    note: 91,
    millesime: 2023,
    boireDe: 2025,
    boireA: 2030,
    page: "Recomm25.htm#Brolio",
  });
  // année coupée par le balisage, pas d'ancre
  expect(avis.get("14991343")).toEqual({
    note: 93,
    millesime: 2021,
    boireDe: 2025,
    boireA: 2040,
    page: "Recomm25.htm",
  });
});

test("parseAvisBacchus : vin non millésimé, fenêtre absente ou incohérente, vin sans code", () => {
  const avis = parseAvisBacchus(PAGE, "Recomm25.htm");
  expect(avis.get("46946")).toEqual({
    note: 88,
    millesime: null,
    boireDe: null,
    boireA: null,
    page: "Recomm25.htm",
  });
  // « 2029-2026 » : la cote reste, la fenêtre non
  expect(avis.get("12345678")).toMatchObject({ note: 92, boireDe: null, boireA: null });
  expect(avis.size).toBe(4);
});

test("parseAvisBacchus ne trouve rien dans une page d'un autre gabarit", () => {
  expect(parseAvisBacchus("<html><body><p>Site en reconstruction</p></body></html>", "x.htm").size).toBe(0);
});

test("fusionnerAvis garde le millésime le plus récent", () => {
  const a = parseAvisBacchus(vin("90PTSweb.jpg", "Vin 2021", "Code: 111111 Apogée anticipé: 2023-2026"), "A.htm");
  const b = parseAvisBacchus(vin("92PTSweb.jpg", "Vin 2023", "Code: 00111111 Apogée anticipé: 2025-2028"), "B.htm");
  expect(fusionnerAvis([a, b])["111111"]).toMatchObject({ note: 92, millesime: 2023, page: "B.htm" });
  expect(fusionnerAvis([b, a])["111111"]).toMatchObject({ note: 92, millesime: 2023, page: "B.htm" });
});

test("pagesBacchus : les pages de recommandations de l'index, sans doublon ni l'index lui-même", () => {
  const index = `<a href="Recommandation.htm">Répertoire</a> <a href="Recomm15.htm">15 $</a>
    <a href=Recomm20B.htm>blancs</a> <a href="Recomm15.htm">encore</a> <a href="Accords.htm">accords</a>`;
  expect(pagesBacchus(index)).toEqual(["Recomm15.htm", "Recomm20B.htm"]);
});

test("codeSaqNormalise", () => {
  expect(codeSaqNormalise("00521518")).toBe("521518");
  expect(codeSaqNormalise("14991343")).toBe("14991343");
});

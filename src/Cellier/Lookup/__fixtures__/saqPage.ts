// Structure observée le 6 juillet 2026 sur saq.com (cf. scripts/harvest_saq.sh
// du dépôt parent, qui lit les mêmes attributs data-th).
export const PAGE_GUIGAL = `
<html><head>
<title>E. Guigal Côtes du Rhône 2023 | Fiche produit | SAQ.COM</title>
<meta property="og:image" content="https://www.saq.com/media/catalog/product/2/9/290296.png"/>
</head><body>
<script>var x = {"price":24.5,"sku":"290296"};</script>
<ul>
<li><span>Pays</span><strong data-th="Pays"> France </strong></li>
<li><span>Région</span><strong data-th="Région"> Vallée du Rhône, Rhône méridional </strong></li>
<li><span>Appellation d'origine</span><strong data-th="Appellation d&#039;origine"> Côtes du Rhône </strong></li>
<li><span>Cépage</span><strong data-th="Cépage"> Viognier&nbsp;60&nbsp;%, Roussanne&nbsp;15&nbsp;% </strong></li>
<li><span>Degré d'alcool</span><strong data-th="Degré d&#039;alcool"> 14 % </strong></li>
<li><span>Taux de sucre</span><strong data-th="Taux de sucre"> 1,4 g/L </strong></li>
<li><span>Couleur</span><strong data-th="Couleur"> Blanc </strong></li>
<li><span>Format</span><strong data-th="Format"> 750 ml </strong></li>
<li><span>Particularité</span><strong data-th="Particularité"> Produit bio </strong></li>
<li><span>Code SAQ</span><strong data-th="Code SAQ"> 290296 </strong></li>
<li><span>Code CUP</span><strong data-th="Code CUP"> 03536650591003 </strong></li>
</ul>
</body></html>`;

// Structure observée le 31 décembre 2026 : la liste d'attributs `data-th` a disparu
// du HTML servi. Il reste le <title> (avec millésime) et un bloc JSON-LD `Product`.
const ld = (objet: object) => `<script type="application/ld+json">${JSON.stringify(objet)}</script>`;

export const PAGE_GUIGAL_2026 = `
<html><head>
<title>E. Guigal Côtes du Rhône 2023 | Fiche produit | SAQ.COM</title>
<meta property="og:image" content="https://www.saq.com/media/catalog/product/2/9/290296-1_1580593514.png?optimize=high&fit=bounds&height=265&width=265"/>
${ld({ "@context": "https://schema.org", "@type": "WebSite", url: "https://www.saq.com/", name: "SAQ" })}
${ld({
  "@context": "https://schema.org",
  "@type": "Product",
  name: "E. Guigal Côtes du Rhône",
  description:
    "Vin blanc. Format : 750 ml. Origine : Vallée du Rhône. France. Cépage : Autre (s) cépage (s), Marsanne, Roussanne, Viognier. Producteur : E. Guigal. Pastille de goût : Aromatique et rond",
  image:
    "https://www.saq.com/media/catalog/product/2/9/290296-1_1580593514.png?optimize=high&fit=bounds&height=&width=&canvas=:&format=jpeg",
  offers: { "@type": "https://schema.org/Offer", price: 24.85, priceCurrency: "CAD" },
  sku: "290296",
  category: "Vin blanc",
})}
</head><body></body></html>`;

// Pays seul, ni cépage ni pastille, producteur en dernier, entité HTML dans la
// description (vu en vrai : « Ch&acirc;teau Ksara »), prix en chaîne.
export const PAGE_KSARA_2026 = `
<html><head>
<title>Château Ksara Réserve du Couvent | Fiche produit | SAQ.COM</title>
${ld({
  "@type": "Product",
  name: "Château Ksara Réserve du Couvent",
  description: "Vin rouge. Format : 750 ml. Origine : Liban. Producteur : Ch&acirc;teau Ksara.",
  offers: { price: "21.50" },
  sku: "443721",
  category: "Vin",
})}
</head><body></body></html>`;

export const PAGE_INTROUVABLE = `
<html><head><title>Page non trouvée | SAQ.COM</title></head><body></body></html>`;

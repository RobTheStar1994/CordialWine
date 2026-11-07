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

export const PAGE_INTROUVABLE = `
<html><head><title>Page non trouvée | SAQ.COM</title></head><body></body></html>`;

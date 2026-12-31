// Produits tels que renvoyés par le Catalog Service de la SAQ le 31 décembre 2026
// (attributs restreints à ceux que l'app demande).

export const PRODUIT_GUIGAL = {
  sku: "290296",
  name: "E. Guigal Côtes du Rhône",
  images: [{ url: "https://www.saq.com/media/catalog/product/2/9/290296-1_1580593514.png" }],
  attributes: [
    { name: "appellation", value: "Côtes du Rhône" },
    { name: "cepage", value: ["Autre (s) cépage (s)", "Marsanne", "Viognier"] },
    { name: "cepage_display", value: "Viognier 60 %, Autre (s) cépage (s) 15 %, Marsanne 10 %" },
    { name: "couleur", value: "Blanc" },
    { name: "cup", value: "{'1999-09-29':'03536650000192','2005-02-02':'03536650591003'}" },
    { name: "format_contenant_ml", value: "750" },
    { name: "identite_produit", value: "Vin blanc" },
    { name: "millesime_produit", value: "2025" },
    { name: "particularite", value: "" },
    { name: "pays_origine", value: "France" },
    { name: "pourcentage_alcool_par_volume", value: "14.000000" },
    { name: "region_origine", value: "Vallée du Rhône" },
    { name: "sous_region_origine_1", value: "Rhône méridional" },
    { name: "taux_sucre", value: "<1.2" },
  ],
  price: { final: { amount: { value: 24.85 } } },
};

// Champagne bio non millésimé : cépage en chaîne simple, sans `cepage_display`.
// Adapté : `couleur` vidée et pas d'image, pour couvrir les replis du parseur.
export const PRODUIT_DRAPPIER = {
  sku: "13842119",
  name: "Drappier Rosé Nature Dosage Zéro",
  images: [],
  attributes: [
    { name: "appellation", value: "Champagne" },
    { name: "cepage", value: "Pinot noir" },
    { name: "couleur", value: "" },
    { name: "cup", value: "{'2018-06-13':'03469380100354'}" },
    { name: "format_contenant_ml", value: "750" },
    { name: "identite_produit", value: "Champagne rosé" },
    { name: "millesime_produit", value: "" },
    { name: "particularite", value: "Produit bio" },
    { name: "pays_origine", value: "France" },
    { name: "pourcentage_alcool_par_volume", value: "12.500000" },
    { name: "region_origine", value: "Champagne" },
    { name: "sous_region_origine_1", value: "" },
    { name: "taux_sucre", value: "2.2" },
  ],
  price: { final: { amount: { value: 66.5 } } },
};

// La recherche plein texte remonte aussi des recettes : pas un code SAQ.
export const RECETTE = { sku: "champagne-cocktail-ec", name: "Champagne Cocktail", attributes: [] };

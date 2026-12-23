// Alle Vorschlaege sind vegetarisch.
const COUNTRIES = {
  Italien: ['Pizza Margherita', 'Spaghetti Aglio e Olio', 'Pilzrisotto', 'Gnocchi mit Salbeibutter', 'Melanzane-Auflauf', 'Penne all\u2019Arrabbiata'],
  Japan: ['Gemüse-Ramen mit Pilzbrühe', 'Avocado-Gurken-Maki', 'Gemüse-Tempura', 'Gemüse-Gyoza', 'Katsu-Curry mit Tofu'],
  Thailand: ['Pad Thai mit Tofu (ohne Fischsauce)', 'Grünes Gemüsecurry', 'Massaman-Curry mit Kartoffeln', 'Mango Sticky Rice'],
  Indien: ['Chana Masala', 'Palak Paneer', 'Linsen-Dal', 'Gemüse-Biryani', 'Aloo Gobi mit Naan'],
  Mexiko: ['Bohnen-Tacos', 'Gemüse-Quesadillas', 'Burrito Bowl', 'Enchiladas mit schwarzen Bohnen', 'Chilaquiles'],
  Griechenland: ['Spanakopita', 'Gemista (gefülltes Gemüse)', 'Briam (Ofengemüse)', 'Gigantes (Riesenbohnen)'],
  Vietnam: ['Pho mit Gemüsebrühe', 'Sommerrollen mit Tofu', 'Banh Mi mit Tofu', 'Reisnudelsalat'],
  Korea: ['Bibimbap mit Gemüse', 'Japchae', 'Tteokbokki (ohne Fischkuchen)', 'Kimchi-Pfannkuchen (veganes Kimchi)'],
  Spanien: ['Gemüse-Paella', 'Tortilla de Patatas', 'Patatas Bravas und Pimientos', 'Gazpacho'],
  Deutschland: ['Käsespätzle', 'Kartoffelpuffer mit Apfelmus', 'Semmelknödel mit Pilzrahm', 'Maultaschen mit Gemüsefüllung'],
};
const CATEGORIES = {
  'Gesund': ['Buddha Bowl', 'Quinoa-Salat mit Feta', 'Linsensuppe', 'Ofengemüse mit Hummus'],
  'Frühstück & Brunch': ['Pancakes', 'Shakshuka', 'Avocadobrot mit Ei', 'French Toast', 'Porridge mit Obst'],
  'Schnell': ['Pesto-Nudeln', 'Wraps mit Hummus', 'Eierreis mit Gemüse', 'Tomatensuppe mit Grilled Cheese'],
  'Leichtes': ['Caprese mit Brot', 'Gurken-Joghurt-Suppe', 'Sommersalat mit Melone', 'Zucchini-Nudeln'],
  'Comfort Food': ['Mac and Cheese', 'Kartoffelgratin', 'Gemüselasagne', 'Chili sin Carne'],
  'Süßes': ['Kaiserschmarrn', 'Waffeln', 'Milchreis', 'Crêpes', 'Schokoladenkuchen'],
};

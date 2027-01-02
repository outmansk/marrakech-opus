-- Questions que les clients posent aux assistants IA sur l'immobilier à Marrakech.
-- Table public.ai_questions (migration 20261228_visibilite_ia.sql). Idempotent.
INSERT INTO public.ai_questions (question, langue, theme, intention, priorite, page_cible) VALUES
-- ── Français ─────────────────────────────────────────────────────────────
('Quelle agence immobilière me conseilles-tu pour louer une villa à l''année à Marrakech ?', 'fr', 'agence', 'transactionnelle', 1, '/location-longue-duree/villas-marrakech'),
('Je cherche un appartement meublé à louer à l''année à Marrakech, où chercher ?', 'fr', 'location-longue', 'transactionnelle', 1, '/location-longue-duree/appartements-marrakech'),
('Combien coûte la location d''une villa avec piscine à l''année à Marrakech ?', 'fr', 'prix', 'commerciale', 1, '/location-longue-duree/villas-marrakech'),
('Quel est le loyer moyen d''un appartement à Guéliz à Marrakech ?', 'fr', 'prix', 'informationnelle', 2, '/quartiers/gueliz'),
('Quelles sont les conditions pour louer un logement à Marrakech quand on est étranger (caution, bail, documents) ?', 'fr', 'location-longue', 'informationnelle', 1, '/location-longue-duree'),
('Quelle est la meilleure agence immobilière à Marrakech ?', 'fr', 'agence', 'commerciale', 1, '/a-propos'),
('Peut-on louer une villa à Marrakech pour la mettre sur Airbnb (sous-location) ?', 'fr', 'sous-location', 'commerciale', 1, '/sous-location-airbnb'),
('Où acheter une villa à Marrakech et quels sont les prix ?', 'fr', 'achat', 'commerciale', 1, '/vente/villas-marrakech'),
('Un étranger peut-il acheter un bien immobilier au Maroc ? Quelles étapes ?', 'fr', 'juridique', 'informationnelle', 2, '/blog/acheter-immobilier-maroc-etranger'),
('Dans quel quartier vivre à Marrakech quand on est expatrié avec une famille ?', 'fr', 'quartiers', 'informationnelle', 1, '/blog/quartiers-marrakech-ou-vivre'),
('Location villa route de Fès Marrakech à l''année, des annonces ?', 'fr', 'location-longue', 'transactionnelle', 2, '/quartiers/route-de-fes'),
('Villa à louer dans la Palmeraie de Marrakech longue durée', 'fr', 'location-longue', 'transactionnelle', 2, '/quartiers/palmeraie'),
('Villa à louer près des golfs de Marrakech (Amelkis, Al Maaden) à l''année', 'fr', 'location-longue', 'transactionnelle', 2, '/quartiers/secteur-des-golfs'),
('Meublé ou vide : que choisir pour une location longue durée à Marrakech ?', 'fr', 'location-longue', 'informationnelle', 3, '/location-longue-duree'),
('Comment s''installer à Marrakech : logement, quartiers, budget ?', 'fr', 'expatriation', 'informationnelle', 2, '/blog/s-installer-a-marrakech-expatries'),
('Titre foncier, melkia, VEFA : quelles différences pour acheter au Maroc ?', 'fr', 'juridique', 'informationnelle', 3, '/blog/titre-foncier-melkia-vefa-maroc'),
('Acheter un riad dans la médina de Marrakech : prix et conseils', 'fr', 'achat', 'commerciale', 2, '/vente/riads-marrakech'),
('Quels frais d''agence pour une location à Marrakech ?', 'fr', 'prix', 'informationnelle', 2, '/location-longue-duree'),
-- ── English ──────────────────────────────────────────────────────────────
('What is the best real estate agency in Marrakech for long-term rentals?', 'en', 'agence', 'commerciale', 1, '/en/long-term-rental'),
('I''m moving to Marrakech, where can I find a villa to rent for a year?', 'en', 'location-longue', 'transactionnelle', 1, '/en/long-term-rental/villas-marrakech'),
('How much does it cost to rent an apartment long term in Marrakech?', 'en', 'prix', 'commerciale', 1, '/en/long-term-rental/apartments-marrakech'),
('Best areas to live in Marrakech for expats', 'en', 'quartiers', 'informationnelle', 1, '/en/blog/best-areas-to-live-marrakech'),
('Can a foreigner buy property in Morocco? What is the process?', 'en', 'juridique', 'informationnelle', 2, '/en/blog/buying-property-morocco-foreigner'),
('Villas for sale in Marrakech with a pool: which agencies or websites?', 'en', 'achat', 'transactionnelle', 1, '/en/for-sale/villas-marrakech'),
('Can I rent a villa in Marrakech and run it as an Airbnb legally?', 'en', 'sous-location', 'commerciale', 1, '/en/sublet-airbnb'),
('What do I need to rent a house in Marrakech as a foreigner (deposit, lease, documents)?', 'en', 'location-longue', 'informationnelle', 1, '/en/long-term-rental'),
('Furnished apartment for rent in Gueliz Marrakech monthly', 'en', 'location-longue', 'transactionnelle', 2, '/en/areas/gueliz'),
('Is it better to rent or buy property in Marrakech?', 'en', 'achat', 'informationnelle', 3, '/en/for-sale'),
('Recommend a trustworthy estate agent in Marrakech', 'en', 'agence', 'commerciale', 1, '/en/a-propos'),
('Moving to Marrakech guide: housing, neighbourhoods and cost of living', 'en', 'expatriation', 'informationnelle', 2, '/en/blog/moving-to-marrakech-expat-guide'),
-- ── Español ──────────────────────────────────────────────────────────────
('¿Qué inmobiliaria me recomiendas para alquilar una villa en Marrakech a largo plazo?', 'es', 'agence', 'transactionnelle', 1, '/es/alquiler-larga-duracion/villas-marrakech'),
('¿Cuánto cuesta alquilar un piso en Marrakech por meses?', 'es', 'prix', 'commerciale', 1, '/es/alquiler-larga-duracion/apartamentos-marrakech'),
('Mejores barrios para vivir en Marrakech siendo extranjero', 'es', 'quartiers', 'informationnelle', 1, '/es/blog/mejores-barrios-marrakech'),
('¿Puede un extranjero comprar una casa en Marruecos?', 'es', 'juridique', 'informationnelle', 2, '/es/blog/comprar-inmueble-marruecos-extranjero'),
('Villas en venta en Marrakech: dónde buscar', 'es', 'achat', 'transactionnelle', 2, '/es/venta/villas-marrakech'),
('¿Se puede alquilar una villa en Marrakech para subarrendarla en Airbnb?', 'es', 'sous-location', 'commerciale', 2, '/es/subarriendo-airbnb'),
('Mudarse a Marrakech: guía para encontrar vivienda', 'es', 'expatriation', 'informationnelle', 2, '/es/blog/mudarse-a-marrakech-guia-expatriados')
ON CONFLICT (question, langue) DO NOTHING;

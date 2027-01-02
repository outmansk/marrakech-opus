# Visibilité dans les assistants IA (ChatGPT, Gemini)

Tests du 27 au 29 décembre 2026. Les questions et toutes les réponses sont dans Supabase (projet `inblbeglnpyjesbchtqo`).

## Où sont les données

- `ai_questions` : 37 questions de clients (18 FR, 12 EN, 7 ES), avec le thème, l'intention, la priorité (1 à 3) et la page du site qui doit y répondre (`page_cible`).
- `ai_reponses` : un test = une ligne. On y trouve l'assistant, le mode, la réponse résumée et si le site est cité (`site_cite`, `position_site`). S'y ajoutent les sources, les agences et portails nommés (`concurrents`) et une note d'analyse.
- `ai_visibilite_derniere` (vue) : le dernier résultat par question et par assistant.
- Accès réservé aux administrateurs (RLS `is_admin()`). Migration `supabase/migrations/20261228_visibilite_ia.sql`, questions `supabase/seed/ai_questions.sql`.

```sql
-- Taux de citation par assistant (hors essais personnalisés)
SELECT assistant, count(*) FILTER (WHERE site_cite) AS cite, count(*) AS tests
FROM ai_reponses WHERE mode NOT LIKE '%PERSONNALISÉ%' GROUP BY assistant;

-- Agences et portails les plus cités
SELECT c, count(*) FROM ai_reponses, unnest(concurrents) c GROUP BY c ORDER BY 2 DESC;
```

## Méthode

- **ChatGPT** : « Chat éphémère », compte Business, mode **« Non personnalisé »**, modèle par défaut (Instantané, avec recherche web). En mode « Personnalisé », ChatGPT lit la mémoire du compte : il a écrit « ton agence Live In Marrakech », ce qui fausse le test. Ces 3 essais sont gardés et marqués `PERSONNALISÉ` dans `mode`.
- **Gemini** : « Discussions temporaires », compte Pro, mode Auto.
- Une nouvelle conversation par question. La réponse est résumée (début de réponse), avec les sources affichées.
- Reste à faire : les questions EN (19 à 30) et ES (31 à 37) dans les deux assistants, et les questions FR 10 à 18 dans ChatGPT. L'extension Chrome s'est déconnectée pendant le test.

## Résultats (questions en français)

| | Site cité | Comment |
|---|---|---|
| ChatGPT (9 questions) | 2 / 9 | **Recommandé n° 1** pour « quelle agence pour louer une villa à l'année » ; source principale des prix de location de villas avec piscine |
| Gemini (15 questions) | 1 / 15 | Cité une seule fois, comme source d'une règle de caution **périmée** (2 mois meublé / 1 mois vide) |

Les noms les plus repris : Avito (7 fois), Mubawab (6), Marrakech Realty (4), Marrakesh Opportunity, BARNES et doitinmorocco (3 chacun), puis BNG Immo, FeenWay et ReaConsult (2 chacun).

### Ce que les assistants reprennent

1. **Les avis Google.** À « quelle est la meilleure agence de Marrakech », ChatGPT classe les agences par note et nombre d'avis Google Maps. En tête : LE 25 IMMOBILIER (217 avis), L'Immobilier Sans Frontières (183), Ahamoute (170). Sans fiche Google avec des avis, impossible d'entrer dans ces listes.
2. **Des chiffres par quartier, datés.** Gemini reprend des fourchettes de loyer par type de bien et par secteur, des médianes (« loyer médian 9 950 DH à Guéliz »), des prix au m² et des conversions en euros. Ces chiffres viennent de FeenWay, doitinmorocco, Majestic Immo, ReaConsult…
3. **Des sources juridiques précises.** Sur « louer quand on est étranger » et « sous-louer pour Airbnb », les deux assistants citent la loi 67-12 : bail écrit à date certaine, sous-location soumise à l'accord écrit du propriétaire. Ils citent des avocats (Youssef Tlemçani, AvocatLib) ou le portail Adala.
4. **Gemini s'appuie sur Google Search.** Nos pages quartier (route de Fès, Palmeraie, golfs) ne sont pas citées : Gemini prend Avito, Mubawab et des agences mieux classées. Pour Gemini, le levier principal est le classement Google.

## Corrections faites sur le site (branche `claude/visibilite-ia`)

- **Caution** : les 3 guides « location longue ou courte durée » (FR/EN/ES) annonçaient encore 2 mois / 1 mois. Ils disent maintenant, comme le reste du site, que la caution dépend du bien, et donnent les frais d'agence d'un mois de loyer. C'était l'information périmée reprise par Gemini.
- **FAQ location longue durée** (FR/EN/ES, aussi en JSON-LD FAQPage) : 3 nouvelles questions.
  - Un étranger peut-il louer ? Oui : un passeport suffit, sans carte de séjour ni fiche de paie.
  - Quels frais prévoir pour entrer dans le logement ?
  - Quelle loi encadre la location ? La loi 67-12, en termes généraux, avec renvoi vers un avocat ou un notaire.
- **Page sous-location Airbnb** (FR/EN/ES) :
  - cadre légal précis : loi 67-12 (accord écrit du propriétaire, bail à date certaine), loi 80-14 sur l'hébergement touristique et son décret de 2023 ;
  - une section « Calculer si la villa sera rentable », avec la méthode et sans chiffre inventé ;
  - 2 nouvelles questions dans la FAQ : « Est-ce légal ? » et « Comment savoir si ce sera rentable ? ».
- **Pages quartier** : le loyer médian de nos annonces s'affiche dès 3 biens à louer, dans les chiffres clés et dans la FAQ.
- **llms.txt** :
  - règle des frais d'agence et rappel de la loi 67-12 ;
  - nouvelle section « Answers to common questions » : les questions testées, avec une réponse courte et le lien de la page ;
  - correction d'un bug : un bien saisi « Route de Fès » (avec accent) apparaissait à part, au lieu d'être compté dans « Fez road ». Le script normalise maintenant les noms comme le fait le site.

## À faire hors du site (par ordre d'impact)

1. **Fiche Google Business Profile + avis clients.** La fiche est décidée en zone desservie, sans adresse visible. Demander un avis Google à chaque client satisfait (locataires, propriétaires, acheteurs) : c'est ce qui fait entrer l'agence dans les réponses « meilleure agence ». Une fois la fiche créée, ajouter son lien au `sameAs` du JSON-LD (`index.html`), qui ne contient qu'Instagram.
2. **Annuaires et portails** : créer ou compléter la page agence sur Agenz (cité par Gemini), Mubawab et Avito. Mettre le nom « Live In Marrakech » et le lien du site dans chaque annonce.
3. **Mentions sur des sites tiers** : blogs d'expatriés et guides (doitinmorocco, Wizaide, groupes d'expatriés), par exemple un guide ou des données de loyers datées à partager.
4. **Refaire le test chaque mois** avec les mêmes questions, en mode « Non personnalisé » dans ChatGPT, et noter les résultats dans `ai_reponses` pour suivre l'évolution.

## Mise à jour du 2 janvier 2027

### Nouveaux tests (ChatGPT en priorité)

- 13 questions ajoutées (id 38 à 50) : propriétaires qui veulent louer leur villa ou appartement (FR/EN/ES), familles qui s’installent, villas près de l’école américaine (ASM, route de Ouarzazate km 9) et de l’école britannique (BIAM, route de Fès km 12).
- ChatGPT nous cite pour « location villa route de Fès » (n° 1 des sources, nos annonces listées), les villas près des golfs (3e) et près de la BIAM (4e).
- Aucune réponse « propriétaire » ne nous citait : le site n’avait pas de page pour eux. Les agences citées sont BARNES, Bastet, Kensington, MRI Immo, Feel Home, Laforain, BAYS et Promo Immo. Plusieurs publient leurs tarifs de gestion (en %), une information que les propriétaires cherchent.
- En anglais, « best agency for long-term rentals » ne nous cite pas, alors que la même question en français nous classait n° 1.

### Ajouts sur le site

- **Page `/proprietaires`** (FR/EN/ES), pré-rendue : étapes, loyers calculés sur nos annonces, location à l’année ou sous-location, suivi après la signature et 6 questions de FAQ (JSON-LD FAQPage + Service). Elle est liée depuis le menu, l’accueil (nouveau bloc), le pied de page, « À propos », le sitemap et le llms.txt.
- **Zone route de Fès / route de Ouarzazate** :
  - la page route de Fès mentionne la BIAM (km 12) ;
  - la page golfs mentionne Amelkis et Al Maaden côté route de Ouarzazate, où se trouve l’ASM (km 9) ;
  - nouveaux guides FR et EN « Villa à louer près de l’école américaine ou britannique de Marrakech » ;
  - réponse dédiée dans le llms.txt.
- « Pour les agences » est masqué dans la barre du haut entre 1 024 et 1 280 px, pour laisser la place au logo. Le lien reste dans le menu mobile, le pied de page et sur l’accueil.
- Correction : la version espagnole de « À propos » donnait encore l’ancienne règle de caution.

### À décider par l’agence

- Publier un tarif de gestion locative pour les propriétaires (les concurrents cités le font). Il n’est pas écrit sur le site tant qu’il n’est pas confirmé.

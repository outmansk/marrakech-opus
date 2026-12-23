# Contrats de location signés à distance

Le propriétaire et le locataire signent le même contrat chacun depuis son téléphone, par un lien personnel.
Il n'y a **pas de page d'admin** : le contrat est enregistré directement dans Supabase (projet `inblbeglnpyjesbchtqo`).

- SQL : `supabase/migrations/20261223_contrats_signature.sql` (annulation : `…_down.sql`), aussi à la fin de `supabase/schema.sql`.
- Page de signature : `src/pages/Contrat.tsx`, route `/contrat/:jeton` (français, jamais pré-rendue, `noindex`, `no-referrer`, `no-store`, `X-Frame-Options: DENY` dans `vercel.json`).
- Logique, validation et PDF : `src/lib/contrats.ts` (tests : `src/lib/contrats.test.ts`).

## Parcours

1. L'agence rédige le contrat complet en texte (français) : parties, bien, loyer, caution, durée, dates, conditions.
   Mise en forme reconnue : paragraphes séparés par une ligne vide ; une ligne courte en MAJUSCULES ou commençant par
   « ARTICLE 3 », « Chapitre », « Annexe »… devient un titre.
2. Le contrat est enregistré avec `creer_contrat()` (voir ci-dessous). La base normalise le texte (fins de ligne)
   et calcule son empreinte SHA-256 : **le texte ne peut plus jamais être modifié**. Pour corriger, on crée un nouveau contrat
   (l'ancien, tant que personne n'a signé, peut être supprimé).
3. On obtient deux liens : `https://liveinmarrakech.com/contrat/<jeton>` (16 caractères, 80 bits aléatoires), un par signataire,
   à envoyer sur WhatsApp (texte prêt : `contratWhatsappText()`). Lien valable 30 jours par défaut (1 à 90).
4. Chaque signataire lit tout le contrat (la case « J'ai lu… » ne s'active qu'une fois la fin du texte atteinte),
   saisit son nom et son numéro de CIN ou de passeport, coche, signe au doigt et valide.
   Le navigateur renvoie l'empreinte du texte qu'il a affiché : si elle diffère, la signature est refusée.
   La base enregistre l'heure (serveur), le navigateur (user-agent) et l'adresse IP (lus dans les en-têtes, jamais fournis par la page),
   et l'empreinte de la signature.
5. Quand les deux ont signé : statut `signe`, empreinte finale, plus rien ne peut changer ni être supprimé (triggers).
   Les deux liens proposent alors le même PDF : texte intégral, deux signatures, page de preuve (dates, navigateurs, empreintes),
   mention de légalisation possible et renvoi au notaire ou à l'avocat.

Avant la double signature, chaque lien ne montre de l'autre partie que son nom prévu et s'il a signé (ni pièce, ni signature).
Les téléphones et adresses IP ne sont jamais renvoyés par les liens.

## Créer un contrat (éditeur SQL Supabase, ou Claude via le MCP)

`creer_contrat()` n'est appelable que par le rôle serveur : ni les visiteurs ni les comptes connectés ne peuvent créer de contrat.

```sql
SELECT * FROM public.creer_contrat(
  'Contrat de bail – Villa X, route de Fès',   -- titre affiché (3 à 200 caractères)
  $contrat$
CONTRAT DE BAIL À USAGE D’HABITATION

Entre les soussignés : …

ARTICLE 1 : Objet
…
$contrat$,                                      -- texte complet (200 à 200 000 caractères)
  'Nom du propriétaire', '+212 6 00 00 00 00',  -- nom prévu et téléphone (facultatif) du propriétaire
  'Nom du locataire',    '+33 6 00 00 00 00',   -- idem pour le locataire
  30                                            -- validité des liens en jours (1 à 90)
);
```

Le résultat donne, pour chaque rôle, le `jeton` : le lien est `https://liveinmarrakech.com/contrat/<jeton>`.

## Suivre les contrats

```sql
SELECT c.numero, c.titre, c.statut, c.expire_le, c.signe_le,
       s.role, s.nom_prevu, s.telephone, s.jeton, s.signe_le AS signe_le_partie
FROM public.contrats c JOIN public.contrat_signataires s ON s.contrat_id = c.id
ORDER BY c.numero DESC, s.role DESC;
```

Statut : `envoye` + aucune partie signée = envoyé ; une seule `signe_le_partie` = signé par 1 sur 2 ; `signe` = signé par les deux.

## Règles à garder

- Ne jamais qualifier la signature de « certifiée » ou « qualifiée » ; garder la mention de légalisation et le renvoi au notaire / à l'avocat.
- Pas de clause de commission ou d'exclusivité ajoutée par le site : le texte est celui fourni par l'agence.
- Un contrat signé (même par une seule partie) ne peut pas être supprimé. Pour le faire malgré tout (erreur, demande de suppression
  de données), désactiver les triggers `contrats_verrou` et `contrat_signataires_verrou` dans une seule transaction, supprimer, réactiver.

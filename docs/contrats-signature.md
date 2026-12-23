# Contrats de location signés à distance

Le propriétaire et le locataire signent chacun depuis son téléphone, par un lien personnel. **Les signataires ne
reçoivent rien** : c'est l'agence qui récupère les deux signatures (en image) par son lien de suivi, les place dans
**son propre contrat** (inchangé) et envoie le contrat signé aux deux parties.
Il n'y a pas de page d'admin : le contrat est enregistré dans Supabase (projet `inblbeglnpyjesbchtqo`).

- SQL : `supabase/migrations/20261223_contrats_signature.sql`, puis `…_signature_suivi.sql` (lien de l'agence) et
  `…_signature_v2.sql` (résumé, PDF d'origine, pièce facultative, signataires qui ne reçoivent rien) ; chacun a son `_down`.
  Tout est aussi à la fin de `supabase/schema.sql`.
- Pages : `src/pages/Contrat.tsx` (`/contrat/:jeton`, signataire) et `src/pages/ContratSuivi.tsx`
  (`/contrat/suivi/:jeton`, agence), briques communes dans `src/components/contrats/`. Français, jamais pré-rendues,
  `noindex`, `no-referrer`, `no-store`, `X-Frame-Options: DENY` (`vercel.json`).
- Logique, validation, preuve PDF : `src/lib/contrats.ts` (tests : `src/lib/contrats.test.ts`).

## Parcours

1. L'agence fournit son contrat (PDF ou texte), les noms des deux parties et 2 ou 3 règles essentielles (résumé).
2. Le contrat est enregistré avec `creer_contrat()` : la base normalise le texte, calcule les empreintes SHA-256
   (texte, et PDF d'origine s'il est fourni) et **plus rien ne peut changer** (titre, texte, résumé, PDF, pages).
   Pour corriger : nouveau contrat (l'ancien, tant que personne n'a signé, peut être supprimé).
3. Trois liens (16 caractères, 80 bits aléatoires) : propriétaire, locataire (`/contrat/<jeton>`, à envoyer sur
   WhatsApp, texte prêt : `contratWhatsappText()`), et **suivi de l'agence** (`/contrat/suivi/<jeton>`, à garder pour soi).
   Liens valables 30 jours par défaut (1 à 90).
4. Page du signataire, courte : l'essentiel (le résumé), « Voir le contrat complet » (les pages du PDF d'origine en
   images, chargées à la demande ; à défaut, le texte), puis nom prérempli, case « J'ai pris connaissance du contrat
   complet et j'en accepte toutes les conditions », signature au doigt. **Pas de pièce d'identité à saisir** (elle est
   dans le contrat). Le navigateur renvoie l'empreinte du texte reçu : si elle diffère, la signature est refusée.
   La base enregistre l'heure (serveur), le navigateur et l'adresse IP (en-têtes), et l'empreinte de la signature
   (qui inclut le texte, le PDF d'origine et le résumé). Ensuite : « Merci… Live In Marrakech vous enverra le contrat signé ».
5. Lien de suivi de l'agence : qui a signé et quand ; **chaque signature en PNG (fond transparent) dès qu'elle est
   faite** ; quand les deux ont signé, la **preuve de signature** (PDF : signatures, dates, navigateurs, empreintes,
   résumé, mention de légalisation et du notaire). La page se met à jour seule toutes les 30 secondes.

Ce que renvoie chaque lien : le signataire ne voit que ce qu'il signe et son propre statut (ni l'autre partie, ni
signatures, ni statut du contrat) ; l'agence voit les signatures mais jamais les téléphones, adresses IP ou jetons
des signataires ; aucun lien ne permet de faire ce que fait un autre (le lien de suivi ne signe pas).

## Créer un contrat (éditeur SQL Supabase, ou Claude via le MCP)

`creer_contrat()` n'est appelable que par le rôle serveur : ni les visiteurs ni les comptes connectés.

```sql
SELECT * FROM public.creer_contrat(
  p_titre => 'Contrat de location longue durée',
  p_texte => $contrat$ … texte complet du contrat (200 caractères minimum) … $contrat$,
  p_proprietaire_nom => 'Nom du propriétaire', p_proprietaire_telephone => NULL,
  p_locataire_nom => 'Nom du locataire', p_locataire_telephone => NULL,
  p_validite_jours => 30,
  p_resume => E'Durée : …\nLoyer : …\nSous-location : …',   -- 2 ou 3 règles, une par ligne
  p_document_pdf => NULL,      -- PDF d'origine (bytea) …
  p_document_pages => NULL     -- … et ses pages en images (data:image/png;base64,…), toujours ensemble
);
```

Le résultat donne trois lignes : `proprietaire`, `locataire`, `suivi-agence`, chacune avec son `jeton`.

Limite actuelle : un PDF et ses images pèsent plusieurs centaines de Ko, trop pour une requête collée à la main.
Pour afficher les pages d'origine, il faudra un écran d'envoi du PDF réservé aux admins (à construire) ; sans PDF,
« Voir le contrat complet » montre le texte.

## Suivre les contrats

```sql
SELECT c.numero, c.titre, c.statut, c.expire_le, c.signe_le, c.jeton_suivi,
       s.role, s.nom_prevu, s.jeton, s.signe_le AS signe_le_partie
FROM public.contrats c JOIN public.contrat_signataires s ON s.contrat_id = c.id
ORDER BY c.numero DESC, s.role DESC;
```

## Règles à garder

- Ne jamais qualifier la signature de « certifiée » ou « qualifiée » (le PDF de l'agence s'appelle « preuve de
  signature ») ; garder la mention de légalisation et le renvoi au notaire / à l'avocat.
- Pas de clause de commission ou d'exclusivité ajoutée par le site : le contrat est celui fourni par l'agence.
- Un contrat signé (même par une seule partie) ne peut pas être supprimé. Pour le faire malgré tout (essai, demande de
  suppression de données), désactiver `contrats_verrou` et `contrat_signataires_verrou` dans une seule transaction,
  supprimer, réactiver.

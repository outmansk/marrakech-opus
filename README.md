# Marrakech Opus — Plateforme Immobilière

Plateforme immobilière premium pour la vente, la location longue durée et la sous-location de biens à Marrakech.

Le site est accessible à : [https://liveinmarrakech.com](https://liveinmarrakech.com)

## Stack Technique

| Couche | Technologie |
|--------|-------------|
| Frontend | React 18 + TypeScript + Vite |
| UI | Tailwind CSS + shadcn/ui |
| Backend | Supabase (PostgreSQL + Auth + Storage) |
| i18n | i18next (🇫🇷 Français / 🇬🇧 English) |
| Déploiement | Vercel |

## Démarrage Rapide

### Prérequis
- Node.js ≥ 18
- Un projet Supabase actif

### Installation

```bash
git clone https://github.com/<your-org>/marrakech-opus.git
cd marrakech-opus
npm install
```

### Variables d'Environnement

Copier `.env.example` vers `.env` et renseigner les valeurs :

```bash
cp .env.example .env
```

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clé publique Supabase |

### Lancer en Développement

```bash
npm run dev
```

### Build de Production

```bash
npm run build
```

---

## Structure du Projet

```
marrakech-opus/
├── scripts/                  # generate-sitemap.cjs (lancé au build)
├── supabase/
│   ├── schema.sql            # Schéma complet de la base (tables + RLS)
│   └── functions/            # Edge functions
└── src/
    ├── components/           # Composants React réutilisables
    │   ├── admin/            # Interface d'administration
    │   └── ui/               # Composants shadcn/ui
    ├── hooks/                # Hooks React personnalisés
    ├── i18n/                 # Configuration et traductions
    ├── integrations/         # Client Supabase auto-généré
    ├── lib/                  # Utilitaires partagés
    ├── pages/                # Pages de l'application
    │   └── admin/            # Pages du panel admin
    └── types/                # Types TypeScript globaux
```

---

## Base de Données

Le schéma complet (tables, règles RLS, triggers) est dans `supabase/schema.sql`.

Pour créer une nouvelle base : Supabase → **SQL Editor** → coller `supabase/schema.sql` → **Run**.
Ensuite, créer un utilisateur (Authentication → Users) et lui donner le rôle admin :

```sql
INSERT INTO public.profiles (id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'votre@email.com'
ON CONFLICT (id) DO UPDATE SET role = 'admin';
```

Le `sitemap.xml` est généré automatiquement depuis la base à chaque `npm run build`.

---

## Panel Administrateur (SECRET)

L'accès à l'administration est masqué pour des raisons de sécurité. Il n'y a aucun lien public vers cette section.

| Section | URL | Description |
|---------|-----|-------------|
| Dashboard | `/manage-xk92p` | Statistiques globales |
| Biens | `/manage-xk92p/biens` | Gestion des propriétés |
| Blog | `/manage-xk92p/blog` | Gestion des articles |
| Visites | `/manage-xk92p/visites` | Demandes de visite |

⚠️ L'accès est protégé par un système de rôles (RBAC) en base de données. Seuls les utilisateurs avec le rôle `admin` dans la table `profiles` peuvent accéder à ces routes et modifier les données (Row Level Security).

---

## Fonctionnalités Principales

- 🏠 **Catalogue** : Filtrage par type de transaction (vente / location longue / sous-location)
- 📸 **Galerie photos** : Upload direct vers Supabase Storage
- 📰 **Blog SEO** : Articles multilingues avec métadonnées
- 📅 **Demandes de visite** : Formulaire client avec gestion admin
- 🌍 **Multilingue** : Français / Anglais
- 📱 **Mobile-first** : Responsive design complet

---

## Tests

```bash
npm run test          # Exécution unique
npm run test:watch    # Mode watch
```

---

## Déploiement

Le projet est déployé automatiquement sur **Vercel** à chaque push sur `main`.

Les variables d'environnement doivent être configurées dans le dashboard Vercel.

---

## Licence

Propriétaire — Tous droits réservés.

### Commandes IA (admin)

L’onglet **Commandes IA** permet d’enregistrer une des 19 tâches immobilières, son bien (ou sa référence), son mode et des instructions complémentaires ; il conserve le résultat et le statut.

Activation (sur une nouvelle base, appliquer le schéma de base au préalable) :
1. Exécuter `supabase/migrations/20261228_ai_commands.sql` dans le SQL Editor du projet. La migration ajoute uniquement la file privée, ses règles d'accès et son contrôle des transitions.
2. Déployer le code et ouvrir l’onglet avec le compte administrateur qui soumettra les commandes.
3. Connecter un worker autorisé (par exemple le Dot qui vérifie périodiquement l’onglet) et tester une commande de lecture seule. Sans worker, une commande reste en attente : le site ne lance pas un agent à lui seul.

Le worker doit prendre en charge une seule commande en attente à la fois, vérifier le passage à « En cours » avant toute action, puis déposer un résultat ou demander la validation. Une commande déjà traitée n'est jamais relancée automatiquement. Aucun secret de service ni endpoint public n'est nécessaire. Les commandes appartiennent à leur auteur administrateur ; un autre compte ne peut pas les lire. Le mode « Préparer seulement » n'autorise aucune diffusion. Les dépenses, suppressions irréversibles, messages privés et autres actes nécessitant une confirmation restent soumis aux autorisations de l'utilisateur.

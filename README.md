# Landed

**Landed** est une application web pour suivre ses candidatures (stages, alternances,
CDI) : où elles en sont, qui relancer et quand.

*In short: an open-source job application tracker for students, built with Next.js and
Supabase. The interface and documentation are in French.*

![Tableau de bord de Landed : chiffres clés, répartition par statut et entonnoir](docs/captures/dashboard.png)

| Vue tableau | Vue Kanban |
| --- | --- |
| ![Liste des candidatures avec statut et prochaine action](docs/captures/tableau.png) | ![Candidatures rangées en colonnes par statut](docs/captures/kanban.png) |

*Captures réalisées avec des données inventées.*

## Ce que fait Landed

- **Candidatures** : statut, dates, contacts, notes, lien de l'offre, CV utilisé, rangées
  par dossier.
- **Deux vues** : tableau (recherche, filtres, tri) ou Kanban (glisser-déposer).
- **Tableau de bord** : chiffres clés, répartition par statut, entonnoir.
- **CV** : plusieurs versions, chacune associée aux candidatures où elle a servi.
- **Relances** : mises en évidence dans l'application et, en option, rappelées par email
  chaque matin.
- **Gmail** (en option, lecture seule) : les derniers emails échangés avec les contacts
  d'une candidature, et un signalement des nouvelles réponses. Aucun email n'est
  enregistré.
- **Vos données** : chaque utilisateur n'accède qu'aux siennes et peut supprimer son
  compte avec tout son contenu.

L'application est pensée pour un ordinateur ; elle n'est pas encore adaptée au téléphone.

## Installer sa propre version

Il faut [Node.js](https://nodejs.org/) (version 20.9 ou plus récente) et un compte gratuit
[Supabase](https://supabase.com/). Les rappels par email et Gmail sont facultatifs.

### 1. Récupérer le code

```bash
git clone https://github.com/bouch-bouch/Landed.git
cd Landed
npm install
```

### 2. Préparer la base de données

1. Créer un projet sur Supabase.
2. Ouvrir **SQL Editor**, coller tout le contenu de
   [`supabase/installation_complete.sql`](supabase/installation_complete.sql), puis
   cliquer sur **Run**. Ce fichier crée les tables, le stockage des CV et les règles
   d'accès. Il ne s'exécute qu'une fois, sur un projet neuf.

### 3. Renseigner les clés

```bash
cp .env.example .env.local
```

Remplir ensuite les trois premières valeurs de `.env.local` avec celles du projet
Supabase (bouton **Connect**, ou **Settings → API Keys**). Chaque variable est expliquée
dans le fichier.

> `SUPABASE_SERVICE_ROLE_KEY` est une clé **secrète** : elle donne accès à toutes les
> données. Ne la partagez pas et ne la publiez jamais.

### 4. Démarrer

```bash
npm run dev
```

Ouvrir **http://localhost:3000** et créer un compte. Par défaut, Supabase envoie un email
de confirmation : cliquer sur le lien, puis se connecter.

## Mettre en ligne

Le plus simple est [Vercel](https://vercel.com/) :

1. Copier (« fork ») ce dépôt sur son compte GitHub, puis l'importer dans Vercel.
2. Ajouter les variables de `.env.local` dans **Settings → Environment Variables**.
3. Dans Supabase, **Authentication → URL Configuration**, mettre l'adresse du site en
   ligne comme **Site URL**.
4. Adapter la page [`app/confidentialite/page.tsx`](app/confidentialite/page.tsx) : elle
   nomme l'éditeur du site, son email de contact et la région des serveurs.

N'importe qui peut créer un compte sur votre site, sans voir vos données. Pour en rester
le seul utilisateur, créez d'abord votre compte, puis désactivez les inscriptions dans
Supabase (**Authentication → Sign In / Providers**).

## Options

### Rappels de relance par email

1. Créer une clé sur [Resend](https://resend.com/) et la mettre dans `RESEND_API_KEY`.
2. Choisir une longue valeur au hasard pour `CRON_SECRET`.

Sur Vercel, l'envoi a lieu chaque jour vers 7 h UTC (réglage dans `vercel.json`). Sans
nom de domaine vérifié, Resend n'envoie qu'à l'adresse de son propre compte ;
l'expéditeur se change dans `app/api/cron/relances/route.ts`.

### Connexion Gmail

1. Dans [Google Cloud](https://console.cloud.google.com/), créer un projet et activer la
   **Gmail API**.
2. Configurer l'écran d'accord OAuth avec la seule permission `gmail.readonly`.
3. Créer un identifiant OAuth de type **Application Web**, avec ces adresses de retour :
   - `http://localhost:3000/api/gmail/callback`
   - `https://votre-site/api/gmail/callback`
4. Renseigner `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_TOKEN_KEY` et, en ligne,
   `APP_URL`.

Tant que l'application Google est en mode « Testing », l'accès expire au bout de 7 jours.
Une fois publiée sans validation par Google, elle affiche un avertissement et reste
limitée à 100 utilisateurs.

## Comprendre le code

Le code est commenté en français.

```
app/            Pages et routes serveur (Next.js, App Router)
components/     Composants d'interface
lib/            Accès aux données, calculs, Gmail
supabase/       Structure de la base de données
```

Technologies : [Next.js](https://nextjs.org/), TypeScript,
[Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/),
[Supabase](https://supabase.com/).

Avant de proposer une modification : `npm run lint` et `npm run build` doivent passer.

## Signaler un problème

Ouvrir une *issue* sur GitHub. Pour une faille de sécurité, écrire plutôt à l'adresse
indiquée sur la page Confidentialité, sans la rendre publique.

## Licence

[MIT](LICENSE)

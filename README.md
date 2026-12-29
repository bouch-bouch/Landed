# Landed

**Landed** est une application web pour suivre ses candidatures (stages, alternances,
CDI) : où elles en sont, qui relancer et quand.

*In short: an open-source job application tracker for students, built with Next.js and
Supabase. The interface and documentation are in French.*

![Tableau de bord de Landed : chiffres clés, bilan de la semaine, répartition par statut et entonnoir](docs/captures/dashboard.png)

| Vue tableau | Vue Kanban |
| --- | --- |
| ![Liste des candidatures avec statut et prochaine action](docs/captures/tableau.png) | ![Candidatures rangées en colonnes par statut](docs/captures/kanban.png) |

*Captures réalisées avec des données inventées.*

## Ce que fait Landed

- **Candidatures** : statut, dates, contacts, notes, lien de l'offre, CV utilisé, rangées
  par dossier.
- **Deux vues** : tableau (recherche, filtres, tri) ou Kanban (glisser-déposer).
- **Tableau de bord** : chiffres clés, bilan de la semaine (ce qui avance, ce qui est à
  faire, ce qui dort), entonnoir, et réponses obtenues par source et par CV.
- **Messages** : modèles de relance, de remerciement ou de prise de contact, déjà remplis
  avec la candidature. Landed ne les envoie pas : on les relit et on les envoie soi-même.
- **Import et export** : reprendre un tableau Excel ou CSV existant, et repartir avec ses
  données quand on veut.
- **CV** : plusieurs versions, chacune associée aux candidatures où elle a servi.
- **Agenda** : entretiens (visio, téléphone, sur place) et relances à venir, avec un lien
  pour les afficher dans Google Agenda, Apple Calendrier ou Outlook.
- **Relances** : mises en évidence dans l'application et, en option, rappelées par email
  chaque matin, comme les entretiens du jour et du lendemain.
- **Gmail** (en option, lecture seule) : les derniers emails échangés avec les contacts
  d'une candidature, et un signalement des nouvelles réponses. Aucun email n'est
  enregistré.
- **Vos données** : chaque utilisateur n'accède qu'aux siennes et peut supprimer son
  compte avec tout son contenu.

L'application s'utilise sur ordinateur comme sur téléphone, dans le navigateur, en français
ou en anglais (bouton à drapeaux en haut de page).

*Landed is a job application tracker for students, available in French and English.*

## Installer sa propre version

Il faut [Git](https://git-scm.com/), [Node.js](https://nodejs.org/) (version LTS actuelle,
22.13 au minimum) et un compte gratuit [Supabase](https://supabase.com/). Les rappels par
email et Gmail sont facultatifs.

### 1. Récupérer le code

```bash
git clone https://github.com/bouch-bouch/Landed.git
cd Landed
npm ci
```

### 2. Préparer la base de données

1. Créer un projet sur Supabase.
2. Ouvrir **SQL Editor**, coller tout le contenu de
   [`supabase/installation_complete.sql`](supabase/installation_complete.sql), puis
   cliquer sur **Run**. Ce fichier crée les tables, le stockage des CV et les règles
   d'accès. Il ne s'exécute qu'une fois, sur un projet neuf. (Relancé par erreur, il
   affiche « already exists » et ne modifie rien.)

### 3. Renseigner les clés

Copier le fichier `.env.example` et nommer la copie `.env.local` :

```bash
cp .env.example .env.local
```

(Dans l'invite de commandes Windows : `copy .env.example .env.local`.)

Remplir ensuite ses trois premières valeurs avec celles du projet Supabase : l'adresse et
la clé publique (« publishable ») sont derrière le bouton **Connect**, la clé secrète
(« secret ») dans **Settings → API Keys**. Chaque variable est expliquée dans le fichier.

> `SUPABASE_SERVICE_ROLE_KEY` est une clé **secrète** : elle donne accès à toutes les
> données. Ne la partagez pas et ne la publiez jamais.

### 4. Démarrer

```bash
npm run dev
```

Ouvrir **http://localhost:3000** et créer un compte **avec la même adresse email que votre
compte Supabase** : par défaut, Supabase n'envoie l'email de confirmation qu'à celle-ci
(2 emails par heure au maximum). Cliquer sur le lien reçu, puis se connecter. Pour utiliser
une autre adresse, désactiver **Confirm email** dans **Authentication → Sign In /
Providers → Email** (seulement si les inscriptions sont ensuite fermées, voir plus bas).

## Mettre en ligne

Le plus simple est [Vercel](https://vercel.com/) :

1. Copier (« fork ») ce dépôt sur son compte GitHub, puis l'importer dans Vercel. **Avant
   de cliquer sur Deploy**, ouvrir **Environment Variables** et y mettre les variables
   remplies de `.env.local` : sans elles, le site affiche une erreur.
2. Pour toute variable ajoutée ou modifiée ensuite (**Settings → Environment Variables**),
   relancer un déploiement (**Deployments → … → Redeploy**).
3. Dans Supabase, **Authentication → URL Configuration**, mettre l'adresse du site en
   ligne comme **Site URL**.
4. Adapter la page [`app/confidentialite/page.tsx`](app/confidentialite/page.tsx) : elle
   nomme l'éditeur du site, son email de contact et la région des serveurs.

Pour rester le seul utilisateur, créer son compte, puis désactiver **Allow new users to
sign up** dans Supabase (**Authentication → Sign In / Providers**). Pour ouvrir le site à
d'autres, configurer dans Supabase un service d'envoi d'emails (« custom SMTP »). Personne
ne voit les données des autres dans aucun des deux cas.

### Emails du compte (confirmation, mot de passe oublié)

Dans Supabase, **Authentication → Emails** :

1. **SMTP Settings** : activer un service d'envoi (par exemple Resend). Sans lui, seuls les
   membres de votre organisation Supabase reçoivent les emails.
2. **Templates → Reset password** : remplacer l'adresse du lien par
   `{{ .SiteURL }}/nouveau-mot-de-passe?token_hash={{ .TokenHash }}&type=recovery`.
   Sans cela, le lien ne marche que dans le navigateur où la demande a été faite.

Un projet Supabase gratuit est mis en pause après 7 jours presque sans activité ; il se
relance depuis son tableau de bord (**Resume project**).

## Options

### Rappels de relance par email

1. Créer une clé sur [Resend](https://resend.com/) et la mettre dans `RESEND_API_KEY`.
2. Choisir une longue valeur au hasard pour `CRON_SECRET`.
3. Ajouter ces deux variables dans Vercel et relancer un déploiement.

L'envoi a lieu chaque jour entre 7 h et 8 h UTC (réglage dans `vercel.json`). Sans
nom de domaine vérifié, Resend n'envoie qu'à l'adresse de son propre compte. Une fois le
domaine vérifié, renseigner l'expéditeur dans `EMAIL_EXPEDITEUR` et l'adresse du site dans
`APP_URL`.

### Connexion Gmail

1. Dans [Google Cloud](https://console.cloud.google.com/), créer un projet et activer la
   **Gmail API**.
2. Dans **Google Auth Platform**, choisir le type **External** (**Audience**), ajouter son
   adresse Gmail dans **Test users**, puis la seule permission `gmail.readonly` dans **Data
   Access**.
3. Créer un identifiant OAuth de type **Application Web**, avec ces adresses de retour :
   - `http://localhost:3000/api/gmail/callback`
   - `https://votre-site/api/gmail/callback`
4. Renseigner `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_TOKEN_KEY` et, en ligne,
   `APP_URL`.

Tant que l'application Google est en mode « Testing », l'accès expire au bout de 7 jours.
Une fois publiée sans validation par Google, elle affiche un avertissement et reste
limitée à 100 utilisateurs au total.

### Connecter son IA (Claude, ChatGPT…)

Rien à configurer : la section **Votre IA** du Profil apparaît dès que la base est à jour
(`supabase/migration_ia.sql`, déjà inclus dans une installation neuve). Chacun y crée un
lien personnel à coller dans son IA, qui peut alors lire et, si on l'autorise, compléter
ses candidatures. Elle ne peut rien supprimer. L'IA doit pouvoir joindre le site : cela ne
fonctionne donc pas avec `localhost`.

Les consignes envoyées à l'IA sont dans [`lib/ia/consignes.ts`](lib/ia/consignes.ts).

## Comprendre le code

Le code est commenté en français. Les textes de l'interface y sont écrits en français ; leur
traduction anglaise se trouve dans `lib/i18n/en.ts`.

```
app/            Pages et routes serveur (Next.js, App Router)
components/     Composants d'interface
lib/            Accès aux données, calculs, Gmail
supabase/       Structure de la base de données
tests/          Tests automatiques des calculs et de la traduction
```

Technologies : [Next.js](https://nextjs.org/), TypeScript,
[Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/),
[Supabase](https://supabase.com/).

Avant de proposer une modification : `npm run lint`, `npm test` et `npm run build` doivent
passer.

## Signaler un problème

Ouvrir une *issue* sur GitHub. Pour une faille de sécurité, écrire plutôt à l'adresse
indiquée en bas de [cette page](https://getlanded.fr/confidentialite), sans la
rendre publique.

## Licence

[MIT](LICENSE)

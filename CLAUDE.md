# CLAUDE.md — Mémoire du projet « Landed »

Ce fichier sert de mémoire de projet pour les sessions de travail avec Claude Code.
À lire au début de chaque session.

## But du projet

**Landed** est une application web de **suivi de candidatures** (stages, alternances, CDI).
C'est un projet personnel, destiné à devenir **open source** (licence MIT).
L'objectif : centraliser ses candidatures, leur statut et les prochaines actions à mener.

## Travailler avec moi (important)

- Explique chaque étape **simplement**, en français, sans jargon inutile.
- **Ne fais jamais d'action destructive sans me demander d'abord** (suppression de fichiers,
  réécriture massive, commandes risquées, `git reset --hard`, force push, etc.).
- En cas de doute, propose et attends ma validation.

## Mode de collaboration (à respecter à chaque session)
- Présente les changements par leur effet pour l'utilisateur, pas par le détail du code.
- Workflow : les décisions de design/architecture sont validées en amont ; Alexandre te transmet ensuite des prompts ciblés. Concentre-toi sur la tâche demandée.
- Ne fais JAMAIS d'action destructive (supprimer des données/fichiers, réinitialiser) sans demander confirmation d'abord.
- Ne touche pas à l'authentification ni à la config Supabase sans demande explicite.
- Changements de schéma Supabase : ne lance pas le SQL toi-même — génère-le et donne-le à part, à coller dans Supabase (SQL Editor). Indique clairement quoi coller.
- Charte graphique : crème/blanc + noir + orange, Fraunces pour les titres, Inter pour le corps, rendu soigné et non « généré par IA ». À respecter systématiquement.
- Code commenté en français.
- Déploiement (Vercel auto-déploie à chaque push) : Claude peut faire le `git push` lui-même, mais
  UNIQUEMENT après le feu vert explicite d'Alexandre, même pour un petit changement. Sans feu vert :
  commit en local, puis attendre qu'il teste et valide.
- À la fin de chaque tâche significative, mets à jour CLAUDE.md.

## Stack technique

- **Next.js** (App Router) + **TypeScript**
- **Tailwind CSS** (version 4 — la configuration se fait dans `app/globals.css`, il n'y a
  pas de fichier `tailwind.config.js`)
- **shadcn/ui** pour les composants d'interface
- **lucide-react** pour les icônes
- **Supabase** (base de données PostgreSQL + authentification email/mot de passe), via
  `@supabase/supabase-js` et `@supabase/ssr`.

**Variables d'environnement** (fichier `.env.local` à la racine, **non versionné**) :

```
NEXT_PUBLIC_SUPABASE_URL=...        # URL du projet Supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=...   # Clé PUBLIQUE uniquement (jamais de clé secrète)
```

Sur une nouvelle machine, il faut recréer ce `.env.local` : il n'est pas sur
GitHub. Modèle à remplir : `.env.example`. Base de données : `supabase/`.

## Charte graphique

Toutes les couleurs sont définies dans `app/globals.css` (bloc `:root`).

| Usage                         | Couleur   | Code      |
| ----------------------------- | --------- | --------- |
| Fond de page                  | Crème     | `#FAF9F5` |
| Cartes / surfaces             | Blanc     | `#FFFFFF` |
| Texte principal               | Presque noir | `#1A1A1A` |
| Accent (boutons, liens actifs)| Orange    | `#D97706` |
| Statut — succès               | Vert      | `#16A34A` |
| Statut — info                 | Bleu      | `#2563EB` |
| Statut — en attente           | Ambre     | `#F59E0B` |
| Statut — refus/erreur         | Rouge     | `#DC2626` |

**Typographie :**

- Titres : **Fraunces** (serif), via Google Fonts.
- Corps de texte : **Inter** (sans-serif).

**Style :** sobre et éditorial, **généreux en espace blanc**.
**À éviter absolument :** les dégradés et le look « template IA ».

## Conventions de code

- **Commentaires en français.**
- Code clair et lisible avant tout.
- Organisation des dossiers :
  - `app/` — les pages (App Router de Next.js).
  - `components/` — composants réutilisables.
    - `components/ui/` — composants shadcn/ui (générés, à ne pas trop modifier à la main).
    - `components/layout/` — mise en page (barre latérale, en-têtes, etc.).
  - `lib/` — code utilitaire et configuration (ex : `navigation.ts`, `utils.ts`).
- Pages existantes : `/` (Dashboard), `/candidatures`, `/agenda`, `/profil`, `/login`, `/signup`,
  `/mot-de-passe-oublie`, `/nouveau-mot-de-passe` et `/confidentialite`.

## Avancement

**Phase 0 (mise en place) terminée.**

**Phase 1 (app utilisable, données en local) terminée.** Réalisé :

1. **Modèle de données** d'une candidature → `lib/candidatures/types.ts` (champs, listes de
   choix, couleurs et regroupements de statuts).
2. **Sauvegarde locale** dans le navigateur (localStorage) → `lib/candidatures/storage.ts` ;
   état partagé entre les pages via `lib/candidatures/store.tsx` (hook `useCandidatures`).
3. **Tableau** des candidatures avec pastille de statut colorée, clic sur une ligne pour
   modifier, et suppression avec confirmation → `components/candidatures/`.
4. **Formulaire** d'ajout / de modification (dialog shadcn) avec validation des champs
   obligatoires (entreprise, poste).
5. **Dashboard** branché sur les vraies données (Total, En cours, Entretiens, Réponses reçues).

**Phase 2 (Supabase + authentification) terminée.** Réalisé :

1. **Clients Supabase** → `lib/supabase/client.ts` (navigateur) et `server.ts` (serveur),
   clé publique uniquement.
2. **Authentification** email/mot de passe → pages `/login` et `/signup`
   (`app/(auth)/`), formulaire commun `components/auth/auth-form.tsx`.
3. **Protection des pages** → `proxy.ts` + `lib/supabase/middleware.ts` (non connecté →
   `/login`). Bouton de déconnexion + email affichés en bas de la barre latérale.
4. **Base de données** → table `candidatures` avec `user_id` et **RLS** (chacun ne voit que
   ses données). Schéma dans `supabase/schema.sql`.
5. **Migration des données** → `lib/candidatures/db.ts` remplace l'ancien `storage.ts` ;
   `store.tsx` utilise Supabase en gardant la même interface qu'en Phase 1.

**Organisation des routes** : zone connectée `app/(app)/` (barre latérale) et zone publique
`app/(auth)/` (login/signup). Les URLs ne changent pas (`/`, `/candidatures`, `/login`,
`/signup`).

**Phase 3 (dossiers / catégories) terminée.** Réalisé :

1. **Modèle Dossier** → `lib/dossiers/types.ts` (id, nom).
2. **Accès base** → `lib/dossiers/db.ts` (lister / insérer / renommer / supprimer).
3. **Magasin partagé** → `lib/dossiers/store.tsx` (hook `useDossiers`), branché dans
   `app/(app)/layout.tsx` au-dessus de `CandidaturesProvider`.
4. **Base de données** → table `dossiers` (avec RLS) + colonne `dossier_id` ajoutée à
   `candidatures` (`ON DELETE SET NULL` → supprimer un dossier ne supprime jamais les
   candidatures, elles repassent « non classées »). Migration dans
   `supabase/migration_dossiers.sql`.
5. **Navigation par dossier dans la barre latérale** (façon « projets » de Claude) →
   `components/layout/sidebar.tsx`. Sous les onglets Dashboard/Candidatures, une section
   « Dossiers » avec : un bouton « + » pour créer un dossier en place, une entrée
   « Tous » (inclut les candidatures sans dossier), puis un lien par dossier. Sur chaque
   dossier, un menu « … » discret (au survol) permet de renommer (édition en place) ou
   supprimer (avec confirmation).
6. **Filtrage piloté par l'URL** : `/candidatures` (tous, sans filtre),
   `/candidatures?dossier=<uuid>` (un dossier précis). La vue
   `components/candidatures/candidatures-view.tsx` lit ce paramètre, adapte son titre et
   filtre le tableau ; nouvelle colonne « Dossier » (affiche « — » si la candidature
   n'est pas rangée).
7. **Champ « Dossier »** dans le formulaire de candidature, avec **création à la volée**
   (un bouton « + Nouveau » bascule un mini-champ ; le dossier créé est automatiquement
   sélectionné) → `components/candidatures/candidature-form-dialog.tsx`.
8. **Composant utilitaire** `components/ui/dropdown-menu.tsx` (petit menu Radix, ajouté
   pour le menu « … » des dossiers ; réutilisable ailleurs).

**Phase 4 (suppression en masse) terminée.** Réalisé :

1. **Composant `Checkbox`** → `components/ui/checkbox.tsx` (Radix UI, gère les trois
   états : non cochée / cochée / indéterminée — ce dernier sert à l'en-tête quand seules
   quelques lignes sont cochées).
2. **Suppression en lot côté base** → `lib/candidatures/db.ts` (`supprimerCandidatures(ids)`,
   un seul appel `delete().in("id", …)`) + exposée via `supprimerPlusieurs` dans
   `lib/candidatures/store.tsx`.
3. **UI dans le tableau** → `components/candidatures/candidatures-view.tsx` : une colonne
   case à cocher au début, une case « tout sélectionner » dans l'en-tête (limitée aux
   candidatures **actuellement affichées**, donc respecte le filtre par dossier).
4. **Barre d'action** qui apparaît dès qu'au moins une ligne est cochée : compteur,
   bouton « Annuler la sélection », bouton rouge « Supprimer la sélection (N) ».
5. **Confirmation explicite** avant suppression (AlertDialog), avec rappel du nombre exact
   et du caractère irréversible.
6. **Sécurités** : la sélection est remise à zéro à chaque changement de dossier ; seules
   les candidatures actuellement visibles sont comptées et supprimées (impossible de
   supprimer accidentellement des candidatures d'un autre dossier).

**Phase 5 (vue Kanban) terminée.** Réalisé :

1. **Refactor de la vue Candidatures** : `components/candidatures/candidatures-view.tsx`
   devient un orchestrateur (état partagé : formulaire, sélection, dialogues). La vue
   liste est extraite dans `components/candidatures/tableau-view.tsx` (props-driven,
   rendu strictement identique à avant), et la nouvelle vue est dans
   `components/candidatures/kanban-view.tsx`.
2. **Sélecteur Tableau / Kanban** dans l'en-tête de la page, piloté par l'URL
   (`?vue=kanban`). Le filtre dossier est préservé en changeant de vue (URLs propres,
   bookmarkables).
3. **Board Kanban** : une colonne par statut (ordre des `STATUTS`), pastille de couleur
   selon la charte, compteur de cartes par colonne, défilement horizontal pour les 11
   colonnes. Chaque carte affiche l'entreprise, le poste, le dossier (si défini) et la
   prochaine action ; bande colorée à gauche selon le statut.
4. **Glisser-déposer** via **`@dnd-kit/core`** (nouvelle dépendance) : déplacer une
   carte d'une colonne à une autre met à jour le statut de la candidature dans Supabase
   (via `modifier` du store) — changement reflété aussi dans la vue Tableau. Sensor
   avec `distance: 8` : un simple clic ouvre toujours le formulaire d'édition, seul un
   vrai mouvement déclenche le drag. `DragOverlay` pour un retour visuel net.
5. **Respect du filtre dossier** : le board affiche les mêmes candidatures que celles
   visibles dans la vue Tableau (filtre `?dossier=<uuid>` appliqué en amont).

**Phase 6 (simplification des statuts + affinage Kanban) terminée.** Réalisé :

1. **Liste des statuts simplifiée** (8 au lieu de 11) — source unique dans
   `lib/candidatures/types.ts` :
   `À postuler · Postulé · Relancé · Entretien · Offre reçue · Accepté · Refusé · Abandonné`.
   Les anciens « Entretien RH », « Entretien technique », « Entretien final » et
   « Étude de cas » sont fusionnés en un seul « Entretien » (ton « attention » / ambre).
2. **Pas de SQL nécessaire** : la colonne `statut` n'a aucune contrainte (`text` libre).
   Les anciennes valeurs en base sont remappées **à la lecture** par `remapperStatut()`
   dans `lib/candidatures/db.ts`. Quand l'utilisateur sauvegarde une vieille candidature,
   la nouvelle valeur est réécrite en base si le statut a changé.
3. **Filet de sécurité** : `remapperStatut()` défaut à « À postuler » si jamais une valeur
   totalement inconnue traînait en base, pour qu'aucune candidature ne disparaisse de
   l'affichage / des colonnes Kanban.
4. **Kanban** : colonnes resserrées à **280px** (au lieu de 256px), `overscroll-x-contain`
   sur le board pour que le scroll horizontal ne déborde pas sur la page.

**Phase 7 (recherche, filtres, tri + mise en évidence des relances) terminée.**
Réalisé :

1. **Logique centralisée** → `lib/candidatures/filtres.ts` (sans JSX, facile à
   relire) : date du jour locale (`dateDuJourISO`), état d'une relance
   (`etatRelance` / `etatRelanceCandidature` : `retard` / `aujourdhui` /
   `avenir` / `aucune`), normalisation de texte sans accents
   (`normaliserTexte`), prédicat de recherche (`correspondRecherche`) et tri
   (`trierCandidatures`).
2. **Recherche** (vue Tableau) : barre au-dessus du tableau, filtre **en direct**
   sur l'entreprise ET le poste, **insensible à la casse et aux accents**
   (« credit » trouve « Crédit »). Croix pour effacer.
3. **Filtres** (vue Tableau) :
   - **par statut, en multi-sélection** (petit menu déroulant à cocher, compteur,
     « Effacer les filtres ») ;
   - raccourci **« Relances à faire »** : ne montre que les candidatures dont la
     date de relance est aujourd'hui ou passée (avec compteur) ;
   - le filtre **par dossier** (barre latérale) n'est pas touché et se combine.
4. **Tri** (vue Tableau) : par **date de candidature, entreprise (A→Z), date de
   relance, statut**, avec bascule **croissant / décroissant**. « Par défaut
   (plus récentes) » remet l'ordre d'origine. Les candidatures **sans date**
   sont toujours rejetées en fin de liste.
5. **Date de relance = champ existant réutilisé** : on s'appuie sur
   `dateProchaineAction` (colonne `date_prochaine_action`, déjà en base) — **aucun
   SQL / aucune migration**.
6. **Mise en évidence des relances** (Tableau ET Kanban), via le composant
   réutilisable `components/candidatures/relance-badge.tsx` :
   - **en retard** (date passée) : pastille rouge « En retard » + barre rouge à
     gauche de la ligne / carte ;
   - **aujourd'hui** : pastille orange « Aujourd'hui » + barre orange ;
   - **à venir / aucune** : neutre.
   Nouvelle colonne **« Relance »** dans le tableau ; pastille sous la prochaine
   action sur les cartes Kanban.
7. **Candidatures terminées ignorées** : pour un statut **Accepté / Refusé /
   Abandonné** (liste `STATUTS_TERMINES`), aucune relance n'est suivie — pas de
   mise en évidence, exclue du compteur et du filtre « Relances à faire ». Règle
   centralisée dans `etatRelanceCandidature`.
8. **Découpage** : la barre d'outils est isolée dans
   `components/candidatures/barre-outils-candidatures.tsx` (composant « piloté »,
   sans état propre) ; l'orchestrateur `candidatures-view.tsx` tient l'état
   (recherche, filtres, tri) et calcule deux listes : `candidaturesAffichees`
   (filtre dossier seul → Kanban) et `candidaturesTableau` (+ recherche/filtres/
   tri → Tableau).
9. **Sécurité de la sélection** : la sélection multiple et la suppression en masse
   ne portent que sur les lignes **réellement visibles** dans le tableau (après
   recherche/filtres) — impossible de supprimer une candidature masquée. Au
   passage, le reset de sélection au changement de dossier passe d'un `useEffect`
   au pattern React « ajustement d'état pendant le rendu ».

**Phase 8 (Dashboard = vraie vue de pilotage) terminée.** Aucun SQL. Réalisé :

1. **Calcul des stats centralisé** → `lib/candidatures/stats.ts`
   (`calculerStats`, pur, sans JSX) : indicateurs clés, répartition par statut
   et niveaux de l'entonnoir, en une seule passe sur la liste.
2. **Chiffres clés** → `components/dashboard/chiffres-cles.tsx` : 5 cartes —
   Total, En cours (ni Refusé ni Abandonné), Entretiens (statut Entretien),
   Offres (Offre reçue + Accepté), Relances à faire (date de relance aujourd'hui
   ou passée). La carte « Relances » prend un accent orange si > 0. Les relances
   réutilisent `relanceAFaire` (Phase 7) et **ignorent les candidatures
   terminées**.
3. **Répartition par statut** → `components/dashboard/repartition-statuts.tsx` :
   une barre horizontale par statut (les 8), à la couleur du statut, avec
   compteur. Barres CSS simples (aucune librairie de graphiques).
4. **Entonnoir du pipeline** → `components/dashboard/entonnoir-pipeline.tsx` :
   niveaux cumulatifs déduits du statut actuel — Postulé + ({Postulé, Relancé,
   Entretien, Offre reçue, Accepté}) → Entretien + ({Entretien, Offre reçue,
   Accepté}) → Offre + ({Offre reçue, Accepté}) → Accepté. Taux de conversion
   affiché entre étapes. Refusé / Abandonné présentés à part comme « sorties ».
   Mention discrète « Basé sur le statut actuel » (on ne stocke pas l'historique).
5. **Périmètre par dossier** → `components/dashboard/selecteur-dossier.tsx` :
   sélecteur en haut de page, piloté par l'URL (`/?dossier=<uuid>`, comme la page
   Candidatures — partageable/bookmarkable). La barre latérale (spécifique à
   `/candidatures`) n'est pas touchée.
6. **Orchestrateur** → `components/candidatures/dashboard-view.tsx` réécrit : lit
   le filtre dossier, calcule les stats du périmètre, gère l'état vide (aucune
   candidature, ou dossier vide) et dispose les blocs (chiffres en haut ;
   répartition + entonnoir côte à côte sur grand écran).

**Phase 9 (rappels de relance par email) terminée.** Aucun SQL, aucune
modification de base. Réalisé :

1. **Librairie** : ajout du paquet `resend` (envoi d'emails transactionnels).
2. **Route serveur** → `app/api/cron/relances/route.ts` (Route Handler GET,
   `dynamic = "force-dynamic"`). Logique :
   - client Supabase « admin » créé avec la **clé service role**
     (`SUPABASE_SERVICE_ROLE_KEY`) → contourne la RLS, voit les candidatures de
     **tous** les utilisateurs ;
   - sélectionne les relances **dues** : `date_prochaine_action` non nulle et
     ≤ aujourd'hui (`dateDuJourISO`), puis exclut en JS les statuts terminés
     (`STATUTS_TERMINES` : Accepté / Refusé / Abandonné) — mêmes critères que le
     filtre « Relances à faire » de la Phase 7 ;
   - regroupe **par utilisateur**, récupère l'email via
     `supabase.auth.admin.getUserById` ;
   - envoie **un seul email récap** par utilisateur ayant au moins une relance
     (rien si aucune), via Resend, `from: "Landed <onboarding@resend.dev>"`,
     template HTML sobre à la charte (crème/blanc/noir/orange) listant
     Entreprise — Poste — Date de relance — Action + bouton « Ouvrir Landed »
     (lien construit depuis l'origine de la requête) ;
   - **robuste** : un échec d'envoi est loggué et n'interrompt pas les autres ;
     cas vides gérés ; renvoie un JSON court
     (`relancesTrouvees`, `utilisateursConcernes`, `emailsEnvoyes`).
3. **Sécurité de la route** : en **production**, exige l'en-tête
   `Authorization: Bearer <CRON_SECRET>` (sinon 401) — Vercel Cron l'envoie
   automatiquement. En **développement**, déclenchement autorisé **sans token**
   (test en ouvrant `http://localhost:3000/api/cron/relances`).
4. **Aucune colonne « déjà notifié »** pour l'instant : récap quotidien simple,
   à affiner plus tard.
5. **Middleware** → `lib/supabase/middleware.ts` : les routes `/api/cron…` sont
   laissées passer sans session (sinon redirigées vers `/login`). Elles
   assurent leur propre sécurité (le `CRON_SECRET` ci-dessus).
6. **Déclencheur quotidien** → `vercel.json` (nouveau) : tâche planifiée
   appelant `/api/cron/relances` une fois par jour, `schedule: "0 7 * * *"`
   (7h UTC ≈ 9h Paris ; plan gratuit Vercel = une exécution/jour, en UTC).
7. **Nouvelles variables d'environnement** (à mettre dans `.env.local` en local
   et dans Vercel en production, **jamais** en dur, **jamais** préfixées
   `NEXT_PUBLIC_` pour les secrètes) : `RESEND_API_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY` (clé secrète Supabase : Settings → API Keys),
   `CRON_SECRET`.

> Expéditeur en ligne : `rappels@getlanded.fr` (domaine vérifié dans Resend, donc
> tous les utilisateurs reçoivent leurs rappels). Sans `EMAIL_EXPEDITEUR`, on
> retombe sur `onboarding@resend.dev`, qui n'écrit qu'au titulaire du compte Resend.

**Phase 10 (espace Profil + stockage des CV) terminée.** Réalisé :

1. **SQL séparé** (exécuté à la main dans Supabase) →
   `supabase/migration_cv.sql` :
   - bucket de stockage **privé** « cv » (`public = false`) ;
   - table **`cvs`** (`id`, `user_id`, `label`, `file_name`, `storage_path`,
     `file_size`, `mime_type`, `is_primary`, `created_at`) ;
   - **RLS** sur `cvs` (chacun ne voit/gère que ses lignes) ;
   - **policies Storage** sur le bucket « cv » basées sur la convention de
     chemin « {user_id}/{fichier} » (`(storage.foldername(name))[1] =
     auth.uid()::text`) : lecture / envoi / mise à jour / suppression limitées
     à ses propres fichiers.
2. **Modèle & contraintes** → `lib/cvs/types.ts` : type `Cv` ; formats
   autorisés **PDF / DOC / DOCX**, taille max **5 Mo** (constantes partagées).
3. **Accès base + Storage** → `lib/cvs/db.ts` : `validerFichier` (format +
   taille), `listerCvs`, `uploaderCv` (envoi du fichier sous
   « {user_id}/{uuid}.{ext} » puis insertion de la ligne ; rollback du fichier
   si l'insertion échoue), `genererLienTelechargement` (lien **signé**
   temporaire car bucket privé, avec nom d'origine), `supprimerCv` (fichier
   **et** ligne), `definirCvPrincipal`. Un seul CV `is_primary` à la fois.
4. **Navigation** → entrée **« Profil »** ajoutée dans `lib/navigation.ts`
   (icône `User`).
5. **Page** → `app/(app)/profil/page.tsx` + composant
   `components/profil/profil-view.tsx` (état local, pas de provider global) :
   - **aucun CV** → zone d'envoi (glisser-déposer ou bouton) ; le 1er CV
     devient `is_primary` ;
   - **un CV** → carte « Mon CV » (nom, date, taille) + **Télécharger /
     Remplacer / Supprimer** ;
   - lien discret **« + Ajouter une autre version »** (libellé optionnel,
     ex. « PE ») ; versions secondaires listées, promouvables en principal ;
   - validation avant envoi (message clair), confirmation avant suppression,
     états vides/chargement/erreurs gérés. Charte respectée.
6. **Aucune modification de l'authentification.**

**Phase 11 (associer un CV à une candidature) terminée.** Réalisé :

1. **SQL séparé** (exécuté à la main dans Supabase) →
   `supabase/migration_candidature_cv.sql` : ajoute la colonne **`cv_id`**
   (uuid, nullable) à `candidatures`, référençant `cvs(id)` en
   **`ON DELETE SET NULL`** (supprimer un CV depuis Profil ne casse pas la
   candidature : le lien repasse à null) + index `candidatures_cv_id_idx`.
2. **Modèle** → `lib/candidatures/types.ts` : nouveau champ **`cvId: string |
   null`** sur `Candidature` (et donc `CandidatureSansId`).
3. **Accès base** → `lib/candidatures/db.ts` : mapping `cv_id` ↔ `cvId`
   (lecture + écriture). Aucune autre logique modifiée ; le drag Kanban
   conserve `cvId` via son spread habituel.
4. **Formulaire** → `components/candidatures/candidature-form-dialog.tsx` :
   nouveau menu optionnel **« CV utilisé »** (création ET édition).
   - Liste les CV de l'utilisateur (`listerCvs`), affiche le **libellé** s'il
     existe, sinon le **nom de fichier**.
   - **Présélection** : en création, le CV **principal** (`is_primary`) s'il
     existe ; en édition, le CV déjà associé. Option **« Aucun »** possible.
   - **Aucun CV** → texte discret « Aucun CV — ajoutez-en un dans Profil »
     avec lien vers `/profil` (pas de blocage).
   - **Lien « Télécharger »** à côté du menu quand un CV est sélectionné
     (lien signé temporaire via `genererLienTelechargement`, bucket privé).
   - `cv_id` enregistré à la création comme à la modification.
5. **Affichage** : volontairement **pas de nouvelle colonne** dans le tableau
   des candidatures — l'info vit dans le formulaire / le détail.
6. **Auth non touchée.**

**Phase 12 (ajout rapide depuis un lien) : RETIRÉE.** La fonctionnalité (bouton,
fenêtre « Colle le lien de l'offre », route `app/api/extraire-offre`,
pré-remplissage et bandeau d'info du formulaire) a été supprimée à la demande
d'Alexandre. Ne pas la réintroduire sans demande explicite. Ce qui en reste :

1. **Champ « Lien vers l'offre »** (`lienOffre`, colonne `lien_offre`) dans le
   formulaire, en création et en édition.
2. **Bouton « Voir l'offre »** (icône `ExternalLink`) dans la colonne d'actions
   du tableau, visible uniquement si la candidature a un lien ; ouvre l'URL dans
   un nouvel onglet (`target="_blank"`, `rel="noopener noreferrer"`).
3. **Liste « Source » enrichie** → `lib/candidatures/types.ts` (constante
   `SOURCES`, source unique). Aucun SQL : la colonne `source` est un `text` sans
   contrainte. Si une candidature a une ancienne valeur absente de la liste
   (ex. « Site carrière », « Cooptation »), le formulaire l'ajoute en tête du
   menu pour ne rien perdre.

**Commentaires visibles sur la page Candidatures.** Aucun SQL : on affiche le
champ existant « Notes » (`notes`), 2 lignes maximum puis « … », texte complet
au survol (`title`). Sans commentaire (ou seulement des espaces) : rien n'est
ajouté. Cliquer dessus ouvre la candidature.

1. **Tableau** → `components/candidatures/tableau-view.tsx` : seconde ligne sous
   la candidature, en petit et en gris. Les deux lignes se colorent ensemble au
   survol et partagent l'accent de relance (bordure gauche).
2. **Kanban** → `components/candidatures/kanban-view.tsx` : même principe sur la
   carte, sous la prochaine action.

**Plusieurs contacts par candidature.** Réalisé :

1. **SQL séparé** (exécuté à la main dans Supabase) →
   `supabase/migration_autres_contacts.sql` : colonne **`autres_contacts`**
   (jsonb, liste vide par défaut) sur `candidatures`, au format
   `[{ "nom": "…", "email": "…" }]`.
2. **Contact principal inchangé** : il reste dans `contact_nom` /
   `contact_email`. Seuls les contacts SUPPLÉMENTAIRES vont dans la liste
   (type `Contact`, champ `autresContacts` de `lib/candidatures/types.ts`).
3. **Formulaire** → `components/candidatures/candidature-form-dialog.tsx` :
   bouton « + » (infobulle « Ajouter un contact ») à droite de l'email ; chaque
   ligne ajoutée a une croix pour la retirer. Tout est facultatif et une ligne
   entièrement vide n'est pas enregistrée.
4. **Emails vérifiés par Landed** (`emailValide`), contact principal compris :
   message en français sous la ligne concernée. Les champs sont en
   `inputMode="email"` et non `type="email"`, sinon le navigateur afficherait
   son propre message avant le nôtre.

**On n'enregistre que les champs modifiés.** Aucun SQL. `modifier` (magasin) reçoit
seulement ce qui change : le statut pour le Kanban, `champsModifies` pour le
formulaire (plus les champs d'un essai précédent en échec). **Ne jamais renvoyer toute
la candidature** : cela effacerait ce qui a été changé entre-temps dans un autre onglet,
ou le CV remplacé depuis Profil.

**Échecs visibles (plus d'erreur silencieuse).** Aucun SQL. Réalisé :

1. **Magasin** → `lib/candidatures/store.tsx` : `ajouter`, `modifier`,
   `supprimer` et `supprimerPlusieurs` renvoient une promesse et relancent
   l'erreur en cas d'échec. **Règle : tout appel doit être attendu (`await`)
   dans un `try/catch` qui affiche un message.**
2. **Formulaire** → ne se ferme qu'une fois l'enregistrement confirmé. En cas
   d'échec : message rouge au-dessus des boutons, saisie conservée. Boutons
   bloqués pendant l'attente (évite les doublons). Même message pour le
   téléchargement du CV et la création de dossier à la volée.
3. **Page Candidatures** → bandeau rouge refermable (`erreurAction`) pour le
   glisser-déposer et les suppressions ; la sélection multiple est conservée.
4. **Barre latérale** → court message sous « Dossiers » (créer, renommer,
   supprimer).
5. **Chargement en échec** → `components/candidatures/echec-chargement.tsx`
   (Dashboard et Candidatures) : message + bouton « Réessayer » (relance
   candidatures et dossiers). `chargementEchoue` (magasin) est distinct d'une
   liste vide : ne jamais afficher « Aucune candidature » dans ce cas.
6. **Petit écran** : dans le formulaire, seule la zone de champs rétrécit et
   défile ; le message et les boutons restent visibles.

**CV principal et chargement des CV (bugs corrigés).** Aucun SQL. Réalisé :

1. **Toujours un CV principal à l'écran** → `trouverCvPrincipal` dans
   `lib/cvs/types.ts` : le CV marqué « principal », sinon le plus récent.
   Utilisé par Profil et par le formulaire. Avant, supprimer le principal
   faisait disparaître les autres versions de Profil.
2. **Ordre des étapes** → `lib/cvs/db.ts` : on marque TOUJOURS le nouveau
   principal AVANT de retirer ce statut aux autres (envoi et changement). En cas
   de panne, il peut y en avoir deux un moment, jamais zéro.
3. **Chargement en échec ≠ aucun CV** → Profil (`listeChargee`) et formulaire
   (`etatCvs`) affichent un message et « Réessayer », jamais « Aucun CV » ni la
   zone d'envoi.
4. **« Remplacer »** : message si le nouveau CV est en place mais que l'ancien
   n'a pas pu être supprimé.

**CV utilisé par des candidatures : on prévient avant.** Aucun SQL. Réalisé :

1. **« Remplacer »** (Profil) → si des candidatures utilisent l'ancien CV, une
   fenêtre les nomme et propose « Garder l'ancien » (il passe dans « Autres
   versions », chaque candidature conserve le CV réellement envoyé) ou
   « Remplacer partout » (elles passent au nouveau, puis l'ancien est supprimé).
   Aucune candidature liée : remplacement direct, comme avant.
2. **« Supprimer »** → la confirmation indique les candidatures concernées.
3. **Ordre des étapes** : jamais de suppression de l'ancien CV tant que ses
   candidatures n'ont pas changé de CV. La liste est lue en base
   (`listerCandidaturesUtilisantCv`), pas dans le magasin.
4. Après toute suppression de CV utilisé, `recharger()` du magasin : sinon
   l'enregistrement d'une candidature échouait jusqu'au rechargement de la page.

**Connexion Gmail (lecture seule) et échanges par candidature.** Réalisé :

1. **SQL séparé** (exécuté à la main) → `supabase/migration_gmail.sql` : table
   `gmail_connexions` (une ligne par utilisateur, jeton chiffré). RLS active
   SANS règle et droits retirés au navigateur : seul le serveur y accède, via
   `lib/supabase/admin.ts` (clé service role).
2. **OAuth Google** → `app/api/gmail/` : `connecter` (POST), `callback`,
   `statut`, `deconnecter` (POST uniquement), `echanges`. Permission unique :
   `gmail.readonly`. « State » lié à l'utilisateur, valable 10 min, effacé dès
   le premier retour (`lib/gmail/etat-oauth.ts`).
3. **Jeton** chiffré en AES-256-GCM (`lib/gmail/chiffrement.ts`), lié à
   l'utilisateur. Déconnexion : révocation chez Google PUIS suppression ; si
   Google ne répond pas, le jeton est conservé et un message s'affiche.
4. **Échanges** → `lib/gmail/google.ts` : 10 derniers emails avec les contacts
   ENREGISTRÉS (en-têtes et extrait seulement, jamais le contenu). Adresses
   validées strictement avant la recherche, puis présence exacte revérifiée
   dans les en-têtes. Sa propre adresse est ignorée.
5. **Interface** → `components/profil/connexions.tsx` (Profil) et
   `components/candidatures/echanges-gmail.tsx` (édition d'une candidature,
   chargement indépendant du formulaire).

**Règles à respecter pour Gmail :** lecture seule, aucun email enregistré en
base, en cache ou dans les logs, aucune donnée envoyée à un tiers.

Variables (`.env.local` ET Vercel) : `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`GMAIL_TOKEN_KEY` (32 octets en base64, IDENTIQUE partout car la base est
partagée), `SUPABASE_SERVICE_ROLE_KEY`. Adresses déclarées chez Google :
`localhost:3000` et `APP_URL` (constante `ORIGINES`).

> Limites : application Google en mode « Testing » → accès coupé au bout de
> 7 jours (« Reconnecter Gmail »). Pour ouvrir à d'autres utilisateurs, Google
> exige une validation (permission « restreinte »).

**Pastille « Nouvelle réponse ».** Signale les candidatures dont un contact a
écrit depuis la dernière consultation de leurs échanges. Réalisé :

1. **SQL séparé** (exécuté à la main) → `supabase/migration_echanges_vus.sql` :
   colonne `echanges_vus_le` sur `candidatures` (date du jour par défaut).
   Volontairement ABSENTE de `lib/candidatures/` : le formulaire et le
   glisser-déposer ne doivent jamais l'écraser.
2. **Vérification** → `app/api/gmail/nouvelles/route.ts` : une recherche Gmail
   par groupe de 50 adresses (`dernieresReceptions`, `lib/gmail/google.ts`),
   jamais une par candidature. Ne lit que l'expéditeur et la date, ne modifie
   rien, ne renvoie que des identifiants de candidatures.
3. **Déclenchement** → `components/layout/verification-reponses.tsx` : à
   l'ouverture et au retour sur l'onglet, au plus une fois toutes les 5 minutes
   par navigateur (sauf connexion ou déconnexion de Gmail). Une vérification
   INTERROMPUE (page rechargée avant la réponse) ne compte pas : `enAttente`
   reste vrai et la page suivante la relance. Sans cela, son résultat est perdu
   et la pastille reste absente pendant 5 minutes.
4. **Résultat** → `lib/gmail/nouvelles-reponses.ts` : gardé dans localStorage
   (heure et identifiants de candidatures seulement), effacé à la déconnexion.
5. **Consultation** : la date n'est enregistrée qu'une fois les échanges
   affichés (`marquerConsultee`). En cas d'échec, la pastille reste.
6. **Affichage** → `components/candidatures/nouvelle-reponse-badge.tsx` (Tableau
   et Kanban). Accès expiré : ligne « Reconnecter Gmail » sur la page
   Candidatures. Erreur passagère : rien, nouvel essai plus tard.

**Règle : aucune donnée issue de Gmail ne modifie automatiquement une
candidature (statut compris), hormis `echanges_vus_le`.**

**Page publique « Confidentialité » (`/confidentialite`).** Exigée par Google
pour publier la connexion Gmail. Réalisé :

1. **Page** → `app/confidentialite/page.tsx` : données enregistrées, usage de
   Gmail, services utilisés, suppression, contact. Date de mise à jour en haut
   du fichier (`DATE_MISE_A_JOUR`).
2. **Seule page lisible par tous, connecté ou non** : exception sur l'adresse
   EXACTE dans `lib/supabase/middleware.ts` (`PAGE_CONFIDENTIALITE`). Tout le
   reste demeure protégé.
3. **Liens** : sous la connexion et l'inscription (`app/(auth)/layout.tsx`) et
   dans la section « Connexions » du Profil.
4. **Rappels de relance** : les journaux ne contiennent plus que l'étape et le
   code d'erreur, jamais d'adresse email (`noterErreur` dans
   `app/api/cron/relances/route.ts`).

**Règle : toute évolution de l'usage de Gmail ou des services tiers impose de
mettre à jour `/confidentialite` (texte et date) AVANT la mise en ligne.**

**Bouton « Supprimer mon compte ».** Aucun SQL. Réalisé :

1. **Écran** → `components/profil/suppression-compte.tsx`, en bas de Profil.
   L'email du compte doit être saisi pour activer le bouton.
2. **Route** → `app/api/compte/supprimer/route.ts` (POST) et
   `lib/compte/suppression.ts`. Ordre à conserver : accès Gmail révoqué, TOUS les
   fichiers du dossier de l'utilisateur (même sans ligne dans `cvs`), puis le
   compte ; la base efface le reste (« on delete cascade »).
3. **Google ne répond pas** : la suppression continue et la page de connexion
   invite à retirer l'accès depuis le compte Google. **Fichiers non
   supprimables** : on s'arrête, le compte reste, on peut réessayer.

**Règle : toute nouvelle table liée à un utilisateur doit être en « on delete
cascade », et tout nouveau stockage ajouté à `lib/compte/suppression.ts`.**

**Préparation à l'open source.** Réalisé :

1. **Installation** → `README.md`, `.env.example` (sans aucune valeur) et
   `supabase/installation_complete.sql` (projet neuf uniquement). **Toute nouvelle
   migration doit aussi être ajoutée à ce fichier**, avec un `grant` explicite :
   depuis 2026, Supabase n'ouvre plus les nouvelles tables automatiquement.
2. **Licence MIT** (`LICENSE`).
3. **Adresse du site** → `APP_URL` (facultatif), lue par `lib/adresse.ts` : adresse
   déclarée chez Google et liens des rappels. Sans elle, `landed-puce.vercel.app`.
   Une fois `APP_URL` changée, les pages de l'ancienne adresse redirigent vers la
   nouvelle (`next.config.ts`). **Ne jamais rediriger `/api`, ni dans le code ni
   dans Vercel (Domains)** : la tâche quotidienne ne suit pas les redirections et
   les liens d'agenda déjà copiés doivent répondre. Expéditeur des rappels :
   `EMAIL_EXPEDITEUR`.
   **En ligne depuis le 28/12/2026 : `https://getlanded.fr`** (acheté chez OVH, à
   renouveler avant le 28/12/2027). Zone DNS chez OVH : site → Vercel ; `send`,
   `rsend`, `resend._domainkey` et `_dmarc` → Resend. `www` renvoie vers
   `getlanded.fr`. Adresse aussi déclarée chez Google (retour Gmail, écran de
   consentement) et dans Supabase (Site URL).
4. **Limites du stockage** → `supabase/migration_limites_cv.sql` (à exécuter à la
   main) : 5 Mo et formats PDF/DOC/DOCX imposés par Supabase lui-même.
5. **En-têtes de sécurité** → `next.config.ts` (Landed ne peut pas être affiché
   dans une page d'un autre site).
6. **Installation sans Gmail** : `gmailConfigure()` (`lib/gmail/google.ts`)
   masque la section du Profil et les échanges si les variables Google manquent.
7. **Rappels** : on lit d'abord QUI a des relances, page par page (Supabase
   renvoie 1000 lignes au plus par réponse, sans erreur), puis au maximum 50
   relances par personne : un compte ne peut pas bloquer ceux des autres.
8. **Captures** → `docs/captures/`, toujours avec des données inventées.

**Corrections d'affichage.** Formulaire : les lignes « Dossier » et « CV utilisé »
ne débordent plus (noms longs coupés). Page : un tableau large défile dans son cadre
(`md:min-w-0` dans `app-shell.tsx`). Boutons de suppression réellement rouges
(`alert-dialog.tsx`). Date par défaut d'une candidature : date locale, et non UTC.

**Version téléphone (écran de moins de 768 px).** Aucun SQL. Réalisé :

1. **Navigation** → `components/layout/sidebar.tsx` : barre en haut avec un bouton
   « menu » qui ouvre à gauche le même contenu que la barre latérale (`contenu`,
   écrit une seule fois).
2. **Liste** → `components/candidatures/cartes-telephone.tsx` remplace le tableau par
   des cartes. **Toute information ajoutée au tableau doit l'être aussi ici.** Pas de
   sélection multiple sur téléphone.
3. **Kanban** : un geste rapide fait défiler, un appui long (250 ms) prend la carte.
   Au doigt, elle va dans la colonne située sous le doigt et le board défile lentement.
4. **Taille tactile** : boutons et champs d'au moins 40 px sur écran tactile
   (`app/globals.css`, `pointer: coarse`).
5. **`useTelephone()`** (`lib/ecran.ts`) : seulement quand l'affichage change
   vraiment ; sinon, classes `md:`. Écran très bas (paysage, clavier) : `ecran-bas:`.
6. **Formulaire** (ordinateur aussi) : cliquer à côté ne le ferme plus, car ce geste
   sert à refermer un menu déroulant et faisait perdre la saisie.

**Agenda (entretiens).** Réalisé :

1. **SQL séparé** (exécuté à la main) → `supabase/migration_agenda.sql` : tables
   `entretiens` (plusieurs par candidature, supprimés avec elle) et `agenda_liens`
   (un jeton secret par utilisateur, tiré au hasard par la base).
2. **Données** → `lib/entretiens/` : `types`, `db`, `store` (hook `useEntretiens`),
   `dates`, `ics`. Un entretien est un moment exact PLUS le fuseau où l'heure a été
   donnée (`fuseau`) : toujours passer par `momentExact` et `dansFuseau`.
3. **Page** → `/agenda` (`components/agenda/`) : retards, puis jour par jour, puis
   entretiens passés. Candidatures terminées ignorées pour ce qui est à venir.
4. **Dans une candidature** → section « Entretiens » (`entretiens-candidature.tsx`),
   enregistrée à part. Sa fenêtre s'ouvre PAR-DESSUS le formulaire : garder
   `stopPropagation`, sinon la candidature s'enregistre aussi. Comme pour une
   candidature, seuls les champs modifiés sont envoyés ; à l'ajout, l'identifiant est
   tiré par le navigateur et réutilisé à chaque essai (pas de doublon). Le passage au statut
   « Entretien » est proposé par une case cochée, jamais imposé.
5. **Pastille** du prochain entretien : tableau, Kanban et cartes du téléphone.
6. **Lien d'agenda** → `app/api/agenda/[fichier]/route.ts`, seule route de données
   lisible sans session : adresse exacte vérifiée dans `middleware.ts`, jeton de 64
   caractères. **Ne jamais y mettre les notes** : le contenu est copié chez Google,
   Apple ou Microsoft. En panne, répondre 503 (et non un agenda vide).
7. **Rappels** → même email quotidien que les relances (`lib/rappels/email.ts`) :
   entretiens du lendemain et du jour. Si les entretiens sont illisibles, les
   relances partent quand même.
8. **`useFormulaireCandidature`** : formulaire partagé par Candidatures et Agenda.

**Connecter son IA (Claude, ChatGPT…).** L'IA de l'étudiant lit et complète ses
candidatures ; Landed lui donne le mode d'emploi. Réalisé :

1. **SQL séparé** (à exécuter à la main) → `supabase/migration_ia.sql` : tables
   `ia_liens` (un lien par utilisateur, empreinte SHA-256 seulement) et `ia_journal`
   (ce que l'IA a fait, 90 jours). Serveur uniquement, comme `gmail_connexions`.
2. **Porte d'entrée** → `app/api/mcp/[jeton]/route.ts` (protocole MCP, paquet officiel
   `@modelcontextprotocol/server`). Sans session : adresse exacte vérifiée dans
   `middleware.ts`, jeton de 64 caractères. Lien inconnu : 404, jamais 401 (l'IA
   chercherait une page de connexion).
3. **Actions possibles** → `lib/ia/serveur.ts` et `lib/ia/donnees.ts` : lire, ajouter,
   modifier, entretiens. En lecture seule, les actions d'écriture ne sont pas annoncées.
4. **Consignes** → `lib/ia/consignes.ts` (public, donc rien de secret). L'essentiel tient
   dans les 512 premiers caractères, seuls garantis par ChatGPT.
5. **Écran** → `components/profil/connexion-ia.tsx` (`/api/ia/lien`). Masqué si le SQL n'a
   pas été exécuté. Le lien n'est montré qu'une fois.
6. **ChatGPT** : l'écriture y est réservée aux comptes d'entreprise et d'école (déc. 2026).
   Pour les autres, `lib/ia/texte-a-copier.ts` fait préparer un tableau à importer ; ses
   titres de colonnes doivent rester ceux que l'import reconnaît.

**Règles :** aucune suppression par une IA ; les notes sont complétées, jamais remplacées ;
chaque requête filtre sur `user_id` (la clé service role ignore la RLS) ; aucune donnée
issue de la connexion Gmail de Landed n'est transmise à une IA. **Un champ ajouté à une
candidature doit l'être aussi dans `lib/ia/`.**

> Étape suivante possible : « Se connecter avec Landed » (OAuth de Supabase, encore en
> bêta), nécessaire pour être publié dans les catalogues de Claude et de ChatGPT. Touche à
> l'authentification : décision d'Alexandre.

**Solidité (nuit du 28/12/2026).** Aucun SQL. Réalisé :

1. **Pas de doublon à l'ajout** : l'identifiant d'une candidature est tiré à l'ouverture du
   formulaire et réutilisé à chaque essai. `ajouter(id, donnees)` : ne jamais laisser la
   base le tirer.
2. **Plus de 1000 candidatures** : `listerCandidatures` lit page par page (Supabase coupe à
   1000 lignes sans erreur). Suppression en masse par lots de 100.
3. **Date du jour** → `useAujourdhui()` (`lib/entretiens/store.tsx`), qui change à minuit
   même si la page reste ouverte. Ne pas la figer dans un `useState`.
4. **Lien de l'offre** → `normaliserLien` : « www.… » est complété, le reste est refusé.
5. **Rappels** : nouvel essai si Resend refuse un envoi trop rapproché.
6. **Écrans d'erreur** en français : `app/error.tsx`, `app/(app)/error.tsx`, `not-found.tsx`.

**Modèles de messages.** Aucun SQL. `lib/messages/modeles.ts` (textes) et
`components/messages/message-dialog.tsx`, ouverts depuis une candidature existante. Landed
n'envoie rien : on copie, ou on ouvre sa messagerie. Ce que Landed ignore reste [entre
crochets] et l'écran invite à le compléter. Le rappel proposé ensuite est reporté dans le
formulaire, à enregistrer par l'utilisateur. Nom de signature : navigateur seulement, effacé
à la déconnexion.

**Import et export.** Aucun SQL. Bouton « … » de la page Candidatures :

1. **Import** (.xlsx, .csv, .tsv) → `lib/candidatures/import.ts` (reconnaissance des
   colonnes, statuts, dates), `lib/tableur/` (lecture), `components/import/`. Le fichier est
   lu dans le navigateur. 1000 lignes au maximum, tout est enregistré ou rien.
   **Règle : une valeur non comprise va dans les notes, jamais perdue en silence.**
2. **Export** CSV → `lib/candidatures/export.ts`, avec les titres de l'import : le fichier
   peut être réimporté. **Tout nouveau champ s'ajoute à `LIBELLES_CHAMPS` et à `TITRES`.**

**Dashboard : premiers pas, bilan, efficacité.** Aucun SQL. Dans `components/dashboard/` :

1. **`premiers-pas.tsx`** : trois étapes cochées d'après les vraies données. Disparaît une
   fois tout fait, ou masqué par l'utilisateur.
2. **`bilan-semaine.tsx`** (calcul : `lib/candidatures/bilan.ts`) : ce qui avance, à faire
   sous 7 jours, ce qui dort (14 jours sans suite prévue). La date des changements de statut
   n'est pas enregistrée : ne rien afficher qui la suppose.
3. **`ce-qui-fonctionne.tsx`** (`efficacite.ts`) : réponses et entretiens par source et par
   CV. Pas de pourcentage en dessous de 5 envois.

**Mot de passe oublié** (accord d'Alexandre le 28/12/2026). Aucun SQL. Réalisé :

1. **Pages** → `/mot-de-passe-oublie` (demande) et `/nouveau-mot-de-passe` (ouverte par le
   lien reçu), dans `app/(auth)/` et `components/auth/`. Même réponse que le compte existe
   ou non.
2. **Lien vérifié à l'envoi du formulaire**, pas à l'ouverture : les messageries d'écoles
   ouvrent les liens pour les contrôler et l'useraient. **Règle : être déjà connecté ne
   suffit jamais pour changer le mot de passe**, le compte ouvert peut être un autre.
3. **Après le changement** : connecté ici, déconnecté des autres appareils.
4. **Réglages Supabase** : modèle d'email « Reset password » et envoi par Resend (custom
   SMTP), voir README. Avec le modèle par défaut, le lien ne marche que dans le navigateur
   où la demande a été faite.
5. Messages d'erreur en français → `lib/auth/erreurs.ts`.

**Français et anglais.** Aucun SQL. Bouton à deux drapeaux en haut à droite. Réalisé :

1. **Écrire un texte** → toujours `t("Texte français")` : `useT()` dans un composant,
   `lireT()` côté serveur, `aTraduire("…")` pour un texte gardé hors d'un composant. Le
   français reste dans le code ; l'anglais va dans `lib/i18n/en.ts`. Nombres : `t.nombre`.
   Dates : `lib/i18n/dates.ts`. Un oubli fait échouer `tests/traductions.test.ts`.
2. **Règle : en base, les valeurs restent en français** (statuts, sources, contrats…). On
   traduit seulement à l'affichage. Ne jamais mettre `t(…)` autour d'une valeur enregistrée
   ou comparée.
3. **Langue choisie** → cookie `landed-langue`. Sans choix : celle du compte, sinon celle du
   navigateur (français s'il fait partie de ses langues, anglais dans les autres cas).
4. **Compte** : la langue est aussi notée dans les informations du compte Supabase
   (`user_metadata.langue`, `synchro-langue.tsx`) pour les rappels par email et le lien
   d'agenda, qui partent sans navigateur. Rien d'autre n'est touché dans l'authentification.
5. **Import et export** : titres et valeurs reconnus dans les deux langues.
6. **Messages** : leur langue se choisit à part, dans la fenêtre d'écriture.
7. **Confidentialité** : deux textes à garder identiques
   (`components/confidentialite/francais.tsx` et `anglais.tsx`).

**Tests automatiques** : `npm test` (dossier `tests/`, sans base ni connexion), à lancer avec
`npm run lint` et `npm run build` avant toute mise en ligne.

**Partie « Offres » : abandonnée** (décision d'Alexandre : partager une offre, c'est
ajouter des concurrents). Ne pas la reproposer.

Prochaine étape : **Phase 13** (à définir) — par ex. suivi
« déjà notifié », édition du profil.

> Note d'interprétation (cartes du Dashboard) : « En cours » = statut hors
> Refusé/Abandonné ; « Entretiens » = statut « Entretien » ; « Réponses reçues » =
> l'entreprise a répondu (Entretien, Offre reçue, Accepté, Refusé) — on exclut « Relancé »
> (c'est le candidat) et « Abandonné ».

## Workflow Git (à respecter à chaque session)

Le projet est modifié depuis plusieurs machines. Pour éviter les conflits :

- **Au début de chaque session : `git pull`** (récupérer les dernières modifications).
- **À la fin de chaque session : `git commit`, puis `git push` après le feu vert explicite
  d'Alexandre** (sauvegarder et partager).

Dépôt distant : `https://github.com/bouch-bouch/Landed.git`.

---

<!-- Règles spécifiques à Next.js (générées automatiquement) -->
@AGENTS.md

-- =========================================================================
-- Landed — Installation complète de la base de données
-- -------------------------------------------------------------------------
-- Pour un projet Supabase NEUF uniquement : à exécuter UNE FOIS dans l'éditeur
-- SQL (menu « SQL Editor » → New query → coller tout le fichier → Run).
--
-- Regroupe, dans l'ordre, schema.sql et tous les fichiers migration_*.sql, puis
-- ouvre l'accès aux tables. Tout s'exécute d'un bloc : en cas d'erreur, rien
-- n'est créé.
--
-- Si votre base existe déjà, n'exécutez PAS ce fichier : seulement les fichiers
-- migration_*.sql qui vous manquent.
-- =========================================================================

begin;

-- =========================================================================
-- 1. Candidatures  (schema.sql)
-- =========================================================================

-- 1) Création de la table -------------------------------------------------
create table if not exists public.candidatures (
  id                    uuid primary key default gen_random_uuid(),
  -- Propriétaire de la candidature : rempli automatiquement avec l'utilisateur
  -- connecté au moment de l'insertion.
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,

  -- Champs du modèle (voir lib/candidatures/types.ts)
  entreprise            text not null,
  poste                 text not null,
  type_contrat          text not null,
  localisation          text,
  statut                text not null,
  date_candidature      date,
  source                text not null,
  prochaine_action      text,
  date_prochaine_action date,
  niveau_interet        text not null,
  remuneration          text,
  lien_offre            text,
  contact_nom           text,
  contact_email         text,
  notes                 text,

  created_at            timestamptz not null default now()
);

-- Index pour accélérer la lecture des candidatures d'un utilisateur,
-- triées des plus récentes aux plus anciennes.
create index if not exists candidatures_user_id_created_at_idx
  on public.candidatures (user_id, created_at desc);

-- 2) Activation de la sécurité au niveau des lignes (RLS) ------------------
alter table public.candidatures enable row level security;

-- 3) Règles d'accès : chacun ne touche QUE ses propres candidatures --------

-- Lecture
create policy "Lire ses candidatures"
  on public.candidatures
  for select
  using (auth.uid() = user_id);

-- Insertion (on vérifie que la candidature créée appartient bien à l'auteur)
create policy "Ajouter ses candidatures"
  on public.candidatures
  for insert
  with check (auth.uid() = user_id);

-- Modification
create policy "Modifier ses candidatures"
  on public.candidatures
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Suppression
create policy "Supprimer ses candidatures"
  on public.candidatures
  for delete
  using (auth.uid() = user_id);

-- =========================================================================
-- 2. Dossiers  (migration_dossiers.sql)
-- =========================================================================

-- 1) Table « dossiers » ----------------------------------------------------
create table if not exists public.dossiers (
  id          uuid primary key default gen_random_uuid(),
  -- Propriétaire du dossier : rempli automatiquement à l'insertion.
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nom         text not null,
  created_at  timestamptz not null default now()
);

-- Index pour récupérer rapidement les dossiers d'un utilisateur,
-- triés du plus ancien au plus récent (ordre de création).
create index if not exists dossiers_user_id_created_at_idx
  on public.dossiers (user_id, created_at asc);

-- 2) Sécurité au niveau des lignes (RLS) pour « dossiers » ----------------
alter table public.dossiers enable row level security;

-- Lecture
create policy "Lire ses dossiers"
  on public.dossiers
  for select
  using (auth.uid() = user_id);

-- Insertion
create policy "Ajouter ses dossiers"
  on public.dossiers
  for insert
  with check (auth.uid() = user_id);

-- Modification (utilisée pour le renommage)
create policy "Modifier ses dossiers"
  on public.dossiers
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Suppression
create policy "Supprimer ses dossiers"
  on public.dossiers
  for delete
  using (auth.uid() = user_id);

-- 3) Lien « candidatures » → « dossiers » ---------------------------------
-- Colonne optionnelle (nullable). « ON DELETE SET NULL » : si le dossier
-- est supprimé, la candidature reste, simplement remise « sans dossier ».
alter table public.candidatures
  add column if not exists dossier_id uuid
  references public.dossiers (id) on delete set null;

-- Index pour filtrer rapidement les candidatures d'un dossier donné.
create index if not exists candidatures_dossier_id_idx
  on public.candidatures (dossier_id);

-- =========================================================================
-- 3. CV (table et stockage des fichiers)  (migration_cv.sql)
-- =========================================================================

-- 1) Bucket de stockage PRIVÉ « cv » --------------------------------------
-- public = false → aucun accès direct par URL ; il faudra un lien signé.
insert into storage.buckets (id, name, public)
values ('cv', 'cv', false)
on conflict (id) do nothing;

-- 2) Table « cvs » ---------------------------------------------------------
create table if not exists public.cvs (
  id            uuid primary key default gen_random_uuid(),
  -- Propriétaire du CV : rempli automatiquement avec l'utilisateur connecté.
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,

  label         text,                 -- libellé court optionnel (ex. « PE », « M&A »)
  file_name     text not null,        -- nom d'origine du fichier (ex. « CV_Alex.pdf »)
  storage_path  text not null,        -- chemin dans le bucket (ex. « {user_id}/{uuid}.pdf »)
  file_size     bigint,               -- taille en octets
  mime_type     text,                 -- type du fichier (PDF, DOC, DOCX…)
  is_primary    boolean not null default false,  -- CV principal (« Mon CV »)

  created_at    timestamptz not null default now()
);

-- Index pour récupérer rapidement les CV d'un utilisateur, du plus récent
-- au plus ancien.
create index if not exists cvs_user_id_created_at_idx
  on public.cvs (user_id, created_at desc);

-- 3) Sécurité au niveau des lignes (RLS) pour « cvs » ---------------------
alter table public.cvs enable row level security;

-- Lecture
create policy "Lire ses CV"
  on public.cvs
  for select
  using (auth.uid() = user_id);

-- Insertion (on vérifie que le CV créé appartient bien à l'auteur)
create policy "Ajouter ses CV"
  on public.cvs
  for insert
  with check (auth.uid() = user_id);

-- Modification (utilisée pour changer le libellé ou le CV principal)
create policy "Modifier ses CV"
  on public.cvs
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Suppression
create policy "Supprimer ses CV"
  on public.cvs
  for delete
  using (auth.uid() = user_id);

-- 4) Règles d'accès au Storage (bucket « cv ») ----------------------------
-- On se base sur la convention de chemin « {user_id}/{fichier} » :
-- « storage.foldername(name) » renvoie la liste des dossiers du chemin ;
-- son premier élément ([1]) doit être l'identifiant de l'utilisateur connecté.

-- Lecture (nécessaire pour générer un lien signé de téléchargement)
create policy "Lire ses fichiers CV"
  on storage.objects
  for select
  using (
    bucket_id = 'cv'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Envoi de fichier (upload)
create policy "Envoyer ses fichiers CV"
  on storage.objects
  for insert
  with check (
    bucket_id = 'cv'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Remplacement éventuel d'un fichier au même chemin
create policy "Mettre à jour ses fichiers CV"
  on storage.objects
  for update
  using (
    bucket_id = 'cv'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Suppression de fichier
create policy "Supprimer ses fichiers CV"
  on storage.objects
  for delete
  using (
    bucket_id = 'cv'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- =========================================================================
-- 4. CV utilisé par une candidature  (migration_candidature_cv.sql)
-- =========================================================================

alter table public.candidatures
  add column if not exists cv_id uuid
  references public.cvs (id) on delete set null;

-- Index pour retrouver rapidement les candidatures liées à un CV donné.
create index if not exists candidatures_cv_id_idx
  on public.candidatures (cv_id);

-- =========================================================================
-- 5. Plusieurs contacts par candidature  (migration_autres_contacts.sql)
-- =========================================================================

alter table public.candidatures
  add column if not exists autres_contacts jsonb not null default '[]'::jsonb
  constraint candidatures_autres_contacts_est_liste
  check (jsonb_typeof(autres_contacts) = 'array');

-- =========================================================================
-- 6. Connexion Gmail (jetons chiffrés, serveur uniquement)  (migration_gmail.sql)
-- =========================================================================

create table if not exists public.gmail_connexions (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  email_gmail   text not null,                   -- adresse Gmail connectée
  jeton_chiffre text not null,                   -- jeton durable, chiffré
  expiree       boolean not null default false,  -- vrai si Google refuse le jeton
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.gmail_connexions enable row level security;

revoke all on public.gmail_connexions from anon, authenticated;
grant select, insert, update, delete on public.gmail_connexions to service_role;

-- =========================================================================
-- 7. Pastille « Nouvelle réponse »  (migration_echanges_vus.sql)
-- =========================================================================

alter table public.candidatures
  add column if not exists echanges_vus_le timestamptz not null default now();

-- =========================================================================
-- 8. Limites du stockage des CV  (migration_limites_cv.sql)
-- =========================================================================

update storage.buckets
set file_size_limit = 5242880,  -- 5 Mo
    allowed_mime_types = array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
where id = 'cv';

-- =========================================================================
-- 9. Agenda : entretiens et lien vers un agenda extérieur  (migration_agenda.sql)
-- =========================================================================

-- 1) Entretiens ------------------------------------------------------------
create table public.entretiens (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  candidature_id  uuid not null references public.candidatures (id) on delete cascade,
  -- Moment exact, et fuseau dans lequel l'heure a été donnée (« Europe/Paris »).
  debut           timestamptz not null,
  fuseau          text not null check (char_length(fuseau) between 1 and 64),
  duree_minutes   integer not null default 60 check (duree_minutes between 5 and 1440),
  format          text not null check (char_length(format) <= 30),
  -- Lien de la visio, numéro de téléphone ou adresse, selon le format.
  lieu            text not null default '' check (char_length(lieu) <= 1000),
  interlocuteurs  text not null default '' check (char_length(interlocuteurs) <= 500),
  notes           text not null default '' check (char_length(notes) <= 5000),
  created_at      timestamptz not null default now()
);

create index entretiens_user_id_debut_idx on public.entretiens (user_id, debut);
create index entretiens_candidature_id_idx on public.entretiens (candidature_id);
create index entretiens_debut_idx on public.entretiens (debut);

alter table public.entretiens enable row level security;

create policy "Lire ses entretiens"
  on public.entretiens for select
  using (auth.uid() = user_id);

-- La candidature doit aussi appartenir à l'utilisateur.
create policy "Ajouter ses entretiens"
  on public.entretiens for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.candidatures c
      where c.id = candidature_id and c.user_id = auth.uid()
    )
  );

create policy "Modifier ses entretiens"
  on public.entretiens for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.candidatures c
      where c.id = candidature_id and c.user_id = auth.uid()
    )
  );

create policy "Supprimer ses entretiens"
  on public.entretiens for delete
  using (auth.uid() = user_id);

-- 2) Lien d'agenda ---------------------------------------------------------
-- Un seul par utilisateur. Le jeton est tiré au hasard par la base : l'adresse
-- est impossible à deviner. Pour en changer, on supprime la ligne et on en crée
-- une autre.
create table public.agenda_liens (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  jeton       text not null unique
              default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
              check (jeton ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz not null default now()
);

alter table public.agenda_liens enable row level security;

create policy "Lire son lien d'agenda"
  on public.agenda_liens for select
  using (auth.uid() = user_id);

create policy "Créer son lien d'agenda"
  on public.agenda_liens for insert
  with check (auth.uid() = user_id);

create policy "Supprimer son lien d'agenda"
  on public.agenda_liens for delete
  using (auth.uid() = user_id);

-- 3) Accès aux tables ------------------------------------------------------
-- Les règles ci-dessus continuent de limiter chacun à ses données. La clé
-- secrète du serveur lit les entretiens (rappels par email et lien d'agenda).
revoke all on public.entretiens, public.agenda_liens from anon, authenticated;
grant select, insert, update, delete on public.entretiens to authenticated;
grant select, insert, delete on public.agenda_liens to authenticated;
grant select on public.entretiens, public.agenda_liens to service_role;

-- =========================================================================
-- 10. Accès aux tables
-- -------------------------------------------------------------------------
-- Depuis 2026, Supabase n'ouvre plus automatiquement les nouvelles tables :
-- sans ces lignes, l'application ne peut rien lire (« permission denied »).
-- Les règles RLS ci-dessus continuent de limiter chacun à SES données, et un
-- visiteur non connecté (« anon ») n'a aucun accès.
-- =========================================================================

revoke all on public.candidatures, public.dossiers, public.cvs from anon;
grant select, insert, update, delete
  on public.candidatures, public.dossiers, public.cvs
  to authenticated, service_role;

-- =========================================================================
-- 11. Connecter son IA  (migration_ia.sql)
-- =========================================================================

-- 1) Lien personnel : un seul par utilisateur -------------------------------
create table public.ia_liens (
  user_id               uuid primary key references auth.users (id) on delete cascade,
  empreinte             text not null unique check (empreinte ~ '^[0-9a-f]{64}$'),
  -- Faux : l'IA peut seulement lire.
  peut_modifier         boolean not null default false,
  created_at            timestamptz not null default now(),
  derniere_utilisation  timestamptz
);

-- 2) Journal des ajouts et modifications -------------------------------------
create table public.ia_journal (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  action      text not null check (action in ('ajout', 'modification', 'entretien')),
  titre       text not null check (char_length(titre) <= 500),
  detail      text not null default '' check (char_length(detail) <= 5000),
  created_at  timestamptz not null default now()
);

create index ia_journal_user_id_created_at_idx
  on public.ia_journal (user_id, created_at desc);

-- 3) Accès : le serveur uniquement -------------------------------------------
-- RLS active SANS règle : personne ne passe, sauf la clé secrète du serveur.
alter table public.ia_liens enable row level security;
alter table public.ia_journal enable row level security;

revoke all on public.ia_liens, public.ia_journal from anon, authenticated;
grant select, insert, update, delete
  on public.ia_liens, public.ia_journal to service_role;

-- L'IA passe par le serveur : il doit pouvoir lire et compléter les candidatures
-- et les entretiens. Ces lignes n'ajoutent aucun droit de suppression.
grant select on public.dossiers to service_role;
grant select, insert, update
  on public.candidatures, public.entretiens to service_role;

commit;

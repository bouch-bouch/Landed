-- =========================================================================
-- Landed — Migration : espace « Profil » + stockage des CV
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Ce script met en place :
--   1. Un bucket de stockage PRIVÉ « cv » (les fichiers ne sont PAS publics ;
--      on génèrera des liens signés temporaires pour les télécharger).
--   2. Une table « cvs » qui décrit chaque CV (nom d'origine, chemin de
--      stockage, taille, type, libellé optionnel, CV principal ou non).
--   3. La sécurité au niveau des lignes (RLS) sur « cvs » : chacun ne voit /
--      gère QUE ses propres CV.
--   4. Les règles d'accès au Storage : chaque utilisateur ne peut lire /
--      écrire / supprimer QUE les fichiers rangés sous un dossier portant son
--      propre identifiant (convention de chemin « {user_id}/{fichier} »).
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

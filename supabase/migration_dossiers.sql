-- =========================================================================
-- Landed — Migration : ajout des « dossiers » (rangement des candidatures)
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Ce que fait ce script :
--   1. Crée la table « dossiers » (id, nom, user_id, created_at).
--   2. Active la sécurité au niveau des lignes (RLS) : chacun ne voit que
--      ses propres dossiers.
--   3. Ajoute une colonne « dossier_id » à la table « candidatures ».
--      → Optionnelle (une candidature peut rester « sans dossier »).
--      → Si un dossier est supprimé, ses candidatures repassent simplement
--        « sans dossier » (ON DELETE SET NULL) — jamais de suppression de
--        candidature.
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

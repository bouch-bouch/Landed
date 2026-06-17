-- =========================================================================
-- Landed — Schéma de la base de données (table « candidatures »)
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Cette table correspond exactement au modèle de la Phase 1, avec en plus une
-- colonne « user_id » qui relie chaque candidature à l'utilisateur connecté.
-- La sécurité au niveau des lignes (RLS) garantit que chaque personne ne peut
-- voir et modifier QUE ses propres candidatures.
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

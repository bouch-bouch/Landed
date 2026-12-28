-- =========================================================================
-- Landed — Migration : connecter son IA (Claude, ChatGPT…)
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Ce que fait ce script :
--   1. Crée la table « ia_liens » : le lien personnel que l'utilisateur donne à
--      son IA. On n'en garde qu'une EMPREINTE : le lien lui-même n'est écrit
--      nulle part, il est montré une seule fois.
--   2. Crée la table « ia_journal » : ce que l'IA a ajouté ou modifié, pour que
--      l'utilisateur puisse le vérifier.
--   3. Réserve ces deux tables au serveur (inaccessibles depuis le navigateur).
--
-- Aucune donnée existante n'est modifiée. Tout s'exécute d'un bloc : en cas
-- d'erreur, rien n'est créé.
-- =========================================================================

begin;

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

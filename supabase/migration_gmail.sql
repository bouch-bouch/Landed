-- =========================================================================
-- Landed — Migration : connexion Gmail (lecture seule)
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Une ligne par utilisateur ayant connecté Gmail. Le jeton d'accès y est
-- CHIFFRÉ par l'application (AES-256-GCM, clé GMAIL_TOKEN_KEY).
-- Aucun email n'est enregistré : ni ici, ni ailleurs.
--
-- RLS active SANS AUCUNE règle, et droits retirés aux rôles du navigateur :
-- c'est voulu. Seul le serveur (clé « service role ») accède à cette table.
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

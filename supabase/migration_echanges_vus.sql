-- =========================================================================
-- Landed — Migration : pastille « Nouvelle réponse »
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Ajoute à « candidatures » la date à laquelle ses échanges Gmail ont été
-- consultés pour la dernière fois. Les candidatures existantes reçoivent la
-- date d'exécution de ce script : les emails déjà reçus ne signalent donc rien.
-- Aucune autre donnée n'est modifiée.
--
-- Les règles d'accès (RLS) de la table s'appliquent déjà à cette colonne.
-- =========================================================================

alter table public.candidatures
  add column if not exists echanges_vus_le timestamptz not null default now();

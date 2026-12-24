-- =========================================================================
-- Landed — Migration : plusieurs contacts par candidature
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Ajoute une colonne « autres_contacts » à la table « candidatures » : la liste
-- des contacts supplémentaires, sous la forme [{ "nom": "…", "email": "…" }].
-- Le contact principal reste dans « contact_nom » / « contact_email » : aucune
-- donnée existante n'est déplacée ni modifiée. Les candidatures déjà
-- enregistrées ont simplement une liste vide.
--
-- Les règles d'accès (RLS) de la table s'appliquent déjà à cette colonne.
-- =========================================================================

alter table public.candidatures
  add column if not exists autres_contacts jsonb not null default '[]'::jsonb
  constraint candidatures_autres_contacts_est_liste
  check (jsonb_typeof(autres_contacts) = 'array');

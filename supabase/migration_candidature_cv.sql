-- =========================================================================
-- Landed — Migration : associer un CV à une candidature
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Ajoute une colonne « cv_id » à la table « candidatures ». Elle référence un
-- CV de la table « cvs ». « ON DELETE SET NULL » : si le CV est supprimé depuis
-- la page Profil, la candidature n'est PAS impactée — le lien repasse
-- simplement à « vide » (null).
-- =========================================================================

alter table public.candidatures
  add column if not exists cv_id uuid
  references public.cvs (id) on delete set null;

-- Index pour retrouver rapidement les candidatures liées à un CV donné.
create index if not exists candidatures_cv_id_idx
  on public.candidatures (cv_id);

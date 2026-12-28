-- =========================================================================
-- Landed — Migration : agenda (entretiens et lien vers un agenda extérieur)
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- Ce que fait ce script :
--   1. Crée la table « entretiens » : un ou plusieurs entretiens par
--      candidature. Supprimer une candidature supprime ses entretiens.
--   2. Crée la table « agenda_liens » : l'adresse secrète qui permet d'afficher
--      ses entretiens dans Google Agenda, Apple Calendrier ou Outlook.
--   3. Limite chacun à SES données (RLS).
--
-- Aucune donnée existante n'est modifiée. Tout s'exécute d'un bloc : en cas
-- d'erreur, rien n'est créé.
-- =========================================================================

begin;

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

commit;

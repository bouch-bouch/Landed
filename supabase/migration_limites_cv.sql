-- =========================================================================
-- Landed — Migration : limites du stockage des CV
-- -------------------------------------------------------------------------
-- À exécuter UNE FOIS dans l'éditeur SQL de Supabase
-- (Dashboard Supabase → menu « SQL Editor » → New query → coller → Run).
--
-- L'application refuse déjà les fichiers de plus de 5 Mo et les formats autres
-- que PDF, DOC et DOCX, mais seulement dans le navigateur : quelqu'un qui
-- s'adresse directement à Supabase peut contourner ce contrôle. Ce script fait
-- appliquer les mêmes limites par le stockage lui-même.
--
-- Les fichiers déjà envoyés ne sont ni modifiés ni supprimés.
-- =========================================================================

update storage.buckets
set file_size_limit = 5242880,  -- 5 Mo
    allowed_mime_types = array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
where id = 'cv';

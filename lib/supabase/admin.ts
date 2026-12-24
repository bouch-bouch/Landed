// =========================================================================
// Client Supabase — version ADMIN (serveur uniquement)
// -------------------------------------------------------------------------
// Utilise la clé SECRÈTE « service role », qui contourne la RLS : à réserver
// aux tables inaccessibles depuis le navigateur (jetons Gmail). Toute requête
// doit filtrer elle-même sur l'utilisateur connecté.
//
// « server-only » fait échouer le build si ce fichier est importé côté
// navigateur.
// =========================================================================

import "server-only";
import { createClient } from "@supabase/supabase-js";

export function creerClientAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) throw new Error("Configuration Supabase incomplète.");
  return createClient(url, cle, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

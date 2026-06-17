// =========================================================================
// Client Supabase — version NAVIGATEUR
// -------------------------------------------------------------------------
// Utilisé dans les composants « client » (formulaires, magasin de données…).
// Il n'utilise QUE la clé publique (anon) : aucune clé secrète côté navigateur.
// =========================================================================

import { createBrowserClient } from "@supabase/ssr";

export function creerClientNavigateur() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

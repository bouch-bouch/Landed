// =========================================================================
// Client Supabase — version SERVEUR
// -------------------------------------------------------------------------
// Utilisé dans les composants serveur et les layouts (ex : pour savoir qui est
// connecté). Il lit/écrit la session dans les cookies de Next.js.
// N'utilise lui aussi QUE la clé publique (anon).
// =========================================================================

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function creerClientServeur() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        // Lit tous les cookies de la requête.
        getAll() {
          return cookieStore.getAll();
        },
        // Écrit les cookies mis à jour (session rafraîchie, etc.).
        // Dans un composant serveur « pur », l'écriture peut échouer : c'est
        // sans conséquence ici car le middleware s'occupe déjà du rafraîchissement.
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Ignoré volontairement (voir commentaire ci-dessus).
          }
        },
      },
    },
  );
}

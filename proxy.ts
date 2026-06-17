// =========================================================================
// Proxy Next.js — point d'entrée de la protection des pages
// -------------------------------------------------------------------------
// (Anciennement appelé « middleware » ; renommé « proxy » à partir de
// Next.js 16.) Next.js exécute ce fichier avant chaque requête. On délègue la
// logique à « gererSession » (voir lib/supabase/middleware.ts).
// =========================================================================

import { type NextRequest } from "next/server";
import { gererSession } from "@/lib/supabase/middleware";

export default async function proxy(request: NextRequest) {
  return await gererSession(request);
}

export const config = {
  // S'applique à toutes les routes SAUF les fichiers internes de Next.js, les
  // images et le favicon (inutile de protéger ces ressources statiques).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

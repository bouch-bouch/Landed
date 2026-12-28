// =========================================================================
// Gestion de session + protection des pages (middleware Supabase)
// -------------------------------------------------------------------------
// À chaque navigation, cette fonction :
//   1. rafraîchit la session de l'utilisateur (garde la connexion active),
//   2. redirige vers /login si l'on tente d'accéder à l'app sans être connecté,
//   3. redirige vers l'accueil si un utilisateur déjà connecté ouvre /login,
//      /signup ou /mot-de-passe-oublie.
// =========================================================================

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Pages accessibles SANS être connecté.
const CHEMINS_PUBLICS = ["/login", "/signup", "/mot-de-passe-oublie"];

// Page d'information lisible par TOUS, connecté ou non. Elle n'est pas dans la
// liste ci-dessus, car un utilisateur connecté y serait renvoyé vers l'accueil.
const PAGE_CONFIDENTIALITE = "/confidentialite";

// Page ouverte par le lien « mot de passe oublié » reçu par email. Lisible par tous
// elle aussi : on peut être encore connecté sur cet appareil. C'est le lien, vérifié
// par Supabase, qui autorise le changement.
const PAGE_NOUVEAU_MOT_DE_PASSE = "/nouveau-mot-de-passe";

// Agenda lu par Google, Apple ou Outlook : son adresse contient un jeton secret,
// vérifié par la route elle-même.
const FICHIER_AGENDA = /^\/api\/agenda\/[0-9a-f]{64}\.ics$/;

// Porte d'entrée d'une IA connectée : même principe, l'adresse contient un jeton
// secret que la route vérifie. « /.well-known/ » : adresses standard qu'une IA
// consulte avant de se connecter ; Landed n'y publie rien, elle doit donc recevoir
// « introuvable » et non la page de connexion.
const ACCES_IA = /^\/api\/mcp\/[0-9a-f]{64}$/;
const DECOUVERTE = "/.well-known/";

export async function gererSession(request: NextRequest) {
  // Routes « techniques » appelées par des machines (tâches planifiées Vercel),
  // pas par un utilisateur connecté : on les laisse passer sans vérifier de
  // session. Elles assurent elles-mêmes leur propre sécurité (ex. la route
  // /api/cron/relances exige l'en-tête « Authorization: Bearer <CRON_SECRET> »
  // en production).
  if (request.nextUrl.pathname.startsWith("/api/cron")) {
    return NextResponse.next({ request });
  }

  // Adresse EXACTE uniquement : « /confidentialite-autre » reste protégée.
  if (
    request.nextUrl.pathname === PAGE_CONFIDENTIALITE ||
    request.nextUrl.pathname === PAGE_NOUVEAU_MOT_DE_PASSE ||
    FICHIER_AGENDA.test(request.nextUrl.pathname) ||
    ACCES_IA.test(request.nextUrl.pathname) ||
    request.nextUrl.pathname.startsWith(DECOUVERTE)
  ) {
    return NextResponse.next({ request });
  }

  // Réponse de base : on laisse passer la requête.
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Récupère l'utilisateur connecté (et rafraîchit la session au passage).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const chemin = request.nextUrl.pathname;
  const estPublic = CHEMINS_PUBLICS.some((p) => chemin.startsWith(p));

  // Non connecté + page protégée → redirection vers la connexion.
  if (!user && !estPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Déjà connecté + page de connexion/inscription → redirection vers l'accueil.
  if (user && estPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return response;
}

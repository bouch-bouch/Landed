// =========================================================================
// POST /api/mcp/<jeton> — porte d'entrée d'une IA (Claude, ChatGPT…)
// -------------------------------------------------------------------------
// Appelée par les serveurs de l'IA, donc SANS session : c'est l'adresse
// elle-même, impossible à deviner, qui donne l'accès (comme le lien d'agenda).
// L'étudiant peut la désactiver à tout moment depuis son Profil.
//
// Lien inconnu : 404, et surtout pas 401, qui ferait croire à l'IA qu'une page
// de connexion l'attend.
// =========================================================================

import { createMcpHandler } from "@modelcontextprotocol/server";
import { trouverAcces } from "@/lib/ia/liens";
import { creerServeurIa } from "@/lib/ia/serveur";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TAILLE_MAX = 1_000_000; // Octets

async function traiter(
  request: Request,
  { params }: { params: Promise<{ jeton: string }> },
): Promise<Response> {
  try {
    const acces = await trouverAcces((await params).jeton);
    if (!acces) return new Response("Lien inconnu", { status: 404 });

    const gestionnaire = createMcpHandler(
      () => creerServeurIa(acces.userId, acces.peutModifier),
      { maxRequestBodySize: TAILLE_MAX },
    );
    const reponse = await gestionnaire.fetch(request);
    const entetes = new Headers(reponse.headers);
    entetes.set("Cache-Control", "private, no-store");
    entetes.set("X-Robots-Tag", "noindex");
    return new Response(reponse.body, {
      status: reponse.status,
      headers: entetes,
    });
  } catch (e) {
    // Jamais le jeton ni le contenu dans les journaux.
    console.error("[ia/acces]", e instanceof Error ? e.message : "erreur");
    return new Response("Landed est momentanément indisponible", {
      status: 503,
    });
  }
}

export { traiter as GET, traiter as POST, traiter as DELETE };

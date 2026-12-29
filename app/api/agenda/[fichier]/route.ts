// =========================================================================
// GET /api/agenda/<jeton>.ics — entretiens à afficher dans un autre agenda
// -------------------------------------------------------------------------
// Appelée par Google Agenda, Apple Calendrier ou Outlook, donc SANS session :
// c'est l'adresse elle-même, impossible à deviner, qui donne l'accès (voir
// lib/supabase/middleware.ts). L'utilisateur peut la désactiver à tout moment.
//
// Lecture seule. Ne renvoie que des entretiens, sans les notes de préparation.
// =========================================================================

import { STATUTS_TERMINES } from "@/lib/candidatures/types";
import { ligneVersEntretien, type LigneEntretien } from "@/lib/entretiens/db";
import { genererIcs } from "@/lib/entretiens/ics";
import { langueDuCompte } from "@/lib/i18n/langues";
import { creerClientAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// On garde les entretiens des trois derniers mois.
const HISTORIQUE_MS = 90 * 24 * 3600 * 1000;
const NB_MAX = 300;

const introuvable = () => new Response("Agenda introuvable", { status: 404 });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fichier: string }> },
) {
  const jeton = /^([0-9a-f]{64})\.ics$/.exec((await params).fichier)?.[1];
  if (!jeton) return introuvable();

  const maintenant = Date.now();
  try {
    const supabase = creerClientAdmin();
    const lien = await supabase
      .from("agenda_liens")
      .select("user_id")
      .eq("jeton", jeton)
      .maybeSingle();
    if (lien.error) throw lien.error;
    if (!lien.data) return introuvable();
    // Toutes les lectures suivantes se limitent à cet utilisateur.
    const userId: string = lien.data.user_id;

    const lignes = await supabase
      .from("entretiens")
      .select(
        "id, candidature_id, debut, fuseau, duree_minutes, format, lieu, interlocuteurs",
      )
      .eq("user_id", userId)
      .gte("debut", new Date(maintenant - HISTORIQUE_MS).toISOString())
      .order("debut", { ascending: false })
      .limit(NB_MAX);
    if (lignes.error) throw lignes.error;

    const ids = [...new Set(lignes.data.map((l) => l.candidature_id))];
    const candidatures = ids.length
      ? await supabase
          .from("candidatures")
          .select("id, entreprise, poste, statut")
          .eq("user_id", userId)
          .in("id", ids)
      : { data: [], error: null };
    if (candidatures.error) throw candidatures.error;
    const parId = new Map(candidatures.data.map((c) => [c.id, c]));

    const entretiens = lignes.data.flatMap((ligne) => {
      const candidature = parId.get(ligne.candidature_id);
      // Candidature terminée : ses entretiens à venir n'ont plus lieu d'être.
      if (
        !candidature ||
        (Date.parse(ligne.debut) > maintenant &&
          (STATUTS_TERMINES as readonly string[]).includes(candidature.statut))
      )
        return [];
      return [
        {
          ...ligneVersEntretien({ ...ligne, notes: "" } as LigneEntretien),
          entreprise: String(candidature.entreprise),
          poste: String(candidature.poste ?? ""),
        },
      ];
    });

    // Compte illisible : l'agenda part quand même, en français.
    const compte = await supabase.auth.admin.getUserById(userId);
    const langue = langueDuCompte(compte.data.user);

    return new Response(genererIcs(entretiens, maintenant, langue), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="landed.ics"',
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (e) {
    // Jamais le jeton ni le contenu dans les journaux.
    console.error("[agenda] Lecture :", (e as { code?: string })?.code);
    // 503 : l'agenda garde ses entretiens et réessaie plus tard.
    return new Response("Agenda momentanément indisponible", { status: 503 });
  }
}

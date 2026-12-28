// =========================================================================
// GET /api/gmail/echanges?candidature=<uuid> — derniers emails échangés avec les
// contacts d'une candidature
// -------------------------------------------------------------------------
// Lecture à la demande : rien n'est enregistré ni mis en cache. Les adresses
// viennent de la candidature en base, jamais du navigateur.
// =========================================================================

import type { NextRequest } from "next/server";
import type { Contact } from "@/lib/candidatures/types";
import {
  lireConnexion,
  lireJeton,
  marquerExpiree,
} from "@/lib/gmail/connexion";
import {
  AccesExpire,
  adressesRecherchables,
  gmailConfigure,
  listerEchanges,
  obtenirJetonAcces,
} from "@/lib/gmail/google";
import { json, noterErreur, utilisateurConnecte } from "@/lib/gmail/reponses";

// Un email arrivé juste avant la lecture peut ne pas être encore listé par
// Gmail : cette marge évite de le considérer comme vu.
const MARGE_MS = 60_000;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const { supabase, userId } = await utilisateurConnecte();
  if (!userId) return json({ etat: "erreur" }, 401);
  if (!gmailConfigure()) return json({ etat: "non_configure" });

  const id = request.nextUrl.searchParams.get("candidature") ?? "";
  if (!UUID.test(id)) return json({ etat: "erreur" }, 400);

  try {
    // Client de l'utilisateur (RLS active) ET filtre explicite sur son
    // identifiant : la candidature doit lui appartenir.
    const { data: candidature, error } = await supabase
      .from("candidatures")
      .select("contact_email, autres_contacts")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(`Lecture de la candidature : ${error.code}`);
    if (!candidature) return json({ etat: "erreur" }, 404);

    const connexion = await lireConnexion(userId);
    if (!connexion) return json({ etat: "non_connecte" });

    const adresses = adressesRecherchables(
      [
        candidature.contact_email ?? "",
        ...((candidature.autres_contacts ?? []) as Contact[]).map(
          (contact) => contact.email ?? "",
        ),
      ],
      connexion.emailGmail,
    );
    if (adresses.length === 0) return json({ etat: "aucun_email" });

    const jeton = lireJeton(userId, connexion);
    if (connexion.expiree || !jeton) return json({ etat: "expire" });

    try {
      const debut = Date.now();
      const jetonAcces = await obtenirJetonAcces(jeton);
      const echanges = await listerEchanges(
        jetonAcces,
        adresses,
        connexion.emailGmail,
      );
      const vuLe = Math.max(
        debut - MARGE_MS,
        ...echanges.filter((e) => e.sens === "recu").map((e) => e.date),
      );
      return json({ etat: "ok", echanges, vuLe });
    } catch (e) {
      if (!(e instanceof AccesExpire)) throw e;
      await marquerExpiree(userId, connexion);
      return json({ etat: "expire" });
    }
  } catch (e) {
    noterErreur("echanges", e);
    return json({ etat: "erreur" }, 502);
  }
}

// =========================================================================
// GET /api/gmail/nouvelles — candidatures dont un contact a écrit depuis la
// dernière consultation de leurs échanges
// -------------------------------------------------------------------------
// Ne lit que l'expéditeur et la date des emails. Ne modifie rien, et ne renvoie
// que des identifiants de candidatures : ni adresse, ni date, ni email.
// =========================================================================

import type { Contact } from "@/lib/candidatures/types";
import {
  lireConnexion,
  lireJeton,
  marquerExpiree,
} from "@/lib/gmail/connexion";
import {
  AccesExpire,
  adressesRecherchables,
  dernieresReceptions,
  obtenirJetonAcces,
  gmailConfigure,
} from "@/lib/gmail/google";
import { json, noterErreur, utilisateurConnecte } from "@/lib/gmail/reponses";

export async function GET() {
  const { supabase, userId } = await utilisateurConnecte();
  if (!userId) return json({ etat: "erreur" }, 401);
  if (!gmailConfigure()) return json({ etat: "non_connecte" });

  try {
    const connexion = await lireConnexion(userId);
    if (!connexion) return json({ etat: "non_connecte" });
    const jeton = lireJeton(userId, connexion);
    if (connexion.expiree || !jeton) return json({ etat: "expire" });

    const { data, error } = await supabase
      .from("candidatures")
      .select("id, contact_email, autres_contacts, echanges_vus_le")
      .eq("user_id", userId)
      // Au-delà de 1000 lignes (limite de Supabase), ce sont les plus anciennes
      // qui ne sont pas vérifiées.
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Lecture des candidatures : ${error.code}`);

    const candidatures = (data ?? []).map((ligne) => ({
      id: ligne.id as string,
      vuLe: Date.parse(ligne.echanges_vus_le),
      adresses: adressesRecherchables(
        [
          ligne.contact_email ?? "",
          ...((ligne.autres_contacts ?? []) as Contact[]).map(
            (contact) => contact.email ?? "",
          ),
        ],
        connexion.emailGmail,
      ),
    }));

    // Pour chaque adresse, la consultation la plus ancienne parmi les
    // candidatures où elle figure : inutile de chercher avant.
    const depuis = new Map<string, number>();
    for (const { vuLe, adresses } of candidatures)
      for (const adresse of adresses)
        depuis.set(adresse, Math.min(vuLe, depuis.get(adresse) ?? vuLe));
    if (depuis.size === 0) return json({ etat: "ok", ids: [] });

    try {
      const jetonAcces = await obtenirJetonAcces(jeton);
      const receptions = await dernieresReceptions(jetonAcces, depuis);
      const ids = candidatures
        .filter(({ vuLe, adresses }) =>
          adresses.some((a) => (receptions.get(a) ?? 0) > vuLe),
        )
        .map(({ id }) => id);
      return json({ etat: "ok", ids });
    } catch (e) {
      if (!(e instanceof AccesExpire)) throw e;
      await marquerExpiree(userId, connexion);
      return json({ etat: "expire" });
    }
  } catch (e) {
    noterErreur("nouvelles", e);
    return json({ etat: "erreur" }, 502);
  }
}

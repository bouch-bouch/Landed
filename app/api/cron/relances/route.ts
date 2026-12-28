// =========================================================================
// Route d'envoi des rappels de relance par email (tâche planifiée / "cron")
// -------------------------------------------------------------------------
// Cette route s'exécute UNIQUEMENT côté serveur. Une fois par jour, Vercel
// l'appelle automatiquement (voir vercel.json). Elle :
//   1. récupère toutes les relances « à faire » (date de relance <= aujourd'hui,
//      et statut différent de Refusé / Abandonné / Accepté) — pour TOUS les
//      utilisateurs, en contournant la sécurité par ligne (RLS) grâce à la
//      clé « service role » de Supabase ;
//   2. regroupe ces relances par utilisateur ;
//   3. envoie à chaque utilisateur concerné UN email récapitulatif (via Resend).
//
// Aucune donnée n'est modifiée : la route ne fait que lire et envoyer des
// emails. Aucune nouvelle colonne en base. On ne mémorise pas « déjà notifié »
// (récap quotidien simple, à affiner plus tard).
//
// SÉCURITÉ DES CLÉS : la clé « service role » est SECRÈTE. Elle n'est lue que
// côté serveur (process.env.SUPABASE_SERVICE_ROLE_KEY) et n'est JAMAIS envoyée
// au navigateur. Ne jamais la préfixer par NEXT_PUBLIC_.
// =========================================================================

import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { dateDuJourISO } from "@/lib/candidatures/filtres";
import { STATUTS_TERMINES } from "@/lib/candidatures/types";

// On force l'exécution « dynamique » (à chaque appel), jamais de mise en cache :
// c'est une tâche d'envoi d'emails, pas une page.
export const dynamic = "force-dynamic";

// Nombre de candidatures lues à la fois, et de lignes au maximum dans un email.
const TAILLE_PAGE = 1000;
const NB_LIGNES_EMAIL = 50;

// Journaux : uniquement l'étape et le code d'erreur, JAMAIS d'adresse email.
// On n'écrit donc ni l'objet d'erreur ni son message : ceux de Resend peuvent
// contenir une adresse.
function noterErreur(etape: string, code: unknown): void {
  console.error(`[cron/relances] ${etape} :`, code ?? "code inconnu");
}

// Forme (minimale) d'une candidature telle qu'on la lit ici en base.
type LigneRelance = {
  entreprise: string;
  poste: string | null;
  prochaine_action: string | null;
  date_prochaine_action: string | null;
};

// --- Petits utilitaires ----------------------------------------------------

// Échappe le texte saisi par l'utilisateur avant de l'insérer dans du HTML,
// pour éviter qu'un caractère comme « < » ne casse l'affichage de l'email.
function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Affiche une date "AAAA-MM-JJ" au format français "JJ/MM/AAAA".
function formaterDateFr(iso: string): string {
  const [annee, mois, jour] = iso.split("-");
  if (!annee || !mois || !jour) return iso;
  return `${jour}/${mois}/${annee}`;
}

// --- Construction de l'email (template HTML sobre, fidèle à la charte) ------
// Charte : fond crème (#FAF9F5), texte presque noir (#1A1A1A), accent orange
// (#D97706). On reste volontairement simple (compatible boîtes mail).
function construireEmailHtml(
  relances: LigneRelance[],
  compte: number, // Total, y compris les relances non listées
  lienApp: string,
): string {
  // Une ligne de tableau par relance : Entreprise — Poste — Date — Action.
  const lignes = relances
    .map((r) => {
      const entreprise = echapperHtml(r.entreprise || "—");
      const poste = echapperHtml(r.poste || "—");
      const date = r.date_prochaine_action
        ? formaterDateFr(r.date_prochaine_action)
        : "—";
      const action = r.prochaine_action
        ? echapperHtml(r.prochaine_action)
        : "<span style=\"color:#999;\">—</span>";
      return `
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;font-weight:600;">${entreprise}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;">${poste}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;white-space:nowrap;">${date}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;color:#444;">${action}</td>
        </tr>`;
    })
    .join("");

  const suite =
    compte > relances.length
      ? `<p style="font-size:14px;color:#444;margin:16px 0 0;">Et ${compte - relances.length} de plus dans Landed.</p>`
      : "";
  const motCompte =
    compte > 1 ? `${compte} relances` : `${compte} relance`;

  return `
  <!DOCTYPE html>
  <html lang="fr">
    <body style="margin:0;padding:0;background:#FAF9F5;">
      <div style="max-width:600px;margin:0 auto;padding:32px 20px;font-family:'Inter',Helvetica,Arial,sans-serif;color:#1A1A1A;">
        <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:600;margin:0 0 8px;">Landed</h1>
        <p style="font-size:15px;line-height:1.6;color:#444;margin:0 0 24px;">
          Bonjour 👋<br />
          Tu as <strong>${motCompte}</strong> à faire aujourd'hui. Voici le récapitulatif :
        </p>

        <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #EFEDE6;border-radius:8px;overflow:hidden;font-size:14px;">
          <thead>
            <tr style="background:#F4F2EC;text-align:left;">
              <th style="padding:12px 16px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#777;">Entreprise</th>
              <th style="padding:12px 16px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#777;">Poste</th>
              <th style="padding:12px 16px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#777;">Relance</th>
              <th style="padding:12px 16px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#777;">Action</th>
            </tr>
          </thead>
          <tbody>${lignes}</tbody>
        </table>
        ${suite}

        <div style="margin:28px 0 8px;">
          <a href="${lienApp}" style="display:inline-block;background:#D97706;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:8px;">
            Ouvrir Landed
          </a>
        </div>

        <p style="font-size:12px;color:#999;margin:24px 0 0;line-height:1.5;">
          Tu reçois cet email car tu as des relances en attente dans Landed.
        </p>
      </div>
    </body>
  </html>`;
}

// =========================================================================
// La route elle-même (méthode GET)
// =========================================================================
export async function GET(request: Request) {
  // --- 1. Sécurité : qui a le droit de déclencher cette route ? -----------
  // En PRODUCTION, on exige l'en-tête « Authorization: Bearer <CRON_SECRET> »
  // (Vercel Cron l'envoie automatiquement). En DÉVELOPPEMENT local, on autorise
  // le déclenchement sans token, pour pouvoir tester depuis le navigateur.
  const enProduction = process.env.NODE_ENV === "production";
  if (enProduction) {
    const secretAttendu = process.env.CRON_SECRET;
    const entete = request.headers.get("authorization");
    if (!secretAttendu || entete !== `Bearer ${secretAttendu}`) {
      return Response.json({ erreur: "Non autorisé" }, { status: 401 });
    }
  }

  // --- 2. Vérification des variables d'environnement nécessaires ----------
  const urlSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cleService = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cleResend = process.env.RESEND_API_KEY;

  if (!urlSupabase || !cleService || !cleResend) {
    return Response.json(
      { erreur: "Variables d'environnement manquantes côté serveur." },
      { status: 500 },
    );
  }

  // --- 3. Client Supabase « admin » (clé service role → contourne la RLS) -
  // Ce client voit les candidatures de TOUS les utilisateurs. Il ne gère pas
  // de session (pas de cookies) : c'est un accès serveur pur.
  const supabaseAdmin = createClient(urlSupabase, cleService, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const aujourdhui = dateDuJourISO();

  // Relances d'aujourd'hui ou passées, hors statuts terminés (Accepté / Refusé /
  // Abandonné) — même règle que dans l'app.
  const relancesDues = (colonnes: string) =>
    supabaseAdmin
      .from("candidatures")
      .select(colonnes)
      .not("date_prochaine_action", "is", null)
      .lte("date_prochaine_action", aujourdhui)
      .not("statut", "in", `("${STATUTS_TERMINES.join('","')}")`);

  // --- 4. Qui a des relances à faire, et combien ? -------------------------
  // Supabase limite le nombre de lignes par réponse (1000 par défaut) : on lit
  // page par page, en repartant du dernier identifiant lu, sinon des
  // utilisateurs seraient oubliés sans erreur. Aucun texte n'est lu ici : les
  // données d'un seul compte ne doivent pas pouvoir bloquer les autres.
  const parUtilisateur = new Map<string, number>();
  let relancesTrouvees = 0;
  let dernierId = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    const { data, error } = await relancesDues("id, user_id")
      .gt("id", dernierId)
      .order("id")
      .limit(TAILLE_PAGE)
      .overrideTypes<{ id: string; user_id: string }[], { merge: false }>();

    if (error) {
      noterErreur("Lecture des candidatures", error.code);
      return Response.json(
        { erreur: "Lecture des candidatures impossible." },
        { status: 500 },
      );
    }
    if (data.length === 0) break;
    dernierId = data[data.length - 1].id;
    relancesTrouvees += data.length;
    for (const { user_id } of data)
      parUtilisateur.set(user_id, (parUtilisateur.get(user_id) ?? 0) + 1);
  }

  // Cas vide : aucune relance due nulle part → on s'arrête proprement.
  if (parUtilisateur.size === 0) {
    return Response.json({
      message: "Aucune relance à envoyer aujourd'hui.",
      relancesTrouvees: 0,
      emailsEnvoyes: 0,
    });
  }

  // Lien vers l'app : on réutilise l'origine de la requête (le bon domaine en
  // production, localhost en développement) — pas besoin de variable dédiée.
  const lienApp = `${new URL(request.url).origin}/candidatures`;

  const resend = new Resend(cleResend);

  // --- 6. Envoi d'un email récapitulatif par utilisateur ------------------
  let emailsEnvoyes = 0;
  const erreurs: string[] = [];

  for (const [userId, compte] of parUtilisateur) {
    try {
      // Ses relances les plus anciennes d'abord.
      const { data: relances, error: erreurRelances } = await relancesDues(
        "entreprise, poste, prochaine_action, date_prochaine_action",
      )
        .eq("user_id", userId)
        .order("date_prochaine_action")
        .limit(NB_LIGNES_EMAIL)
        .overrideTypes<LigneRelance[], { merge: false }>();
      if (erreurRelances) {
        noterErreur("Lecture des relances", erreurRelances.code);
        erreurs.push(`Relances illisibles pour l'utilisateur ${userId}`);
        continue;
      }
      if (relances.length === 0) continue; // Traitées entre-temps

      // Récupère l'email de l'utilisateur via l'API admin de Supabase.
      const { data: utilisateur, error: erreurUser } =
        await supabaseAdmin.auth.admin.getUserById(userId);

      const email = utilisateur?.user?.email;
      if (erreurUser || !email) {
        noterErreur("Lecture du compte", erreurUser?.code ?? erreurUser?.status);
        erreurs.push(`Email introuvable pour l'utilisateur ${userId}`);
        continue;
      }

      // Envoi via Resend. Si ça échoue, on loggue et on continue avec les
      // autres utilisateurs (un échec ne fait pas planter toute la route).
      const { error: erreurEnvoi } = await resend.emails.send({
        from: "Landed <onboarding@resend.dev>",
        to: email,
        subject: "Tes relances à faire aujourd'hui — Landed",
        html: construireEmailHtml(relances, compte, lienApp),
      });

      if (erreurEnvoi) {
        noterErreur(
          "Envoi du rappel",
          `${erreurEnvoi.name} (${erreurEnvoi.statusCode ?? "sans réponse"})`,
        );
        erreurs.push(`Envoi échoué pour l'utilisateur ${userId}`);
        continue;
      }

      emailsEnvoyes += 1;
    } catch (e) {
      // Erreur inattendue sur cet utilisateur : on loggue et on continue.
      noterErreur("Erreur inattendue", e instanceof Error ? e.name : null);
      erreurs.push(`Erreur inattendue pour l'utilisateur ${userId}`);
    }
  }

  // --- 7. Réponse JSON courte (vérifiable depuis le navigateur) -----------
  return Response.json({
    message: "Traitement terminé.",
    relancesTrouvees,
    utilisateursConcernes: parUtilisateur.size,
    emailsEnvoyes,
    ...(erreurs.length > 0 ? { erreurs } : {}),
  });
}

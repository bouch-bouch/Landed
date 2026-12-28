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

// Statuts « terminés » pour lesquels on NE relance plus (Accepté / Refusé /
// Abandonné) — même règle que le filtre « Relances à faire » de l'app.
const SET_TERMINES = new Set<string>(STATUTS_TERMINES);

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
  user_id: string;
  entreprise: string;
  poste: string | null;
  statut: string;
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
  lienApp: string,
): string {
  // Une ligne de tableau par relance : Entreprise — Poste — Date — Action, des
  // plus anciennes aux plus récentes.
  const lignes = [...relances]
    .sort((a, b) =>
      (a.date_prochaine_action ?? "").localeCompare(
        b.date_prochaine_action ?? "",
      ),
    )
    .slice(0, NB_LIGNES_EMAIL)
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

  const compte = relances.length;
  const suite =
    compte > NB_LIGNES_EMAIL
      ? `<p style="font-size:14px;color:#444;margin:16px 0 0;">Et ${compte - NB_LIGNES_EMAIL} de plus dans Landed.</p>`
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

  // --- 4. Récupération des relances « à faire » ---------------------------
  // On ne prend que les candidatures avec une date de relance renseignée et
  // dont la date est aujourd'hui ou passée, hors statuts terminés.
  //
  // Supabase limite le nombre de lignes par réponse (1000 par défaut) : on lit
  // donc page par page, sinon des utilisateurs seraient oubliés sans erreur.
  const relances: LigneRelance[] = [];
  for (let lues = 0; ; ) {
    const { data, error } = await supabaseAdmin
      .from("candidatures")
      .select(
        "user_id, entreprise, poste, statut, prochaine_action, date_prochaine_action",
      )
      .not("date_prochaine_action", "is", null)
      .lte("date_prochaine_action", aujourdhui)
      .not("statut", "in", `("${STATUTS_TERMINES.join('","')}")`)
      .order("id")
      .range(lues, lues + TAILLE_PAGE - 1);

    if (error) {
      noterErreur("Lecture des candidatures", error.code);
      return Response.json(
        { erreur: "Lecture des candidatures impossible." },
        { status: 500 },
      );
    }
    if (data.length === 0) break;
    lues += data.length;

    // Filtre de sécurité en JS : on retire les candidatures terminées
    // (Accepté / Refusé / Abandonné) — même règle que dans l'app.
    relances.push(...data.filter((ligne) => !SET_TERMINES.has(ligne.statut)));
  }

  // --- 5. Regroupement par utilisateur ------------------------------------
  const parUtilisateur = new Map<string, LigneRelance[]>();
  for (const ligne of relances) {
    const liste = parUtilisateur.get(ligne.user_id) ?? [];
    liste.push(ligne);
    parUtilisateur.set(ligne.user_id, liste);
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

  for (const [userId, listeRelances] of parUtilisateur) {
    try {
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
        html: construireEmailHtml(listeRelances, lienApp),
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
    relancesTrouvees: relances.length,
    utilisateursConcernes: parUtilisateur.size,
    emailsEnvoyes,
    ...(erreurs.length > 0 ? { erreurs } : {}),
  });
}

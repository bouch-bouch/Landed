// =========================================================================
// Route d'envoi des rappels par email (tâche planifiée / "cron")
// -------------------------------------------------------------------------
// Cette route s'exécute UNIQUEMENT côté serveur. Une fois par jour, Vercel
// l'appelle automatiquement (voir vercel.json). Pour TOUS les utilisateurs, elle :
//   1. repère les relances « à faire » (date <= aujourd'hui) et les entretiens
//      d'aujourd'hui et de demain, hors candidatures terminées (Accepté / Refusé
//      / Abandonné) ;
//   2. envoie à chaque utilisateur concerné UN SEUL email récapitulatif (via
//      Resend ; contenu dans lib/rappels/email.ts).
//
// Un entretien est donc rappelé la veille, puis le matin même.
//
// Aucune donnée n'est modifiée : la route ne fait que lire et envoyer des
// emails. On ne mémorise pas « déjà notifié » (récap quotidien simple).
//
// SÉCURITÉ DES CLÉS : la clé « service role » est SECRÈTE et contourne la
// sécurité par ligne (RLS). Elle n'est lue que côté serveur et n'est JAMAIS
// envoyée au navigateur. Ne jamais la préfixer par NEXT_PUBLIC_.
// =========================================================================

import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { adresseDuSite } from "@/lib/adresse";
import { dateDuJourISO } from "@/lib/candidatures/filtres";
import { STATUTS_TERMINES } from "@/lib/candidatures/types";
import { ajouterJours, dansFuseau } from "@/lib/entretiens/dates";
import type { FormatEntretien } from "@/lib/entretiens/types";
import { langueDuCompte } from "@/lib/i18n/langues";
import {
  construireEmail,
  objetEmail,
  type EntretienRappel,
  type Relance,
} from "@/lib/rappels/email";

// On force l'exécution « dynamique » (à chaque appel), jamais de mise en cache :
// c'est une tâche d'envoi d'emails, pas une page.
export const dynamic = "force-dynamic";

// Nombre de candidatures lues à la fois, et de lignes au maximum dans un email.
const TAILLE_PAGE = 1000;
const NB_LIGNES_EMAIL = 50;
const NB_ENTRETIENS_EMAIL = 10;
const NB_ESSAIS_ENVOI = 4;

const JOUR_MS = 24 * 3600 * 1000;
const PREMIER_ID = "00000000-0000-0000-0000-000000000000";

// Journaux : uniquement l'étape et le code d'erreur, JAMAIS d'adresse email.
// On n'écrit donc ni l'objet d'erreur ni son message : ceux de Resend peuvent
// contenir une adresse.
function noterErreur(etape: string, code: unknown): void {
  console.error(`[cron/relances] ${etape} :`, code ?? "code inconnu");
}

// Entretien repéré : juste de quoi savoir s'il a lieu aujourd'hui ou demain.
type EntretienProche = {
  id: string;
  quand: EntretienRappel["quand"];
};

// Ce qu'il y a à rappeler à un utilisateur.
type Rappel = { nbRelances: number; entretiens: EntretienProche[] };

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
  const parUtilisateur = new Map<string, Rappel>();
  const rappelDe = (userId: string): Rappel => {
    const existant = parUtilisateur.get(userId);
    if (existant) return existant;
    const nouveau: Rappel = { nbRelances: 0, entretiens: [] };
    parUtilisateur.set(userId, nouveau);
    return nouveau;
  };
  let relancesTrouvees = 0;
  let dernierId = PREMIER_ID;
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
    for (const { user_id } of data) rappelDe(user_id).nbRelances += 1;
  }

  // --- 5. Qui a un entretien aujourd'hui ou demain ? ----------------------
  // « Aujourd'hui » et « demain » se jugent dans le fuseau de l'entretien. On
  // lit donc un peu large, puis on trie. Un échec ici n'empêche pas les relances
  // de partir.
  const maintenant = Date.now();
  const erreurs: string[] = [];
  let entretiensTrouves = 0;
  dernierId = PREMIER_ID;
  for (;;) {
    const { data, error } = await supabaseAdmin
      .from("entretiens")
      .select("id, user_id, debut, fuseau")
      .gte("debut", new Date(maintenant).toISOString())
      .lte("debut", new Date(maintenant + 2 * JOUR_MS).toISOString())
      .gt("id", dernierId)
      .order("id")
      .limit(TAILLE_PAGE);

    if (error) {
      noterErreur("Lecture des entretiens", error.code);
      erreurs.push("Entretiens illisibles");
      break;
    }
    if (data.length === 0) break;
    dernierId = data[data.length - 1].id;
    for (const { id, user_id, debut, fuseau } of data) {
      const jour = dansFuseau(debut, fuseau).date;
      const jourMeme = dansFuseau(maintenant, fuseau).date;
      const quand =
        jour === jourMeme
          ? "aujourd'hui"
          : jour === ajouterJours(jourMeme, 1)
            ? "demain"
            : null;
      if (!quand) continue;
      entretiensTrouves += 1;
      rappelDe(user_id).entretiens.push({ id, quand });
    }
  }

  // Cas vide : rien à rappeler à personne → on s'arrête proprement.
  if (parUtilisateur.size === 0) {
    return Response.json({
      message: "Aucun rappel à envoyer aujourd'hui.",
      relancesTrouvees: 0,
      entretiensTrouves: 0,
      emailsEnvoyes: 0,
      ...(erreurs.length > 0 ? { erreurs } : {}),
    });
  }

  // Lien vers l'app : l'adresse du site si elle est renseignée, sinon celle de la
  // requête. Vercel appelle cette route par son adresse technique, pas la nôtre.
  const origine = adresseDuSite() ?? new URL(request.url).origin;

  const resend = new Resend(cleResend);

  // Resend limite le nombre d'envois par seconde : au-delà, il refuse et l'email
  // serait perdu jusqu'au lendemain. On attend alors un peu, puis on réessaie.
  async function envoyer(message: Parameters<typeof resend.emails.send>[0]) {
    for (let essai = 1; ; essai++) {
      const resultat = await resend.emails.send(message);
      if (
        resultat.error?.name !== "rate_limit_exceeded" ||
        essai === NB_ESSAIS_ENVOI
      )
        return resultat;
      await new Promise((fin) => setTimeout(fin, essai * 1000));
    }
  }

  // --- 6. Envoi d'un email récapitulatif par utilisateur ------------------
  let emailsEnvoyes = 0;

  // Détail des entretiens d'un utilisateur, sans ceux des candidatures terminées.
  async function lireEntretiens(
    userId: string,
    proches: EntretienProche[],
  ): Promise<EntretienRappel[]> {
    if (proches.length === 0) return [];
    const { data, error } = await supabaseAdmin
      .from("entretiens")
      .select(
        "id, candidature_id, debut, fuseau, duree_minutes, format, lieu, interlocuteurs, notes",
      )
      .eq("user_id", userId)
      .in("id", proches.slice(0, 100).map(({ id }) => id))
      .order("debut");
    if (error) throw error;
    const candidatures = await supabaseAdmin
      .from("candidatures")
      .select("id, entreprise, poste, statut")
      .eq("user_id", userId)
      .in("id", [...new Set(data.map((e) => e.candidature_id))]);
    if (candidatures.error) throw candidatures.error;

    const quandParId = new Map(proches.map(({ id, quand }) => [id, quand]));
    const parId = new Map(candidatures.data.map((c) => [c.id, c]));
    return data.flatMap((e) => {
      const candidature = parId.get(e.candidature_id);
      const quand = quandParId.get(e.id);
      if (
        !candidature ||
        !quand ||
        (STATUTS_TERMINES as readonly string[]).includes(candidature.statut)
      )
        return [];
      return [
        {
          entreprise: candidature.entreprise,
          poste: candidature.poste ?? "",
          quand,
          heure: dansFuseau(e.debut, e.fuseau).heure,
          fuseau: e.fuseau,
          dureeMinutes: e.duree_minutes,
          format: e.format as FormatEntretien,
          lieu: e.lieu,
          interlocuteurs: e.interlocuteurs,
          notes: e.notes,
        },
      ];
    });
  }

  // Relances d'un utilisateur, les plus anciennes d'abord.
  async function lireRelances(userId: string): Promise<Relance[]> {
    const { data, error } = await relancesDues(
      "entreprise, poste, prochaine_action, date_prochaine_action",
    )
      .eq("user_id", userId)
      .order("date_prochaine_action")
      .limit(NB_LIGNES_EMAIL)
      .overrideTypes<Relance[], { merge: false }>();
    if (error) throw error;
    return data;
  }

  // Lecture d'une des deux parties : si elle échoue, on envoie quand même l'autre.
  async function sansBloquer<T>(etape: string, lecture: Promise<T[]>) {
    try {
      return await lecture;
    } catch (e) {
      noterErreur(etape, (e as { code?: string })?.code);
      erreurs.push(etape);
      return [];
    }
  }

  for (const [userId, rappel] of parUtilisateur) {
    try {
      const entretiens = await sansBloquer(
        "Lecture des entretiens d'un utilisateur",
        lireEntretiens(userId, rappel.entretiens),
      );
      const relances =
        rappel.nbRelances > 0
          ? await sansBloquer(
              "Lecture des relances d'un utilisateur",
              lireRelances(userId),
            )
          : [];
      // Rien à dire : traité entre-temps, ou candidature terminée.
      if (entretiens.length === 0 && relances.length === 0) continue;

      // Récupère l'email de l'utilisateur via l'API admin de Supabase.
      const { data: utilisateur, error: erreurUser } =
        await supabaseAdmin.auth.admin.getUserById(userId);

      const email = utilisateur?.user?.email;
      if (erreurUser || !email) {
        noterErreur("Lecture du compte", erreurUser?.code ?? erreurUser?.status);
        erreurs.push(`Email introuvable pour l'utilisateur ${userId}`);
        continue;
      }

      const langue = langueDuCompte(utilisateur.user);

      // Envoi via Resend. Si ça échoue, on loggue et on continue avec les
      // autres utilisateurs (un échec ne fait pas planter toute la route).
      const { error: erreurEnvoi } = await envoyer({
        from: process.env.EMAIL_EXPEDITEUR || "Landed <onboarding@resend.dev>",
        to: email,
        subject: objetEmail(entretiens, langue),
        html: construireEmail({
          entretiens: entretiens.slice(0, NB_ENTRETIENS_EMAIL),
          nbEntretiens: entretiens.length,
          relances,
          nbRelances: relances.length > 0 ? rappel.nbRelances : 0,
          origine,
          langue,
        }),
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
    entretiensTrouves,
    utilisateursConcernes: parUtilisateur.size,
    emailsEnvoyes,
    ...(erreurs.length > 0 ? { erreurs } : {}),
  });
}

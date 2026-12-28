// =========================================================================
// Lien personnel d'une IA, et journal de ce qu'elle a fait (serveur uniquement)
// -------------------------------------------------------------------------
// Le lien contient un jeton secret de 64 caractères. La base n'en garde que
// l'empreinte (SHA-256) : même en lisant la base, on ne peut pas le retrouver.
//
// Ces fonctions utilisent la clé « service role », qui ignore la RLS. « userId »
// vient TOUJOURS de la session vérifiée ou du jeton, jamais d'un paramètre.
// =========================================================================

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { creerClientAdmin } from "@/lib/supabase/admin";
import type { LigneJournal, StatutIa } from "./types";

export const FORMAT_JETON = /^[0-9a-f]{64}$/;

const NB_JOURNAL_AFFICHE = 20;
const CONSERVATION_JOURNAL_MS = 90 * 24 * 3600 * 1000;
const PRECISION_UTILISATION_MS = 60_000;

// Codes renvoyés quand la table n'existe pas (migration non exécutée).
const TABLE_ABSENTE = ["PGRST205", "42P01"];

const empreinte = (jeton: string) =>
  createHash("sha256").update(jeton).digest("hex");

// --- Lien -------------------------------------------------------------------

// Crée le lien. S'il en existait un, il est remplacé et cesse de fonctionner.
export async function creerLien(
  userId: string,
  peutModifier: boolean,
): Promise<string> {
  const jeton = randomBytes(32).toString("hex");
  const { error } = await creerClientAdmin().from("ia_liens").upsert({
    user_id: userId,
    empreinte: empreinte(jeton),
    peut_modifier: peutModifier,
    created_at: new Date().toISOString(),
    derniere_utilisation: null,
  });
  if (error) throw new Error(`Création du lien IA : ${error.code}`);
  return jeton;
}

export async function changerDroits(
  userId: string,
  peutModifier: boolean,
): Promise<void> {
  const { error } = await creerClientAdmin()
    .from("ia_liens")
    .update({ peut_modifier: peutModifier })
    .eq("user_id", userId);
  if (error) throw new Error(`Droits du lien IA : ${error.code}`);
}

export async function supprimerLien(userId: string): Promise<void> {
  const { error } = await creerClientAdmin()
    .from("ia_liens")
    .delete()
    .eq("user_id", userId);
  if (error) throw new Error(`Suppression du lien IA : ${error.code}`);
}

// À qui appartient ce jeton ? null s'il est inconnu ou désactivé.
export async function trouverAcces(
  jeton: string,
): Promise<{ userId: string; peutModifier: boolean } | null> {
  if (!FORMAT_JETON.test(jeton)) return null;
  const supabase = creerClientAdmin();
  const { data, error } = await supabase
    .from("ia_liens")
    .select("user_id, peut_modifier, derniere_utilisation")
    .eq("empreinte", empreinte(jeton))
    .maybeSingle();
  if (error) throw new Error(`Lecture du lien IA : ${error.code}`);
  if (!data) return null;

  // Une écriture par minute au plus. Un échec ici n'empêche rien.
  const derniere = Date.parse(data.derniere_utilisation ?? "") || 0;
  if (Date.now() - derniere > PRECISION_UTILISATION_MS)
    await supabase
      .from("ia_liens")
      .update({ derniere_utilisation: new Date().toISOString() })
      .eq("user_id", data.user_id);

  return { userId: data.user_id, peutModifier: data.peut_modifier };
}

export async function lireStatut(userId: string): Promise<StatutIa> {
  const supabase = creerClientAdmin();
  const [lien, journal] = await Promise.all([
    supabase
      .from("ia_liens")
      .select("peut_modifier, derniere_utilisation")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("ia_journal")
      .select("id, action, titre, detail, date:created_at")
      .eq("user_id", userId)
      .order("id", { ascending: false })
      .limit(NB_JOURNAL_AFFICHE),
  ]);
  const erreur = lien.error ?? journal.error;
  if (erreur && TABLE_ABSENTE.includes(erreur.code))
    return { etat: "non_installe" };
  if (erreur) throw new Error(`Statut du lien IA : ${erreur.code}`);

  const lignes = journal.data as LigneJournal[];
  return lien.data
    ? {
        etat: "actif",
        peutModifier: lien.data.peut_modifier,
        derniereUtilisation: lien.data.derniere_utilisation,
        journal: lignes,
      }
    : { etat: "sans_lien", journal: lignes };
}

// --- Journal ----------------------------------------------------------------

// Un échec est seulement noté : l'action, elle, a bien eu lieu.
export async function noterAuJournal(
  userId: string,
  lignes: Pick<LigneJournal, "action" | "titre" | "detail">[],
): Promise<void> {
  const supabase = creerClientAdmin();
  const { error } = await supabase.from("ia_journal").insert(
    lignes.map((l) => ({
      user_id: userId,
      action: l.action,
      titre: l.titre.slice(0, 500),
      detail: l.detail.slice(0, 5000),
    })),
  );
  if (error) console.error("[ia/journal]", error.code);
  await supabase
    .from("ia_journal")
    .delete()
    .eq("user_id", userId)
    .lt(
      "created_at",
      new Date(Date.now() - CONSERVATION_JOURNAL_MS).toISOString(),
    );
}

// Candidatures ajoutées par l'IA depuis 24 heures (garde-fou).
export async function nbAjoutsDuJour(userId: string): Promise<number> {
  const { count, error } = await creerClientAdmin()
    .from("ia_journal")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("action", "ajout")
    .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  if (error) throw new Error(`Lecture du journal : ${error.code}`);
  return count ?? 0;
}

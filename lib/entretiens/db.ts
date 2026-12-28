// =========================================================================
// Accès aux entretiens et au lien d'agenda dans Supabase
// -------------------------------------------------------------------------
// Chacun n'accède qu'aux siens (RLS, cf. supabase/migration_agenda.sql).
// =========================================================================

import { creerClientNavigateur } from "@/lib/supabase/client";
import {
  FORMATS_ENTRETIEN,
  type Entretien,
  type EntretienSansId,
} from "./types";

const TABLE = "entretiens";
const TABLE_LIENS = "agenda_liens";
const COLONNES =
  "id, candidature_id, debut, fuseau, duree_minutes, format, lieu, interlocuteurs, notes";

export type LigneEntretien = {
  id: string;
  candidature_id: string;
  debut: string;
  fuseau: string;
  duree_minutes: number;
  format: string;
  lieu: string;
  interlocuteurs: string;
  notes: string;
};

export function ligneVersEntretien(ligne: LigneEntretien): Entretien {
  return {
    id: ligne.id,
    candidatureId: ligne.candidature_id,
    debut: ligne.debut,
    fuseau: ligne.fuseau,
    dureeMinutes: ligne.duree_minutes,
    // Format inconnu (écrit autrement que par Landed) : valeur la plus neutre.
    format: FORMATS_ENTRETIEN.find((f) => f === ligne.format) ?? "Sur place",
    lieu: ligne.lieu,
    interlocuteurs: ligne.interlocuteurs,
    notes: ligne.notes,
  };
}

// Les champs absents (« undefined ») ne sont pas envoyés, donc pas modifiés.
function entretienVersLigne(entretien: Partial<EntretienSansId>) {
  return {
    candidature_id: entretien.candidatureId,
    debut: entretien.debut,
    fuseau: entretien.fuseau,
    duree_minutes: entretien.dureeMinutes,
    format: entretien.format,
    lieu: entretien.lieu,
    interlocuteurs: entretien.interlocuteurs,
    notes: entretien.notes,
  };
}

export async function listerEntretiens(): Promise<Entretien[]> {
  const { data, error } = await creerClientNavigateur()
    .from(TABLE)
    .select(COLONNES)
    // Les plus récents d'abord : au-delà de 1000 lignes (limite de Supabase), ce
    // sont de vieux entretiens qui manqueraient, jamais les prochains.
    .order("debut", { ascending: false });
  if (error) throw error;
  return (data as LigneEntretien[]).map(ligneVersEntretien);
}

// L'identifiant est choisi par l'appelant et réutilisé à chaque essai : si la
// réponse d'un premier essai s'est perdue, l'entretien existe déjà et on le met à
// jour au lieu de le créer en double.
export async function insererEntretien(
  id: string,
  entretien: EntretienSansId,
): Promise<Entretien> {
  const { data, error } = await creerClientNavigateur()
    .from(TABLE)
    .insert({ id, ...entretienVersLigne(entretien) })
    .select(COLONNES)
    .single();
  if (error?.code === "23505") return majEntretien(id, entretien);
  if (error) throw error;
  return ligneVersEntretien(data as LigneEntretien);
}

// Modifie les champs fournis (les autres ne sont pas touchés).
export async function majEntretien(
  id: string,
  entretien: Partial<EntretienSansId>,
): Promise<Entretien> {
  const { data, error } = await creerClientNavigateur()
    .from(TABLE)
    .update(entretienVersLigne(entretien))
    .eq("id", id)
    .select(COLONNES)
    .single();
  if (error) throw error;
  return ligneVersEntretien(data as LigneEntretien);
}

export async function supprimerEntretien(id: string): Promise<void> {
  const { error } = await creerClientNavigateur()
    .from(TABLE)
    .delete()
    .eq("id", id);
  if (error) throw error;
}

// --- Lien d'agenda --------------------------------------------------------

// Jeton secret du lien, ou null s'il n'a pas été créé.
export async function lireJetonAgenda(): Promise<string | null> {
  const { data, error } = await creerClientNavigateur()
    .from(TABLE_LIENS)
    .select("jeton")
    .maybeSingle();
  if (error) throw error;
  return data?.jeton ?? null;
}

export async function creerJetonAgenda(userId: string): Promise<string> {
  // Le jeton est tiré au hasard par la base, jamais choisi ici.
  const { data, error } = await creerClientNavigateur()
    .from(TABLE_LIENS)
    .insert({ user_id: userId })
    .select("jeton")
    .single();
  if (error) throw error;
  return data.jeton;
}

export async function supprimerJetonAgenda(userId: string): Promise<void> {
  const { error } = await creerClientNavigateur()
    .from(TABLE_LIENS)
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}

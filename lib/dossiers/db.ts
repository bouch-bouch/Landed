// =========================================================================
// Accès aux dossiers dans Supabase (lecture / écriture)
// -------------------------------------------------------------------------
// Les dossiers sont stockés dans la table « dossiers » de Supabase. Chaque
// utilisateur ne voit que les siens (grâce au RLS — cf. supabase/migration_dossiers.sql).
// =========================================================================

import { creerClientNavigateur } from "@/lib/supabase/client";
import type { Dossier } from "./types";

const TABLE = "dossiers";

// Forme d'une ligne telle qu'elle existe dans la base de données.
type LigneBdd = {
  id: string;
  nom: string;
};

function ligneVersDossier(ligne: LigneBdd): Dossier {
  return { id: ligne.id, nom: ligne.nom };
}

// Récupère tous les dossiers de l'utilisateur connecté, triés par ordre
// de création (les plus anciens en premier — ordre stable et naturel).
export async function listerDossiers(): Promise<Dossier[]> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, nom")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((ligne) => ligneVersDossier(ligne as LigneBdd));
}

// Ajoute un dossier et renvoie la version enregistrée (avec son id).
// On ne renseigne PAS user_id : la base le remplit automatiquement avec
// l'utilisateur connecté (cf. valeur par défaut « auth.uid() » côté SQL).
export async function insererDossier(nom: string): Promise<Dossier> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ nom })
    .select("id, nom")
    .single();

  if (error) throw error;
  return ligneVersDossier(data as LigneBdd);
}

// Renomme un dossier existant et renvoie la version enregistrée.
export async function renommerDossier(
  id: string,
  nom: string,
): Promise<Dossier> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .update({ nom })
    .eq("id", id)
    .select("id, nom")
    .single();

  if (error) throw error;
  return ligneVersDossier(data as LigneBdd);
}

// Supprime un dossier. Grâce à « ON DELETE SET NULL » défini dans le SQL,
// les candidatures qui étaient dans ce dossier repassent automatiquement
// « sans dossier » — elles ne sont JAMAIS supprimées.
export async function supprimerDossier(id: string): Promise<void> {
  const supabase = creerClientNavigateur();
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw error;
}

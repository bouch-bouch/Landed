// =========================================================================
// Accès aux candidatures dans Supabase (lecture / écriture)
// -------------------------------------------------------------------------
// Remplace l'ancienne sauvegarde dans le navigateur (localStorage). Les
// candidatures sont désormais stockées dans la table « candidatures » de
// Supabase, et chaque utilisateur ne voit que les siennes (grâce au RLS).
//
// Ce fichier fait aussi la « traduction » entre :
//   - les noms de champs de l'app  (camelCase : typeContrat, dateCandidature…)
//   - les noms de colonnes en base (snake_case : type_contrat, date_candidature…)
// =========================================================================

import { creerClientNavigateur } from "@/lib/supabase/client";
import { STATUTS } from "./types";
import type {
  Candidature,
  CandidatureSansId,
  Contact,
  NiveauInteret,
  Source,
  Statut,
  TypeContrat,
} from "./types";

const TABLE = "candidatures";

// Ensemble des statuts valides actuels (lookup O(1) pour la sécurité).
const STATUTS_VALIDES = new Set<string>(STATUTS);

// Remappe les anciennes valeurs de statut (avant la simplification de la
// Phase 6) vers les nouvelles. Évite que des candidatures historiques
// disparaissent de l'affichage ou tombent dans une colonne Kanban inconnue.
//
// Quand l'utilisateur sauvegarde une telle candidature, la valeur remappée
// est réécrite en base — la migration se fait donc « au fil de l'eau ».
function remapperStatut(brut: string): Statut {
  // Les 4 anciens statuts d'entretien → unique « Entretien ».
  if (
    brut === "Entretien RH" ||
    brut === "Entretien technique" ||
    brut === "Entretien final" ||
    brut === "Étude de cas"
  ) {
    return "Entretien";
  }
  // Valeur reconnue : on la garde telle quelle.
  if (STATUTS_VALIDES.has(brut)) return brut as Statut;
  // Valeur totalement inattendue : on défaut à « À postuler » pour que la
  // candidature reste visible et corrigeable depuis le formulaire.
  return "À postuler";
}

// Forme d'une ligne telle qu'elle existe dans la base de données.
type LigneBdd = {
  id: string;
  entreprise: string;
  poste: string;
  type_contrat: string;
  localisation: string | null;
  statut: string;
  date_candidature: string | null;
  source: string;
  prochaine_action: string | null;
  date_prochaine_action: string | null;
  niveau_interet: string;
  remuneration: string | null;
  lien_offre: string | null;
  contact_nom: string | null;
  contact_email: string | null;
  autres_contacts: Contact[] | null;
  notes: string | null;
  dossier_id: string | null;
  cv_id: string | null;
};

// Base de données → objet « Candidature » utilisé dans l'app.
// (Les colonnes vides, stockées « null », deviennent des chaînes vides.)
function ligneVersCandidature(ligne: LigneBdd): Candidature {
  return {
    id: ligne.id,
    entreprise: ligne.entreprise,
    poste: ligne.poste,
    typeContrat: ligne.type_contrat as TypeContrat,
    localisation: ligne.localisation ?? "",
    statut: remapperStatut(ligne.statut),
    dateCandidature: ligne.date_candidature ?? "",
    source: ligne.source as Source,
    prochaineAction: ligne.prochaine_action ?? "",
    dateProchaineAction: ligne.date_prochaine_action ?? "",
    niveauInteret: ligne.niveau_interet as NiveauInteret,
    remuneration: ligne.remuneration ?? "",
    lienOffre: ligne.lien_offre ?? "",
    contactNom: ligne.contact_nom ?? "",
    contactEmail: ligne.contact_email ?? "",
    autresContacts: ligne.autres_contacts ?? [],
    notes: ligne.notes ?? "",
    dossierId: ligne.dossier_id,
    cvId: ligne.cv_id,
  };
}

// Objet du formulaire → colonnes de la base de données.
// Les champs « date » vides doivent être enregistrés comme « null » (une date
// vide n'est pas valide en base). On ne renseigne PAS user_id : la base le
// remplit automatiquement avec l'utilisateur connecté.
function candidatureVersLigne(donnees: CandidatureSansId) {
  return {
    entreprise: donnees.entreprise,
    poste: donnees.poste,
    type_contrat: donnees.typeContrat,
    localisation: donnees.localisation,
    statut: donnees.statut,
    date_candidature: donnees.dateCandidature || null,
    source: donnees.source,
    prochaine_action: donnees.prochaineAction,
    date_prochaine_action: donnees.dateProchaineAction || null,
    niveau_interet: donnees.niveauInteret,
    remuneration: donnees.remuneration,
    lien_offre: donnees.lienOffre,
    contact_nom: donnees.contactNom,
    contact_email: donnees.contactEmail,
    autres_contacts: donnees.autresContacts,
    notes: donnees.notes,
    dossier_id: donnees.dossierId, // « null » = candidature non classée
    cv_id: donnees.cvId, // « null » = aucun CV associé
  };
}

// Récupère toutes les candidatures de l'utilisateur connecté (plus récentes
// en premier).
export async function listerCandidatures(): Promise<Candidature[]> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((ligne) => ligneVersCandidature(ligne as LigneBdd));
}

// Ajoute une candidature et renvoie la version enregistrée (avec son id).
export async function insererCandidature(
  donnees: CandidatureSansId,
): Promise<Candidature> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .insert(candidatureVersLigne(donnees))
    .select()
    .single();

  if (error) throw error;
  return ligneVersCandidature(data as LigneBdd);
}

// Modifie une candidature existante et renvoie la version enregistrée.
export async function majCandidature(
  id: string,
  donnees: CandidatureSansId,
): Promise<Candidature> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .update(candidatureVersLigne(donnees))
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return ligneVersCandidature(data as LigneBdd);
}

// --- Lien entre candidatures et CV ----------------------------------------

// Candidatures qui utilisent un CV donné (pour prévenir avant de le remplacer
// ou de le supprimer). Lues en base, et non dans la liste affichée, qui peut
// dater si l'app est ouverte dans deux onglets.
export async function listerCandidaturesUtilisantCv(
  cvId: string,
): Promise<{ id: string; entreprise: string }[]> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, entreprise")
    .eq("cv_id", cvId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

// Associe à un nouveau CV toutes les candidatures qui utilisaient l'ancien.
export async function changerCvDesCandidatures(
  ancienCvId: string,
  nouveauCvId: string,
): Promise<void> {
  const supabase = creerClientNavigateur();
  const { error } = await supabase
    .from(TABLE)
    .update({ cv_id: nouveauCvId })
    .eq("cv_id", ancienCvId);
  if (error) throw error;
}

// Supprime une candidature.
export async function supprimerCandidature(id: string): Promise<void> {
  const supabase = creerClientNavigateur();
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw error;
}

// Supprime plusieurs candidatures d'un coup, par leurs identifiants. Un seul
// appel à la base : « delete where id in (...) ». La RLS s'applique toujours
// — un utilisateur ne peut supprimer que les siennes.
export async function supprimerCandidatures(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const supabase = creerClientNavigateur();
  const { error } = await supabase.from(TABLE).delete().in("id", ids);
  if (error) throw error;
}

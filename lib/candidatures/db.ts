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

// Lignes lues à la fois, et identifiants au maximum dans une suppression (ils sont
// dans l'adresse de la demande, dont la longueur est limitée).
const TAILLE_PAGE = 1000;
const TAILLE_LOT = 100;

// Ensemble des statuts valides actuels (lookup O(1) pour la sécurité).
const STATUTS_VALIDES = new Set<string>(STATUTS);

// Remappe les anciennes valeurs de statut (avant la simplification de la
// Phase 6) vers les nouvelles. Évite que des candidatures historiques
// disparaissent de l'affichage ou tombent dans une colonne Kanban inconnue.
//
// L'ancienne valeur reste en base jusqu'au prochain changement de statut.
export function remapperStatut(brut: string): Statut {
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

// Champ de l'app → colonne de la base de données. On ne renseigne PAS user_id :
// la base le remplit automatiquement avec l'utilisateur connecté.
const COLONNES: Record<keyof CandidatureSansId, string> = {
  entreprise: "entreprise",
  poste: "poste",
  typeContrat: "type_contrat",
  localisation: "localisation",
  statut: "statut",
  dateCandidature: "date_candidature",
  source: "source",
  prochaineAction: "prochaine_action",
  dateProchaineAction: "date_prochaine_action",
  niveauInteret: "niveau_interet",
  remuneration: "remuneration",
  lienOffre: "lien_offre",
  contactNom: "contact_nom",
  contactEmail: "contact_email",
  autresContacts: "autres_contacts",
  notes: "notes",
  dossierId: "dossier_id", // « null » = candidature non classée
  cvId: "cv_id", // « null » = aucun CV associé
};
const CHAMPS = Object.keys(COLONNES) as (keyof CandidatureSansId)[];

// Champs fournis → colonnes. Une date vide n'est pas valide en base : elle est
// enregistrée comme « null ».
function candidatureVersLigne(donnees: Partial<CandidatureSansId>) {
  return Object.fromEntries(
    CHAMPS.filter((champ) => champ in donnees).map((champ) => [
      COLONNES[champ],
      champ === "dateCandidature" || champ === "dateProchaineAction"
        ? donnees[champ] || null
        : donnees[champ],
    ]),
  );
}

// Ne garde que les champs réellement modifiés. On n'enregistre que ceux-là :
// renvoyer toute la candidature effacerait ce qui a été changé entre-temps
// ailleurs (autre onglet, remplacement d'un CV depuis Profil…).
//
// « dejaEnvoyes » : champs d'un essai précédent en échec. La base les a
// peut-être reçus malgré tout (réponse perdue) : on les renvoie toujours.
export function champsModifies(
  avant: CandidatureSansId,
  apres: CandidatureSansId,
  dejaEnvoyes: ReadonlySet<string>,
): Partial<CandidatureSansId> {
  return Object.fromEntries(
    CHAMPS.filter(
      (champ) =>
        dejaEnvoyes.has(champ) ||
        JSON.stringify(avant[champ]) !== JSON.stringify(apres[champ]),
    ).map((champ) => [champ, apres[champ]]),
  );
}

// Récupère toutes les candidatures de l'utilisateur connecté (plus récentes
// en premier). Supabase renvoie 1000 lignes au plus par réponse, sans erreur : on
// lit donc page par page, jusqu'au nombre total annoncé.
export async function listerCandidatures(): Promise<Candidature[]> {
  const supabase = creerClientNavigateur();
  // Rangées par identifiant : une ligne qui glisse d'une page à l'autre pendant
  // la lecture (ajout dans un autre onglet) n'apparaît pas deux fois.
  const lues = new Map<string, Candidature>();
  for (let debut = 0; ; ) {
    const { data, error, count } = await supabase
      .from(TABLE)
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id")
      .range(debut, debut + TAILLE_PAGE - 1);
    if (error) throw error;
    for (const ligne of data as LigneBdd[])
      lues.set(ligne.id, ligneVersCandidature(ligne));
    debut += data.length;
    if (data.length === 0 || debut >= (count ?? 0)) return [...lues.values()];
  }
}

// Ajoute une candidature et renvoie la version enregistrée. L'identifiant est
// choisi par l'appelant et réutilisé à chaque essai : si la réponse d'un premier
// essai s'est perdue, la candidature existe déjà et on la met à jour au lieu de
// la créer en double. (Le navigateur peut aussi renvoyer la demande de lui-même.)
export async function insererCandidature(
  id: string,
  donnees: CandidatureSansId,
): Promise<Candidature> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ id, ...candidatureVersLigne(donnees) })
    .select()
    .single();

  if (error?.code === "23505") return majCandidature(id, donnees);
  if (error) throw error;
  return ligneVersCandidature(data as LigneBdd);
}

// Ajoute plusieurs candidatures d'un coup (import d'un tableau) : tout est
// enregistré, ou rien. Celles qu'un essai précédent a déjà enregistrées (même
// identifiant) sont laissées telles quelles.
export async function insererCandidatures(
  candidatures: Candidature[],
): Promise<void> {
  if (candidatures.length === 0) return;
  const maintenant = Date.now();
  const { error } = await creerClientNavigateur()
    .from(TABLE)
    .upsert(
      candidatures.map(({ id, ...donnees }, rang) => ({
        id,
        ...candidatureVersLigne(donnees),
        // L'ordre du tableau est conservé dans la liste (plus récentes en haut).
        created_at: new Date(maintenant - rang).toISOString(),
      })),
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (error) throw error;
}

// Modifie les champs fournis d'une candidature (les autres ne sont pas touchés)
// et renvoie la version enregistrée, complète.
export async function majCandidature(
  id: string,
  donnees: Partial<CandidatureSansId>,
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

// CV actuellement associé à une candidature, relu en base.
export async function lireCvDeCandidature(id: string): Promise<string | null> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .select("cv_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data?.cv_id ?? null;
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

// Supprime plusieurs candidatures, par leurs identifiants et par lots. La RLS
// s'applique toujours — un utilisateur ne peut supprimer que les siennes. Si un
// lot échoue, les précédents restent supprimés : l'appelant recharge la liste.
export async function supprimerCandidatures(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const supabase = creerClientNavigateur();
  for (let i = 0; i < ids.length; i += TAILLE_LOT) {
    const { error } = await supabase
      .from(TABLE)
      .delete()
      .in("id", ids.slice(i, i + TAILLE_LOT));
    if (error) throw error;
  }
}

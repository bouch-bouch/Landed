// =========================================================================
// Accès aux CV : table « cvs » (base) + bucket privé « cv » (Storage)
// -------------------------------------------------------------------------
// Ce fichier centralise toutes les opérations sur les CV :
//   - lister les CV de l'utilisateur,
//   - valider un fichier avant envoi (format + taille),
//   - envoyer un fichier (Storage) puis enregistrer sa ligne (base),
//   - générer un lien de téléchargement temporaire (bucket privé → lien signé),
//   - supprimer un CV (fichier + ligne),
//   - définir / changer le libellé et le CV principal.
//
// Convention de chemin de stockage : « {user_id}/{uuid}.{extension} ». Les
// règles de sécurité du Storage (cf. supabase/migration_cv.sql) s'appuient sur
// le premier segment du chemin (l'identifiant de l'utilisateur).
// =========================================================================

import { creerClientNavigateur } from "@/lib/supabase/client";
import {
  EXTENSIONS_AUTORISEES,
  TAILLE_MAX_OCTETS,
  TYPE_MIME_PAR_EXTENSION,
  TYPES_MIME_AUTORISES,
  type Cv,
} from "./types";
import { aTraduire } from "@/lib/i18n/traduire";

const TABLE = "cvs";
const BUCKET = "cv";

// Forme d'une ligne telle qu'elle existe dans la base de données.
type LigneBdd = {
  id: string;
  label: string | null;
  file_name: string;
  storage_path: string;
  file_size: number | null;
  mime_type: string | null;
  is_primary: boolean;
  created_at: string;
};

// Base de données → objet « Cv » utilisé dans l'app.
function ligneVersCv(ligne: LigneBdd): Cv {
  return {
    id: ligne.id,
    label: ligne.label ?? "",
    fileName: ligne.file_name,
    storagePath: ligne.storage_path,
    fileSize: ligne.file_size ?? 0,
    mimeType: ligne.mime_type ?? "",
    isPrimary: ligne.is_primary,
    createdAt: ligne.created_at,
  };
}

// --- Validation d'un fichier avant envoi ----------------------------------
// Renvoie un message d'erreur (en français, à passer dans t(…)) si le fichier est invalide, ou
// « null » si tout va bien. On vérifie l'extension ET le type MIME, ainsi que
// la taille maximale.
export function validerFichier(fichier: File): string | null {
  if (fichier.size === 0) return aTraduire("Ce fichier est vide.");

  // Taille
  if (fichier.size > TAILLE_MAX_OCTETS) {
    return aTraduire("Le fichier dépasse la taille maximale de 5 Mo.");
  }

  // Extension (dernier morceau après le point, en minuscules)
  const extension = fichier.name.split(".").pop()?.toLowerCase() ?? "";
  const extensionOk = (EXTENSIONS_AUTORISEES as readonly string[]).includes(
    extension,
  );

  // Type MIME (certains navigateurs laissent ce champ vide : dans ce cas on se
  // contente de l'extension).
  const typeOk =
    !fichier.type ||
    (TYPES_MIME_AUTORISES as readonly string[]).includes(fichier.type);

  if (!extensionOk || !typeOk) {
    return aTraduire("Format non accepté. Seuls les fichiers PDF, DOC et DOCX sont autorisés.");
  }

  return null;
}

// Récupère l'identifiant de l'utilisateur connecté (nécessaire pour construire
// le chemin de stockage « {user_id}/… »).
async function idUtilisateurConnecte(): Promise<string> {
  const supabase = creerClientNavigateur();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Utilisateur non connecté.");
  return user.id;
}

// --- Lister les CV de l'utilisateur connecté ------------------------------
// Triés : le CV principal d'abord, puis du plus récent au plus ancien.
export async function listerCvs(): Promise<Cv[]> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((ligne) => ligneVersCv(ligne as LigneBdd));
}

// --- Envoyer un CV (Storage) puis enregistrer sa ligne (base) -------------
// 1. Construit un chemin unique « {user_id}/{uuid}.{extension} ».
// 2. Envoie le fichier dans le bucket privé.
// 3. Insère la ligne décrivant le CV.
// 4. Si « principal » est vrai, retire ensuite ce statut aux autres CV.
//
// Sécurité : si l'insertion en base échoue après l'envoi du fichier, on tente
// de supprimer le fichier pour ne pas laisser de fichier « orphelin ».
export async function uploaderCv(
  fichier: File,
  label: string,
  principal: boolean,
): Promise<Cv> {
  const supabase = creerClientNavigateur();
  const userId = await idUtilisateurConnecte();

  const extension = fichier.name.split(".").pop()?.toLowerCase() ?? "bin";
  const identifiantFichier = crypto.randomUUID();
  const chemin = `${userId}/${identifiantFichier}.${extension}`;

  // Certains navigateurs ne donnent pas le type du fichier : on le déduit de
  // l'extension (déjà vérifiée), car le stockage peut refuser un type inconnu.
  const typeMime =
    fichier.type || TYPE_MIME_PAR_EXTENSION[extension] || undefined;
  const contenu = fichier.slice(0, fichier.size, typeMime);

  // 1 + 2) Envoi du fichier dans le bucket privé.
  const { error: erreurUpload } = await supabase.storage
    .from(BUCKET)
    .upload(chemin, contenu, { contentType: typeMime, upsert: false });
  if (erreurUpload) throw erreurUpload;

  // 3) Enregistrement de la ligne décrivant le CV.
  const { data, error: erreurInsert } = await supabase
    .from(TABLE)
    .insert({
      label: label.trim() || null,
      file_name: fichier.name,
      storage_path: chemin,
      file_size: fichier.size,
      mime_type: typeMime ?? null,
      is_primary: principal,
    })
    .select("*")
    .single();

  // En cas d'échec d'insertion : on retire le fichier déjà envoyé.
  if (erreurInsert) {
    await supabase.storage.from(BUCKET).remove([chemin]);
    throw erreurInsert;
  }

  // 4) Le nouveau CV est en place : les autres perdent le statut « principal ».
  // Un échec ici n'est pas bloquant : deux CV restent marqués « principal » et
  // le plus récent, donc le nouveau, est affiché comme tel.
  if (principal) {
    try {
      await retirerPrincipalAuxAutres(userId, data.id);
    } catch (e) {
      console.error("Impossible de réinitialiser l'ancien CV principal :", e);
    }
  }

  return ligneVersCv(data as LigneBdd);
}

// --- Générer un lien de téléchargement temporaire -------------------------
// Le bucket étant privé, on crée un lien « signé » valable quelques minutes.
// L'option « download » force le téléchargement avec le nom d'origine.
export async function genererLienTelechargement(cv: Cv): Promise<string> {
  const supabase = creerClientNavigateur();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(cv.storagePath, 60, { download: cv.fileName });

  if (error) throw error;
  return data.signedUrl;
}

// --- Supprimer un CV (fichier + ligne) ------------------------------------
// On supprime d'abord le fichier du Storage, puis la ligne en base. Si la
// suppression du fichier échoue, on s'arrête (on ne veut pas perdre la trace
// d'un fichier encore présent).
export async function supprimerCv(cv: Cv): Promise<void> {
  const supabase = creerClientNavigateur();

  const { error: erreurFichier } = await supabase.storage
    .from(BUCKET)
    .remove([cv.storagePath]);
  if (erreurFichier) throw erreurFichier;

  const { error: erreurLigne } = await supabase
    .from(TABLE)
    .delete()
    .eq("id", cv.id);
  if (erreurLigne) throw erreurLigne;
}

// --- CV principal ----------------------------------------------------------
// Règle : on marque TOUJOURS le nouveau principal AVANT de retirer ce statut
// aux autres. Si la seconde étape échoue, il y a brièvement deux principaux,
// jamais zéro.

// Retire le statut « principal » à tous les CV de l'utilisateur, sauf un.
async function retirerPrincipalAuxAutres(
  userId: string,
  idConserve: string,
): Promise<void> {
  const supabase = creerClientNavigateur();
  const { error } = await supabase
    .from(TABLE)
    .update({ is_primary: false })
    .eq("user_id", userId)
    .eq("is_primary", true)
    .neq("id", idConserve);
  if (error) throw error;
}

// Définit un CV comme principal. (Utilisé par le lien discret « Définir comme
// principal » sur les versions secondaires.)
export async function definirCvPrincipal(id: string): Promise<void> {
  const supabase = creerClientNavigateur();
  const userId = await idUtilisateurConnecte();

  const { error } = await supabase
    .from(TABLE)
    .update({ is_primary: true })
    .eq("id", id);
  if (error) throw error;

  await retirerPrincipalAuxAutres(userId, id);
}

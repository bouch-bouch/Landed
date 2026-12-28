// =========================================================================
// Modèle de données d'un « CV »
// -------------------------------------------------------------------------
// Un CV est un fichier (PDF, DOC ou DOCX) stocké dans le bucket privé « cv »
// de Supabase Storage, plus une ligne descriptive dans la table « cvs ».
//
// Cas courant : l'utilisateur n'a qu'UN seul CV (marqué « principal »). Il
// peut, de façon optionnelle, ajouter d'autres versions, chacune avec un
// libellé court (ex. « PE », « M&A »).
// =========================================================================

export type Cv = {
  id: string; // Identifiant unique (généré par la base)
  label: string; // Libellé court optionnel (ex. « PE ») — "" si non renseigné
  fileName: string; // Nom d'origine du fichier (ex. « CV_Alex.pdf »)
  storagePath: string; // Chemin dans le bucket (ex. « {user_id}/{uuid}.pdf »)
  fileSize: number; // Taille en octets (0 si inconnue)
  mimeType: string; // Type du fichier ("" si inconnu)
  isPrimary: boolean; // Vrai pour le CV principal (« Mon CV »)
  createdAt: string; // Date de création (ISO)
};

// CV à présenter comme principal : celui marqué « principal », sinon le plus
// récent (la liste est triée ainsi, cf. listerCvs). Tant qu'il existe au moins
// un CV, il y en a donc toujours un — par exemple après avoir supprimé le
// principal.
export function trouverCvPrincipal(cvs: Cv[]): Cv | null {
  return cvs.find((cv) => cv.isPrimary) ?? cvs[0] ?? null;
}

// --- Contraintes d'upload -------------------------------------------------

// Taille maximale autorisée : 5 Mo.
export const TAILLE_MAX_OCTETS = 5 * 1024 * 1024;

// Formats acceptés : PDF, DOC, DOCX. On vérifie à la fois le type MIME (donné
// par le navigateur, pas toujours fiable) ET l'extension du nom de fichier.
export const EXTENSIONS_AUTORISEES = ["pdf", "doc", "docx"] as const;

export const TYPES_MIME_AUTORISES = [
  "application/pdf",
  "application/msword", // .doc
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
] as const;

// Type déduit de l'extension, quand le navigateur ne le fournit pas.
export const TYPE_MIME_PAR_EXTENSION: Record<string, string> = {
  pdf: TYPES_MIME_AUTORISES[0],
  doc: TYPES_MIME_AUTORISES[1],
  docx: TYPES_MIME_AUTORISES[2],
};

// Valeur de l'attribut « accept » d'un champ <input type="file"> (filtre la
// fenêtre de sélection du système).
export const ACCEPT_FICHIER = ".pdf,.doc,.docx";

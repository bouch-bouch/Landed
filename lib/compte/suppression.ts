// =========================================================================
// Suppression définitive d'un compte (serveur uniquement)
// -------------------------------------------------------------------------
// « userId » doit TOUJOURS venir de la session vérifiée, jamais d'un paramètre
// de la requête : ces fonctions utilisent la clé « service role », qui ignore
// les règles d'accès (RLS).
// =========================================================================

import "server-only";
import {
  lireConnexion,
  lireJeton,
  supprimerConnexion,
} from "@/lib/gmail/connexion";
import { revoquer } from "@/lib/gmail/google";
import { noterErreur } from "@/lib/gmail/reponses";
import { creerClientAdmin } from "@/lib/supabase/admin";

const BUCKET = "cv";
// Fichiers traités à la fois (maximum renvoyé par Supabase en une liste).
const TAILLE_LOT = 100;

// Révoque l'accès Gmail chez Google, puis oublie le jeton. Renvoie :
//   - "aucun"     : Gmail n'était pas connecté ;
//   - "revoque"   : accès révoqué ;
//   - "a_revoquer": Google n'a pas répondu, ou jeton illisible. On n'empêche pas
//                   la suppression du compte pour autant : l'écran invite à
//                   retirer l'accès depuis le compte Google.
export async function retirerAccesGmail(
  userId: string,
): Promise<"aucun" | "revoque" | "a_revoquer"> {
  const connexion = await lireConnexion(userId);
  if (!connexion) return "aucun";
  const jeton = lireJeton(userId, connexion);
  if (!jeton) return "a_revoquer";
  try {
    await revoquer(jeton);
  } catch (e) {
    noterErreur("suppression du compte", e);
    return "a_revoquer";
  }
  // Un échec ici est sans conséquence : la ligne disparaîtra avec le compte.
  await supprimerConnexion(userId).catch((e) =>
    noterErreur("suppression du compte", e),
  );
  return "revoque";
}

// Chemins de tous les fichiers rangés dans un dossier, sous-dossiers compris.
async function listerFichiers(dossier: string): Promise<string[]> {
  const bucket = creerClientAdmin().storage.from(BUCKET);
  const chemins: string[] = [];
  for (let debut = 0; ; debut += TAILLE_LOT) {
    const { data, error } = await bucket.list(dossier, {
      limit: TAILLE_LOT,
      offset: debut,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error("Liste des fichiers impossible");
    for (const { id, name } of data) {
      const chemin = `${dossier}/${name}`;
      // Un sous-dossier n'a pas d'identifiant.
      if (id) chemins.push(chemin);
      else chemins.push(...(await listerFichiers(chemin)));
    }
    if (data.length < TAILLE_LOT) return chemins;
  }
}

// Supprime tous les fichiers CV de l'utilisateur, y compris ceux qui n'ont plus
// de ligne dans la table « cvs ». Supprimer le compte ne les efface PAS.
export async function supprimerFichiers(userId: string): Promise<void> {
  const chemins = await listerFichiers(userId);
  const bucket = creerClientAdmin().storage.from(BUCKET);
  for (let i = 0; i < chemins.length; i += TAILLE_LOT) {
    const { error } = await bucket.remove(chemins.slice(i, i + TAILLE_LOT));
    if (error) throw new Error("Suppression des fichiers impossible");
  }
  // On vérifie : une fois le compte supprimé, plus personne ne pourrait
  // retrouver un fichier oublié.
  if ((await listerFichiers(userId)).length > 0)
    throw new Error("Il reste des fichiers");
}

// Supprime le compte. La base supprime en même temps ses candidatures, ses
// dossiers, ses CV et sa connexion Gmail (« on delete cascade »).
export async function supprimerUtilisateur(userId: string): Promise<void> {
  const { error } = await creerClientAdmin().auth.admin.deleteUser(userId);
  if (error)
    throw new Error(`Suppression du compte : ${error.code ?? error.status}`);
}

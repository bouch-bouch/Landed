// =========================================================================
// Export des candidatures vers un fichier CSV (Excel, Google Sheets…)
// =========================================================================

import { ecrireCsv } from "@/lib/tableur/csv";
import { CHAMPS_IMPORT, LIBELLES_CHAMPS } from "./import";
import type { Candidature } from "./types";

// Mêmes titres de colonnes que l'import, qui sait donc relire ce fichier.
export function candidaturesVersCsv(
  candidatures: Candidature[],
  nomParDossierId: Map<string, string>,
): string {
  return ecrireCsv([
    [...CHAMPS_IMPORT.map((champ) => LIBELLES_CHAMPS[champ]), "Autres contacts"],
    ...candidatures.map((c) => [
      ...CHAMPS_IMPORT.map((champ) =>
        champ === "dossier"
          ? ((c.dossierId && nomParDossierId.get(c.dossierId)) ?? "")
          : c[champ],
      ),
      c.autresContacts
        .map(({ nom, email }) => (nom && email ? `${nom} <${email}>` : nom || email))
        .join(", "),
    ]),
  ]);
}

export function telechargerTexte(nom: string, contenu: string) {
  const url = URL.createObjectURL(
    new Blob([contenu], { type: "text/csv;charset=utf-8" }),
  );
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  // Laisse au navigateur le temps de commencer le téléchargement.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

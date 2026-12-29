// =========================================================================
// Export des candidatures vers un fichier CSV (Excel, Google Sheets…)
// =========================================================================

import { ecrireCsv } from "@/lib/tableur/csv";
import { CHAMPS_IMPORT, LIBELLES_CHAMPS, type ChampImport } from "./import";
import type { Candidature } from "./types";
import type { Langue } from "@/lib/i18n/langues";
import { traducteur } from "@/lib/i18n/traduire";

// Champs dont la valeur vient d'une liste de Landed : elle est traduite. Les autres sont
// ce que l'utilisateur a écrit.
const CHAMPS_A_CHOIX: ReadonlySet<ChampImport> = new Set([
  "statut",
  "typeContrat",
  "source",
  "niveauInteret",
]);

// Titres et valeurs dans la langue affichée. L'import sait relire les deux langues.
export function candidaturesVersCsv(
  candidatures: Candidature[],
  nomParDossierId: Map<string, string>,
  langue: Langue,
): string {
  const t = traducteur(langue);
  return ecrireCsv(
    [
    [
      ...CHAMPS_IMPORT.map((champ) => t(LIBELLES_CHAMPS[champ])),
      t("Autres contacts"),
    ],
    ...candidatures.map((c) => [
      ...CHAMPS_IMPORT.map((champ) =>
        champ === "dossier"
          ? ((c.dossierId && nomParDossierId.get(c.dossierId)) ?? "")
          : CHAMPS_A_CHOIX.has(champ)
            ? t(c[champ])
            : c[champ],
      ),
      c.autresContacts
        .map(({ nom, email }) => (nom && email ? `${nom} <${email}>` : nom || email))
        .join(", "),
    ]),
    ],
    langue === "en" ? "," : ";",
  );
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

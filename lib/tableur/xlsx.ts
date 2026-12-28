// =========================================================================
// Lecture d'un classeur Excel (.xlsx), dans le navigateur
// -------------------------------------------------------------------------
// Un .xlsx est une archive zip de fichiers XML. On ne lit que ce qui sert ici : le
// nom des feuilles, le texte affiché des cellules et les dates (enregistrées par
// Excel comme un nombre de jours, reconnaissables à leur format).
// =========================================================================

import { strFromU8, unzipSync } from "fflate";
import type { Tableau } from "./csv";

export type Feuille = { nom: string; lignes: Tableau };

// Garde-fous : taille d'un fichier XML décompressé, et dimensions lues.
const TAILLE_MAX_XML = 50 * 1024 * 1024;
const NB_LIGNES_MAX = 5000;
const NB_COLONNES_MAX = 100;

const JOUR_MS = 24 * 3600 * 1000;

export function lireXlsx(octets: Uint8Array): Feuille[] {
  const fichiers = unzipSync(octets, {
    filter: ({ name, originalSize }) => {
      if (!/^xl\/(workbook|sharedStrings|styles|_rels|worksheets\/)/i.test(name))
        return false;
      if (originalSize > TAILLE_MAX_XML) throw new Error("Classeur trop gros.");
      return true;
    },
  });
  const lire = (chemin: string): Document | null => {
    const nom = Object.keys(fichiers).find(
      (n) => n.toLowerCase() === chemin.toLowerCase(),
    );
    return nom
      ? new DOMParser().parseFromString(
          strFromU8(fichiers[nom]),
          "application/xml",
        )
      : null;
  };

  const classeur = lire("xl/workbook.xml");
  if (!classeur) throw new Error("Classeur illisible.");
  const textes = balises(lire("xl/sharedStrings.xml"), "si").map(texteRiche);
  const formatsDate = lireFormatsDate(lire("xl/styles.xml"));
  const depuis1904 = /^(1|true)$/.test(
    balises(classeur, "workbookPr")[0]?.getAttribute("date1904") ?? "",
  );

  const chemins = new Map(
    balises(lire("xl/_rels/workbook.xml.rels"), "Relationship").map((r) => {
      const cible = r.getAttribute("Target") ?? "";
      return [
        r.getAttribute("Id"),
        cible.startsWith("/") ? cible.slice(1) : `xl/${cible}`,
      ];
    }),
  );

  return balises(classeur, "sheet").flatMap((feuille) => {
    const lien = [...feuille.attributes].find((a) => a.localName === "id");
    const contenu = lire(chemins.get(lien?.value ?? "") ?? "");
    return contenu
      ? [
          {
            nom: feuille.getAttribute("name") ?? "Feuille",
            lignes: lireFeuille(contenu, textes, formatsDate, depuis1904),
          },
        ]
      : [];
  });
}

function balises(parent: Document | Element | null, nom: string): Element[] {
  return parent ? [...parent.getElementsByTagNameNS("*", nom)] : [];
}

// Texte mis en forme : plusieurs morceaux à recoller. « rPh » (prononciation,
// dans les classeurs japonais) n'est pas affiché par Excel.
function texteRiche(element: Element): string {
  return balises(element, "t")
    .filter((t) => (t.parentNode as Element).localName !== "rPh")
    .map((t) => t.textContent ?? "")
    .join("");
}

// Pour chaque style de cellule : affiche-t-il une date ?
function lireFormatsDate(styles: Document | null): boolean[] {
  const personnalises = new Map(
    balises(styles, "numFmt").map((f) => [
      Number(f.getAttribute("numFmtId")),
      f.getAttribute("formatCode") ?? "",
    ]),
  );
  return balises(balises(styles, "cellXfs")[0] ?? null, "xf").map((style) => {
    const id = Number(style.getAttribute("numFmtId"));
    const code = personnalises.get(id);
    if (code === undefined) return (id >= 14 && id <= 17) || id === 22;
    // On retire les textes fixes et les options (« [$-40C] », « "le" »).
    const utile = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
    return /[dyj]|a{2}|m{3}/i.test(utile) && !/^(general|standard)$/i.test(utile);
  });
}

function lireFeuille(
  feuille: Document,
  textes: string[],
  formatsDate: boolean[],
  depuis1904: boolean,
): Tableau {
  const lignes: Tableau = [];
  for (const ligne of balises(feuille, "row").slice(0, NB_LIGNES_MAX)) {
    const valeurs: string[] = [];
    for (const cellule of balises(ligne, "c")) {
      // « C12 » → colonne 3. Les cellules vides sont absentes du fichier.
      const lettres = /^[A-Z]+/.exec(cellule.getAttribute("r") ?? "")?.[0];
      const colonne = lettres
        ? [...lettres].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1
        : valeurs.length;
      if (colonne >= NB_COLONNES_MAX) continue;
      while (valeurs.length < colonne) valeurs.push("");
      valeurs[colonne] = lireCellule(cellule, textes, formatsDate, depuis1904);
    }
    lignes.push(valeurs);
  }
  return lignes;
}

function lireCellule(
  cellule: Element,
  textes: string[],
  formatsDate: boolean[],
  depuis1904: boolean,
): string {
  const type = cellule.getAttribute("t") ?? "n";
  if (type === "inlineStr") return texteRiche(cellule);
  const valeur = balises(cellule, "v")[0]?.textContent ?? "";
  if (type === "s") return textes[Number(valeur)] ?? "";
  if (type === "e") return ""; // « #N/A », « #REF! »…
  if (type === "d") return valeur.slice(0, 10);
  if (type === "n" && valeur && formatsDate[Number(cellule.getAttribute("s"))])
    return dateExcel(Number(valeur), depuis1904);
  return valeur;
}

// Nombre de jours depuis fin 1899 (ou 1904, vieux classeurs Mac) → « AAAA-MM-JJ ».
function dateExcel(jours: number, depuis1904: boolean): string {
  if (!(jours >= 1 && jours < 2_958_466)) return "";
  const origine = depuis1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  return new Date(origine + Math.floor(jours) * JOUR_MS)
    .toISOString()
    .slice(0, 10);
}

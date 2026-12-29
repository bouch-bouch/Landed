// =========================================================================
// Lecture et écriture de fichiers CSV
// =========================================================================

// Une cellule : du texte, ou une date « AAAA-MM-JJ » déjà reconnue par Excel.
export type Tableau = string[][];

const SEPARATEURS = [";", ",", "\t"];

// Les CSV d'Excel en français ne sont pas toujours en UTF-8 : si le décodage
// échoue, c'est l'ancien encodage de Windows.
export function decoderTexte(octets: Uint8Array): string {
  if (octets[0] === 0xff && octets[1] === 0xfe)
    return new TextDecoder("utf-16le").decode(octets);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch {
    return new TextDecoder("windows-1252").decode(octets);
  }
}

// Le séparateur est celui qui donne le plus de colonnes sur la première ligne
// remplie (« ; » dans Excel en français, « , » ailleurs, tabulation).
export function lireCsv(texte: string): Tableau {
  const lignes = SEPARATEURS.map((s) => decouper(texte, s));
  const colonnes = lignes.map(
    (t) => t.find((ligne) => ligne.some((c) => c.trim()))?.length ?? 0,
  );
  return lignes[colonnes.indexOf(Math.max(...colonnes))];
}

function decouper(texte: string, separateur: string): Tableau {
  const lignes: Tableau = [];
  let ligne: string[] = [];
  let cellule = "";
  let entreGuillemets = false;
  const finLigne = () => {
    ligne.push(cellule);
    lignes.push(ligne);
    ligne = [];
    cellule = "";
  };
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c !== '"') cellule += c;
      else if (texte[i + 1] === '"') {
        cellule += '"'; // Guillemet doublé = un vrai guillemet
        i++;
      } else entreGuillemets = false;
    } else if (c === '"' && cellule === "") entreGuillemets = true;
    else if (c === separateur) {
      ligne.push(cellule);
      cellule = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texte[i + 1] === "\n") i++;
      finLigne();
    } else cellule += c;
  }
  if (cellule !== "" || ligne.length > 0) finLigne();
  return lignes;
}

// Marque d'encodage au début : les accents s'affichent correctement dans Excel. Excel en
// français attend « ; » entre les cellules, Excel en anglais « , ».
export function ecrireCsv(
  lignes: Tableau,
  separateur: ";" | "," = ";",
): string {
  return (
    "\uFEFF" +
    lignes.map((ligne) => ligne.map(protegerCellule).join(separateur)).join("\r\n") +
    "\r\n"
  );
}

// Un tableur exécute comme une formule un texte qui commence par « = », « + »,
// « - » ou « @ » : l'apostrophe l'en empêche. « retirerApostrophe » fait l'inverse.
function protegerCellule(valeur: string): string {
  const texte = /^[=+\-@\t\r]/.test(valeur) ? `'${valeur}` : valeur;
  return /[";,\r\n]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte;
}

export function retirerApostrophe(texte: string): string {
  return /^'[=+\-@]/.test(texte) ? texte.slice(1) : texte;
}

// =========================================================================
// Import d'un tableau (Excel, CSV) : des cellules aux candidatures
// -------------------------------------------------------------------------
// Du calcul pur, sans JSX ni accès à la base. On devine à quel champ correspond
// chaque colonne et à quel statut correspond chaque valeur ; l'utilisateur vérifie
// et corrige avant d'enregistrer.
//
// Règle : rien ne disparaît en silence. Une valeur que Landed ne sait pas ranger
// (date illisible, email invalide…) est recopiée dans les notes.
// =========================================================================

import { retirerApostrophe, type Tableau } from "@/lib/tableur/csv";
import { emailValide } from "./email";
import { normaliserTexte } from "./filtres";
import { normaliserLien } from "./lien";
import {
  SOURCES,
  STATUTS,
  type Candidature,
  type NiveauInteret,
  type Source,
  type Statut,
  type TypeContrat,
} from "./types";

import type { Langue } from "@/lib/i18n/langues";
import { aTraduire, traducteur } from "@/lib/i18n/traduire";

// Un fichier exporté en anglais se relit aussi, quelle que soit la langue affichée.
const enAnglais = traducteur("en");

export const NB_LIGNES_IMPORT_MAX = 1000;

// Champs que l'on peut remplir, avec leur nom à l'écran (et en tête des colonnes de
// l'export, qui peut donc être réimporté tel quel).
export const LIBELLES_CHAMPS = {
  entreprise: "Entreprise",
  poste: "Poste",
  statut: "Statut",
  dateCandidature: "Date de candidature",
  typeContrat: "Type de contrat",
  localisation: "Localisation",
  source: "Source",
  prochaineAction: "Prochaine action",
  dateProchaineAction: "Date de la prochaine action",
  niveauInteret: "Niveau d'intérêt",
  remuneration: "Rémunération",
  lienOffre: "Lien vers l'offre",
  contactNom: "Contact (nom)",
  contactEmail: "Contact (email)",
  dossier: "Dossier",
  notes: "Notes",
} as const;
export type ChampImport = keyof typeof LIBELLES_CHAMPS;
export const CHAMPS_IMPORT = Object.keys(LIBELLES_CHAMPS) as ChampImport[];

// Champ → numéro de colonne (absent = colonne non trouvée).
export type Correspondance = Partial<Record<ChampImport, number>>;

// Minuscules, sans accents ni ponctuation : « N° / Société » → « n societe ».
const simplifier = (texte: string) =>
  normaliserTexte(texte)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// --- Reconnaissance des colonnes ------------------------------------------

// Titres habituels, du plus au moins probable. Essayés d'abord à l'identique, puis
// comme mots contenus dans le titre.
const TITRES: Record<ChampImport, string[]> = {
  entreprise: ["entreprise", "societe", "company", "employeur", "boite", "firme", "fonds", "banque", "organisation", "structure", "employer", "organization"],
  poste: ["poste", "intitule du poste", "intitule", "position", "job title", "role", "title", "job", "titre", "offre", "mission"],
  statut: ["statut", "status", "etat", "avancement", "etape", "stage status", "resultat", "reponse"],
  dateCandidature: ["date de candidature", "date candidature", "date d envoi", "date envoi", "date de postulation", "postule le", "envoye le", "candidature envoyee le", "application date", "date applied", "applied", "date"],
  typeContrat: ["type de contrat", "contrat", "contract type", "contract", "type"],
  localisation: ["localisation", "lieu", "ville", "location", "city", "country", "office", "pays", "bureau"],
  source: ["source", "plateforme", "canal", "platform", "site", "via", "trouve sur"],
  prochaineAction: ["prochaine action", "prochaine etape", "next step", "next action", "action", "a faire"],
  dateProchaineAction: ["date de la prochaine action", "date prochaine action", "date de relance", "date relance", "relance le", "relance", "a relancer le", "next action date", "follow up date", "follow up", "deadline", "echeance"],
  niveauInteret: ["niveau d interet", "interet", "interest level", "interest", "priorite", "priority", "motivation"],
  remuneration: ["remuneration", "salaire", "gratification", "salary", "pay", "compensation"],
  lienOffre: ["lien vers l offre", "lien de l offre", "lien offre", "lien", "job link", "url", "link", "annonce"],
  contactNom: ["contact nom", "nom du contact", "contact", "recruteur", "recruiter", "interlocuteur", "contact name", "rh"],
  contactEmail: ["contact email", "email du contact", "email contact", "mail contact", "adresse mail", "email", "e mail", "mail", "courriel"],
  dossier: ["dossier", "folder"],
  notes: ["notes", "note", "commentaires", "commentaire", "comments", "comment", "remarques", "remarque", "observations", "infos"],
};

// Trop vagues pour être reconnus au milieu d'un autre titre (« Date d'entretien »).
const SEULS = new Set(["date", "type", "offre", "action", "site", "via", "job", "pay", "rh", "etat", "titre"]);

export function devinerCorrespondance(titres: string[]): Correspondance {
  const propres = titres.map(simplifier);
  const resultat: Correspondance = {};
  const prises = new Set<number>();
  const attribuer = (
    correspond: (titre: string, attendu: string) => boolean,
  ) => {
    // Rang par rang, pour que « relance » ne prenne pas une colonne qu'un autre
    // champ reconnaît mieux.
    const rangMax = Math.max(...CHAMPS_IMPORT.map((c) => TITRES[c].length));
    for (let rang = 0; rang < rangMax; rang++)
      for (const champ of CHAMPS_IMPORT) {
        const attendu = TITRES[champ][rang];
        if (attendu === undefined || resultat[champ] !== undefined) continue;
        const colonne = propres.findIndex(
          (titre, i) => titre && !prises.has(i) && correspond(titre, attendu),
        );
        if (colonne < 0) continue;
        resultat[champ] = colonne;
        prises.add(colonne);
      }
  };
  attribuer((titre, attendu) => titre === attendu);
  attribuer(
    (titre, attendu) =>
      !SEULS.has(attendu) && ` ${titre} `.includes(` ${attendu} `),
  );
  return resultat;
}

// Tableau séparé en titres et lignes. Un titre général (« Mes candidatures 2027 »)
// précède souvent les titres de colonnes : on cherche, parmi les premières lignes
// remplies, celle qui en contient le plus.
export type TableauLu = { titres: string[]; lignes: Tableau };

export function preparerTableau(
  brut: Tableau,
  langue: Langue = "fr",
): TableauLu | null {
  const remplies = brut
    .map((ligne) => Array.from(ligne, (c) => retirerApostrophe((c ?? "").trim())))
    .filter((ligne) => ligne.some(Boolean));
  let meilleure = 0;
  let meilleurScore = 0;
  remplies.slice(0, 10).forEach((ligne, i) => {
    const score = Object.keys(devinerCorrespondance(ligne)).length;
    if (score > meilleurScore) {
      meilleure = i;
      meilleurScore = score;
    }
  });
  const lignes = remplies.slice(meilleure + 1);
  if (lignes.length === 0) return null;
  const largeur = Math.max(...remplies.map((l) => l.length));
  const titres = Array.from(
    { length: largeur },
    (_, i) => remplies[meilleure][i] || traducteur(langue)("Colonne {n}", { n: i + 1 }),
  );
  return { titres, lignes };
}

// --- Reconnaissance des valeurs -------------------------------------------

const SANS_STATUT = "";

// L'ordre compte : « non retenu » avant « retenu », « à relancer » avant « relancé ».
const REGLES_STATUT: [RegExp, Statut][] = [
  [/refus|reject|declin|negati|non retenu|pas retenu|\bko\b/, "Refusé"],
  [/abandon|annul|withdr|desist|retiree?\b/, "Abandonné"],
  [/accept|signe|embauch|hired/, "Accepté"],
  [/\boffre|\boffer|proposition|promesse/, "Offre reçue"],
  [/entretien|interview|\brdv\b|etude de cas|case study|\btest|\btour\b|\bround\b|assessment/, "Entretien"],
  [/a postuler|a faire|a envoyer|to ?do|to apply|brouillon|wishlist|pas encore|(non|pas) (postul|envoy)|a candidater/, "À postuler"],
  [/a relancer/, "Postulé"],
  [/relanc|follow/, "Relancé"],
  [/postul|envoy|appl|candidat|attente|pending|sent|en cours|submitted|sans reponse/, "Postulé"],
];

export function devinerStatut(valeur: string): Statut | null {
  const texte = simplifier(valeur);
  if (!texte) return null;
  return (
    STATUTS.find(
      (s) => simplifier(s) === texte || simplifier(enAnglais(s)) === texte,
    ) ??
    REGLES_STATUT.find(([regle]) => regle.test(texte))?.[1] ??
    null
  );
}

// Valeurs différentes de la colonne « statut », dans l'ordre d'apparition.
export function valeursDeStatut(
  { lignes }: TableauLu,
  { statut }: Correspondance,
): string[] {
  if (statut === undefined) return [];
  return [...new Set(lignes.map((l) => l[statut] ?? ""))].filter(Boolean);
}

function devinerContrat(valeur: string): TypeContrat | null {
  const texte = simplifier(valeur);
  if (/\bstage|\bintern|off cycle|summer|cesure/.test(texte)) return "Stage";
  if (/alternan|apprenti|contrat pro/.test(texte)) return "Alternance";
  if (/\bcdi\b|permanent|full time/.test(texte)) return "CDI";
  if (/\bcdd\b|fixed term|temporary/.test(texte)) return "CDD";
  return texte === "autre" || texte === "other" ? "Autre" : null;
}

function devinerSource(valeur: string): Source {
  const texte = simplifier(valeur);
  if (texte === "wttj") return "Welcome to the Jungle";
  // La base accepte un texte libre, et le formulaire l'affiche tel quel.
  return (SOURCES.find(
    (s) => simplifier(s) === texte || simplifier(enAnglais(s)) === texte,
  ) ?? valeur) as Source;
}

function devinerInteret(valeur: string): NiveauInteret | null {
  const texte = simplifier(valeur);
  if (/faible|bas|low/.test(texte)) return "Faible";
  if (/moyen|medium|normal/.test(texte)) return "Moyen";
  if (/eleve|haut|high|fort|top/.test(texte)) return "Élevé";
  return null;
}

// --- Dates ----------------------------------------------------------------

const MOIS: [RegExp, number][] = [
  [/^jan/, 1], [/^(fev|feb)/, 2], [/^mar/, 3], [/^(avr|apr)/, 4],
  [/^(mai|may)/, 5], [/^(juin|jun)/, 6], [/^(juil|jul)/, 7], [/^(aou|aug)/, 8],
  [/^sep/, 9], [/^oct/, 10], [/^nov/, 11], [/^dec/, 12],
];

const NOMBRES = /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4}|\d{2})\b/;

// « 03/04/2027 » : 3 avril ou 4 mars ? Le format français, sauf si la colonne
// contient une date impossible autrement (« 03/25/2027 »).
export function moisEnPremier(valeurs: string[]): boolean {
  const lues = valeurs.flatMap((v) => NOMBRES.exec(v.trim()) ?? []);
  let americaine = false;
  for (let i = 0; i < lues.length; i += 4) {
    if (Number(lues[i + 1]) > 12) return false;
    if (Number(lues[i + 2]) > 12) americaine = true;
  }
  return americaine;
}

// Texte → « AAAA-MM-JJ », ou null s'il n'est pas compris (année absente comprise).
export function lireDate(texte: string, moisDAbord = false): string | null {
  const valeur = texte.trim();
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(valeur);
  if (iso) return dateValide(iso[1], iso[2], iso[3]);
  const nombres = NOMBRES.exec(valeur);
  if (nombres) {
    const [, a, b, annee] = nombres;
    return moisDAbord ? dateValide(annee, a, b) : dateValide(annee, b, a);
  }
  // « 12 janvier 2027 », « lundi 1er mars 2027 », « March 3, 2027 »
  const mots = simplifier(valeur).split(" ");
  const mois = mots.flatMap((m) => {
    const trouve = MOIS.find(([regle]) => regle.test(m) && !/^mardi$/.test(m));
    return trouve ? [trouve[1]] : [];
  });
  const jour = mots.find((m) => /^\d{1,2}(er|st|nd|rd|th)?$/.test(m));
  const annee = mots.find((m) => /^\d{4}$/.test(m));
  return mois.length === 1 && jour && annee
    ? dateValide(annee, String(mois[0]), String(parseInt(jour)))
    : null;
}

function dateValide(annee: string, mois: string, jour: string): string | null {
  const a = annee.length === 2 ? `20${annee}` : annee;
  const date = `${a}-${mois.padStart(2, "0")}-${jour.padStart(2, "0")}`;
  const moment = new Date(`${date}T00:00:00Z`);
  // « 31/02 » deviendrait le 3 mars : on vérifie que la date n'a pas bougé.
  return /^20/.test(a) &&
    !Number.isNaN(moment.getTime()) &&
    moment.toISOString().startsWith(date)
    ? date
    : null;
}

// --- Conversion -----------------------------------------------------------

export type CandidatureImportee = Candidature & {
  nomDossier: string; // Vide si aucun
  dejaPresente: boolean; // Même entreprise et même poste qu'une existante
};

export type ResultatImport = {
  candidatures: CandidatureImportee[];
  sansEntreprise: number; // Lignes ignorées
  misesEnNotes: number; // Candidatures dont une valeur a été recopiée en notes
};

export const POSTE_INCONNU = aTraduire("Poste à préciser");

const cle = (c: Pick<Candidature, "entreprise" | "poste">) =>
  `${simplifier(c.entreprise)}|${simplifier(c.poste)}`;

export function convertir(
  { titres, lignes }: TableauLu,
  correspondance: Correspondance,
  statuts: Record<string, Statut>, // Valeur du fichier → statut choisi
  {
    ids,
    existantes,
    autresColonnesEnNotes,
    langue = "fr",
  }: {
    ids: string[]; // Un identifiant par ligne, le même à chaque essai
    existantes: Candidature[];
    autresColonnesEnNotes: boolean;
    langue?: Langue; // Des textes ajoutés par Landed dans les candidatures
  },
): ResultatImport {
  const t = traducteur(langue);
  const note = (titre: string, valeur: string) =>
    `${titre}${langue === "en" ? ":" : " :"} ${valeur}`;
  // Après un essai dont la réponse s'est perdue, des lignes de CE fichier peuvent
  // déjà être en base : elles ne comptent pas comme « déjà présentes ».
  const deCeFichier = new Set(ids);
  const connues = new Set(
    existantes.filter((c) => !deCeFichier.has(c.id)).map(cle),
  );
  const colonnesPrises = new Set(Object.values(correspondance));
  const autres = titres
    .map((titre, i) => ({ titre, i }))
    .filter(({ i }) => !colonnesPrises.has(i));
  const valeursDe = (champ: ChampImport) => {
    const colonne = correspondance[champ];
    return colonne === undefined ? [] : lignes.map((l) => l[colonne] ?? "");
  };
  const americaine = {
    dateCandidature: moisEnPremier(valeursDe("dateCandidature")),
    dateProchaineAction: moisEnPremier(valeursDe("dateProchaineAction")),
  };

  const resultat: ResultatImport = {
    candidatures: [],
    sansEntreprise: 0,
    misesEnNotes: 0,
  };
  lignes.forEach((ligne, rang) => {
    const lire = (champ: ChampImport) => {
      const colonne = correspondance[champ];
      return colonne === undefined ? "" : (ligne[colonne] ?? "").trim();
    };
    const entreprise = lire("entreprise").replace(/\s+/g, " ");
    if (!entreprise) {
      resultat.sansEntreprise += 1;
      return;
    }

    const nonRangees: string[] = [];
    // Valeur convertie, ou null : elle est alors recopiée dans les notes.
    const ouNotes = <T>(champ: ChampImport, valeur: T | null, defaut: T): T => {
      if (valeur !== null) return valeur;
      if (lire(champ))
        nonRangees.push(note(t(LIBELLES_CHAMPS[champ]), lire(champ)));
      return defaut;
    };
    const date = (champ: "dateCandidature" | "dateProchaineAction") =>
      ouNotes(champ, lireDate(lire(champ), americaine[champ]), "");

    // Une cellule peut contenir plusieurs adresses.
    const emails = lire("contactEmail")
      .split(/[\s,;<>]+/)
      .filter((e) => e.includes("@") && emailValide(e));
    const dateCandidature = date("dateCandidature");
    const statutLu = lire("statut");
    const candidature = {
      entreprise,
      poste: lire("poste").replace(/\s+/g, " ") || t(POSTE_INCONNU),
      typeContrat: ouNotes("typeContrat", devinerContrat(lire("typeContrat")), lire("typeContrat") ? "Autre" : "Stage"),
      localisation: lire("localisation"),
      statut:
        statuts[statutLu || SANS_STATUT] ??
        devinerStatut(statutLu) ??
        (dateCandidature || statutLu ? "Postulé" : "À postuler"),
      dateCandidature,
      source: lire("source") ? devinerSource(lire("source")) : "Autre",
      prochaineAction: lire("prochaineAction"),
      dateProchaineAction: date("dateProchaineAction"),
      niveauInteret: ouNotes("niveauInteret", devinerInteret(lire("niveauInteret")), "Moyen"),
      remuneration: lire("remuneration"),
      lienOffre: ouNotes("lienOffre", normaliserLien(lire("lienOffre")), ""),
      contactNom: lire("contactNom"),
      contactEmail: ouNotes("contactEmail", emails[0] ?? null, ""),
      autresContacts: emails.slice(1).map((email) => ({ nom: "", email })),
    } satisfies Partial<Candidature>;

    if (nonRangees.length > 0) resultat.misesEnNotes += 1;
    const complements = autresColonnesEnNotes
      ? autres.flatMap(({ titre, i }) => {
          const valeur = (ligne[i] ?? "").trim();
          return valeur ? [note(titre, valeur)] : [];
        })
      : [];
    resultat.candidatures.push({
      id: ids[rang],
      ...candidature,
      notes: [lire("notes"), ...nonRangees, ...complements]
        .filter(Boolean)
        .join("\n"),
      dossierId: null,
      cvId: null,
      nomDossier: lire("dossier").replace(/\s+/g, " "),
      dejaPresente: connues.has(cle(candidature)),
    });
  });
  return resultat;
}

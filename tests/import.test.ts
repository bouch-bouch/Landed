// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { candidaturesVersCsv } from "@/lib/candidatures/export";
import {
  convertir,
  devinerCorrespondance,
  devinerStatut,
  lireDate,
  moisEnPremier,
  preparerTableau,
  type TableauLu,
} from "@/lib/candidatures/import";
import { NIVEAUX_INTERET, SOURCES, STATUTS, TYPES_CONTRAT, type Candidature } from "@/lib/candidatures/types";
import { decoderTexte, ecrireCsv, lireCsv } from "@/lib/tableur/csv";
import { lireXlsx } from "@/lib/tableur/xlsx";

const importer = (tableau: TableauLu, existantes: Candidature[] = []) =>
  convertir(tableau, devinerCorrespondance(tableau.titres), {}, {
    ids: tableau.lignes.map((_, i) => `id-${i}`),
    existantes,
    autresColonnesEnNotes: true,
  });

describe("fichiers CSV", () => {
  it("reconnaît le séparateur, les guillemets et les retours à la ligne", () => {
    expect(lireCsv('a;b\r\n"x;1";"dit ""oui""\nfin"\r\n')).toEqual([
      ["a", "b"],
      ["x;1", 'dit "oui"\nfin'],
    ]);
    expect(lireCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(lireCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("lit les accents d'un ancien fichier Windows et d'un fichier UTF-8", () => {
    expect(decoderTexte(new Uint8Array([0x53, 0x6f, 0x63, 0x69, 0xe9, 0x74, 0xe9]))).toBe("Société");
    expect(decoderTexte(new TextEncoder().encode("\uFEFFSociété"))).toBe("Société");
  });

  it("neutralise les formules à l'export", () => {
    expect(ecrireCsv([["=1+1", "a;b", "-"]])).toBe("\uFEFF'=1+1;\"a;b\";'-\r\n");
  });
});

describe("reconnaissance", () => {
  it("associe les titres courants, en français et en anglais", () => {
    expect(devinerCorrespondance(["Company", "Position", "Status", "Date applied", "Follow-up", "Link"])).toEqual({
      entreprise: 0, poste: 1, statut: 2, dateCandidature: 3, dateProchaineAction: 4, lienOffre: 5,
    });
    // « Date d'entretien » n'est pas la date de candidature.
    expect(devinerCorrespondance(["Entreprise", "Date d'entretien"])).toEqual({ entreprise: 0 });
  });

  it.each([
    ["Entretien RH passé", "Entretien"], ["En attente de réponse", "Postulé"],
    ["Non retenu", "Refusé"], ["Pas encore postulé", "À postuler"], ["à relancer", "Postulé"],
    ["Relancé le 12/01", "Relancé"], ["Rejected", "Refusé"], ["Offer", "Offre reçue"],
    ["accepté", "Accepté"], ["Applied", "Postulé"], ["Bizarre", null], ["", null],
  ])("statut « %s » → %s", (valeur, attendu) => {
    expect(devinerStatut(valeur)).toBe(attendu);
  });

  it.each([
    ["07/01/2027", "2027-01-07"], ["7-1-27", "2027-01-07"], ["2027-01-07", "2027-01-07"],
    ["2027-01-07T09:00:00", "2027-01-07"], ["jeudi 7 janvier 2027", "2027-01-07"],
    ["1er mars 2027", "2027-03-01"], ["mardi 2 mars 2027", "2027-03-02"],
    ["March 3, 2027", "2027-03-03"], ["31/02/2027", null], ["mi-janvier", null], ["12/01", null], ["", null],
  ])("date « %s » → %s", (texte, attendu) => {
    expect(lireDate(texte)).toBe(attendu);
  });

  it("reconnaît une colonne de dates américaines", () => {
    expect(moisEnPremier(["03/04/2027", "03/25/2027"])).toBe(true);
    expect(moisEnPremier(["03/04/2027", "25/03/2027"])).toBe(false);
    expect(moisEnPremier(["03/04/2027"])).toBe(false);
    expect(lireDate("03/25/2027", true)).toBe("2027-03-25");
  });
});

describe("classeur Excel", () => {
  const feuilles = lireXlsx(new Uint8Array(readFileSync("tests/exemples/candidatures.xlsx")));
  const tableau = preparerTableau(feuilles[1].lignes)!;

  it("trouve les titres sous un titre général, et ignore une feuille sans tableau", () => {
    expect(feuilles.map((f) => f.nom)).toEqual(["Lisez-moi", "Candidatures"]);
    expect(preparerTableau(feuilles[0].lignes)).toBeNull();
    expect(tableau.titres[0]).toBe("Société");
    expect(tableau.lignes).toHaveLength(4);
  });

  it("convertit les lignes sans rien perdre", () => {
    const { candidatures, sansEntreprise, misesEnNotes } = importer(tableau);
    expect(sansEntreprise).toBe(1);
    expect(misesEnNotes).toBe(1);
    expect(candidatures[0]).toMatchObject({
      id: "id-0", entreprise: "Banque Exemple", poste: "Stage M&A", statut: "Postulé",
      dateCandidature: "2027-01-07", dateProchaineAction: "2027-01-21", localisation: "Paris",
      contactEmail: "camille@exemple.fr", autresContacts: [{ nom: "", email: "rh@exemple.fr" }],
      lienOffre: "https://www.exemple.fr/offre", remuneration: "1500",
      notes: "Bon contact au forum\nSecteur : M&A",
    });
    expect(candidatures[1]).toMatchObject({ statut: "Entretien", dateCandidature: "2026-12-01" });
    expect(candidatures[2]).toMatchObject({ statut: "Refusé", dateCandidature: "", contactEmail: "", lienOffre: "" });
    expect(candidatures[2].notes).toBe(
      "Date de candidature : mi-novembre\nLien vers l'offre : voir mail\nContact (email) : pas d'adresse\nSecteur : TS",
    );
  });

  it("repère les candidatures déjà présentes, sauf celles d'un premier essai", () => {
    const [premiere] = importer(tableau).candidatures;
    const autre = { ...premiere, id: "ailleurs", entreprise: "BANQUE  exemple" };
    expect(importer(tableau, [autre]).candidatures.map((c) => c.dejaPresente)).toEqual([true, false, false]);
    expect(importer(tableau, [premiere]).candidatures[0].dejaPresente).toBe(false);
  });
});

it.each(["fr", "en"] as const)("un export se réimporte à l'identique (%s)", (langue) => {
  const origine: Candidature = {
    id: "x", entreprise: "+Exemple; & Cie", poste: 'Stage "TS"', typeContrat: "Alternance", localisation: "Lyon",
    statut: "Offre reçue", dateCandidature: "2027-01-07", source: "Salon / forum", prochaineAction: "Répondre",
    dateProchaineAction: "2027-02-01", niveauInteret: "Élevé", remuneration: "1 300 €", lienOffre: "https://a.fr/b?c=1;2",
    contactNom: "Camille Martin", contactEmail: "c@a.fr", autresContacts: [], notes: "ligne 1\nligne 2",
    dossierId: "d1", cvId: null,
  };
  const csv = candidaturesVersCsv([origine], new Map([["d1", "PE"]]), langue);
  const tableau = preparerTableau(lireCsv(decoderTexte(new TextEncoder().encode(csv))))!;
  const [relue] = importer(tableau).candidatures;
  expect(relue).toEqual({ ...origine, id: "id-0", dossierId: null, nomDossier: "PE", dejaPresente: false });
});

it.each(["fr", "en"] as const)("un export garde chaque statut, contrat, source et intérêt (%s)", (langue) => {
  const nombre = Math.max(STATUTS.length, SOURCES.length);
  const lignes = Array.from({ length: nombre }, (_, i): Candidature => ({
    id: `${i}`, entreprise: `Exemple ${i}`, poste: "Analyste", typeContrat: TYPES_CONTRAT[i % TYPES_CONTRAT.length], localisation: "",
    statut: STATUTS[i % STATUTS.length], dateCandidature: "", source: SOURCES[i % SOURCES.length], prochaineAction: "",
    dateProchaineAction: "", niveauInteret: NIVEAUX_INTERET[i % NIVEAUX_INTERET.length], remuneration: "", lienOffre: "",
    contactNom: "", contactEmail: "", autresContacts: [], notes: "", dossierId: null, cvId: null,
  }));
  const relues = importer(preparerTableau(lireCsv(candidaturesVersCsv(lignes, new Map(), langue)))!).candidatures;
  const choix = (c: Candidature) => [c.statut, c.typeContrat, c.source, c.niveauInteret, c.notes];
  expect(relues.map(choix)).toEqual(lignes.map(choix));
});

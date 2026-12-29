import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  NIVEAUX_INTERET,
  SOURCES,
  STATUTS,
  TYPES_CONTRAT,
} from "@/lib/candidatures/types";
import { LIBELLES_CHAMPS } from "@/lib/candidatures/import";
import { FORMATS_ENTRETIEN } from "@/lib/entretiens/types";
import { dateComplete, dateCourte, ecrireDate } from "@/lib/i18n/dates";
import { EN } from "@/lib/i18n/en";
import { langueDuCompte, langueDuNavigateur } from "@/lib/i18n/langues";
import { traducteur } from "@/lib/i18n/traduire";

// Lit le code pour y trouver les textes à traduire et ceux qui ont été oubliés.
const fichiers = ["app", "components", "lib"].flatMap((dossier) =>
  readdirSync(dossier, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dossier, f).replaceAll("\\", "/")),
);

const ATTRIBUTS = /^(placeholder|aria-label|title|description|libelle|label|titre|vide|texte|bouton|action|detail|alt)$/;
const APPELS = /^(t|t\.riche|t\.nombre|aTraduire|\(await lireT\(\)\))$/;
const LETTRES = /[A-Za-zÀ-ÿ]{2}/;
const NOMS_PROPRES = /^(Landed|Gmail|CV|Google Agenda|https:\/\/…)$/;

const cles = new Map<string, string>(); // Texte français → où il est écrit
const oublies: string[] = [];

for (const fichier of fichiers) {
  const source = ts.createSourceFile(fichier, readFileSync(fichier, "utf8"), ts.ScriptTarget.Latest, true);
  const lieu = (n: ts.Node) => `${fichier}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  // t(a ? "x" : "y") : les deux textes comptent.
  const textes = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n)) cles.set(n.text, lieu(n));
    else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach(textes);
  };
  const visiter = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && APPELS.test(n.expression.getText()))
      n.arguments.forEach(textes);
    // Page rédigée directement dans chaque langue.
    if (!fichier.startsWith("components/confidentialite/")) {
      const oublie = (texte: string) => {
        if (LETTRES.test(texte) && !NOMS_PROPRES.test(texte.trim()))
          oublies.push(`${lieu(n)} ${texte.trim()}`);
      };
      if (ts.isJsxText(n)) oublie(n.text);
      if (ts.isJsxAttribute(n) && ATTRIBUTS.test(n.name.getText()) && n.initializer && ts.isStringLiteral(n.initializer) && !n.initializer.text.startsWith("/"))
        oublie(n.initializer.text);
    }
    ts.forEachChild(n, visiter);
  };
  visiter(source);
}
for (const valeur of [...STATUTS, ...TYPES_CONTRAT, ...SOURCES, ...NIVEAUX_INTERET, ...FORMATS_ENTRETIEN, ...Object.values(LIBELLES_CHAMPS), "aujourd'hui", "demain"])
  cles.set(valeur, "liste de valeurs");

const trous = (texte: string) => (texte.match(/\{\w+\}/g) ?? []).sort();

describe("traduction anglaise", () => {
  it("n'oublie aucun texte", () => {
    expect([...cles].filter(([cle]) => !Object.hasOwn(EN, cle)).map(([cle, ou]) => `${ou} ${cle}`)).toEqual([]);
  });

  it("n'a pas de texte écrit directement dans une page", () => {
    expect(oublies).toEqual([]);
  });

  it("ne garde pas de traduction inutilisée", () => {
    expect(Object.keys(EN).filter((cle) => !cles.has(cle))).toEqual([]);
  });

  it("garde les mêmes valeurs à insérer", () => {
    expect(Object.entries(EN).filter(([fr, en]) => String(trous(fr)) !== String(trous(en)))).toEqual([]);
  });

  it("donne un nom différent à chaque statut, contrat, source et intérêt", () => {
    for (const liste of [STATUTS, TYPES_CONTRAT, SOURCES, NIVEAUX_INTERET, Object.values(LIBELLES_CHAMPS)])
      expect(new Set(liste.map((v) => EN[v])).size).toBe(liste.length);
  });
});

describe("langue", () => {
  it.each([
    ["fr-FR,fr;q=0.9,en;q=0.8", "fr"], ["en-US,en;q=0.9,fr;q=0.5", "fr"], ["en-GB,en", "en"],
    ["it-IT,it;q=0.9", "en"], ["*", "fr"], ["", "fr"], [null, "fr"],
  ])("navigateur « %s » → %s", (entete, attendue) => {
    expect(langueDuNavigateur(entete)).toBe(attendue);
  });

  it("lit celle du compte, français par défaut", () => {
    expect(langueDuCompte({ user_metadata: { langue: "en" } })).toBe("en");
    expect(langueDuCompte({ user_metadata: { langue: "de" } })).toBe("fr");
    expect(langueDuCompte(null)).toBe("fr");
  });

  it("accorde les nombres", () => {
    const nombre = (langue: "fr" | "en", n: number) =>
      traducteur(langue).nombre(n, "{n} candidature", "{n} candidatures");
    expect([0, 1, 2].map((n) => nombre("fr", n))).toEqual(["0 candidature", "1 candidature", "2 candidatures"]);
    expect([0, 1, 2].map((n) => nombre("en", n))).toEqual(["0 applications", "1 application", "2 applications"]);
  });

  it("n'interprète pas une valeur saisie par l'utilisateur", () => {
    expect(traducteur("en")("Entretien — {entreprise}", { entreprise: "{n} $& Co" })).toBe("Interview — {n} $& Co");
  });

  it("écrit les dates sans ambiguïté", () => {
    expect(dateCourte("2027-01-07", "fr")).toBe("07/01");
    expect(dateCourte("2027-01-07", "en")).toBe("7 Jan");
    expect(dateComplete("2027-01-07", "en")).toBe("7 Jan 2027");
    expect(ecrireDate("2027-03-01", "fr", { weekday: "long", day: "numeric", month: "long" })).toBe("lundi 1er mars");
    expect(ecrireDate("2027-03-11", "fr", { day: "numeric", month: "long" })).toBe("11 mars");
  });
});

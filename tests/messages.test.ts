import { describe, expect, it } from "vitest";
import { normaliserLien } from "@/lib/candidatures/lien";
import type { Entretien } from "@/lib/entretiens/types";
import {
  CLES_MODELES,
  lienMessagerie,
  modeleConseille,
  passagesACompleter,
  redigerMessage,
} from "@/lib/messages/modeles";

const candidature = { entreprise: "Exemple", poste: "Stage M&A", dateCandidature: "2026-12-01" };
const entretien: Entretien = {
  id: "e", candidatureId: "c", debut: "2027-01-07T09:00:00Z", fuseau: "Europe/Paris",
  dureeMinutes: 60, format: "Visio", lieu: "", interlocuteurs: "", notes: "",
};

describe("modèles de messages", () => {
  it.each(CLES_MODELES)("« %s » reprend la candidature et signe", (cle) => {
    const vers = { nom: "Camille Martin", email: "" };
    const { objet, texte } = redigerMessage(cle, candidature, entretien, vers, "Alex Durand", "2027-01-08", "fr");
    expect(`${objet}\n${texte}`).toContain(cle === "contact" ? "Exemple" : "Stage M&A");
    expect(texte.startsWith("Bonjour Camille Martin,\n\n")).toBe(true);
    expect(texte.endsWith("Bien cordialement,\n\nAlex Durand")).toBe(true);
    expect(texte).not.toMatch(/undefined|null| {2}/);
  });

  it.each(CLES_MODELES)("« %s » existe aussi en anglais", (cle) => {
    const vers = { nom: "Camille Martin", email: "" };
    const message = redigerMessage(cle, candidature, entretien, vers, "Alex Durand", "2027-01-08", "en");
    const tout = `${message.objet}\n${message.texte}`;
    expect(tout).toContain(cle === "contact" ? "Exemple" : "Stage M&A");
    expect(tout).not.toMatch(/undefined|null| {2}|[éèêàçù«»]|\b(le|la|les|du|vous|votre)\b/i);
    expect(message.texte).toMatch(/\n\nAlex Durand$/);
    // Le destinataire inconnu et la signature manquante restent signalés.
    expect(passagesACompleter(redigerMessage(cle, candidature, null, null, "", "2027-01-08", "en"))).toContain("[Your full name]");
  });

  it("précise les dates, avec l'année si elle est passée", () => {
    expect(redigerMessage("relance", candidature, null, null, "", "2027-01-08", "fr").texte).toContain("envoyée le 1er décembre 2026.");
    expect(redigerMessage("remerciement", candidature, entretien, null, "", "2027-01-08", "fr").texte).toContain("le 7 janvier au sujet");
  });

  it("signale ce qui reste à compléter", () => {
    const message = redigerMessage("relanceEntretien", candidature, null, null, "", "2027-01-08", "fr");
    expect(passagesACompleter(message)).toEqual(["[Votre prénom et nom]"]);
  });

  it("conseille un modèle selon le statut", () => {
    const fin = Date.parse(entretien.debut) + 3_600_000;
    expect(modeleConseille("Postulé", null, fin)).toBe("relance");
    expect(modeleConseille("Entretien", entretien, fin + 3_600_000)).toBe("remerciement");
    expect(modeleConseille("Entretien", entretien, fin + 5 * 86_400_000)).toBe("relanceEntretien");
  });

  it("prépare un lien de messagerie sans caractère gênant", () => {
    expect(lienMessagerie("a@b.fr", { objet: "R&D ?", texte: "a\nb" })).toBe("mailto:a@b.fr?subject=R%26D%20%3F&body=a%0D%0Ab");
  });
});

describe("lien d'une offre", () => {
  it.each([
    ["www.exemple.fr/a", "https://www.exemple.fr/a"], [" https://exemple.fr ", "https://exemple.fr"],
    ["exemple.fr:8080/a", "https://exemple.fr:8080/a"], ["", ""],
    ["javascript:alert(1)", null], ["voir mail", null], ["mailto:a@b.fr", null], ["exemple", null],
  ])("« %s » → %s", (saisie, attendu) => {
    expect(normaliserLien(saisie)).toBe(attendu);
  });
});

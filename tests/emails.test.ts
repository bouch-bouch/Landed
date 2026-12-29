import { describe, expect, it } from "vitest";
import { genererIcs } from "@/lib/entretiens/ics";
import { construireEmail, objetEmail } from "@/lib/rappels/email";

const entretien = {
  entreprise: "Exemple", poste: "Analyst", fuseau: "Europe/Paris", dureeMinutes: 60, format: "Visio" as const,
  lieu: "https://visio.example/1", interlocuteurs: "Camille Martin", notes: "", quand: "demain" as const, heure: "10:00",
};
const relances = [{ entreprise: "Exemple", poste: null, date_prochaine_action: "2027-01-07", prochaine_action: null }];
// Mots français qui trahiraient un texte non traduit.
const FRANCAIS = /[éèêàçùÉ«»]|\b(le|la|les|du|des|vous|votre|tes|avec|heure|relances?|entretiens?)\b/i;

describe("emails de rappel et agenda", () => {
  const email = (langue: "fr" | "en") =>
    construireEmail({ entretiens: [entretien], nbEntretiens: 1, relances, nbRelances: 2, origine: "https://exemple.fr", langue })
      .replace(/<[^>]+>/g, " ");

  it("s'écrivent en entier dans la langue du compte", () => {
    expect(objetEmail([entretien], "fr")).toBe("Entretien demain à 10:00 : Exemple — Landed");
    expect(objetEmail([entretien], "en")).toBe("Interview tomorrow at 10:00: Exemple — Landed");
    expect(objetEmail([], "en")).not.toMatch(FRANCAIS);
    expect(email("fr")).toContain("1 entretien et 2 relances à faire");
    expect(email("en")).toContain("1 interview and 2 follow-ups due");
    expect(email("en")).not.toMatch(FRANCAIS);
  });

  it("traduisent aussi le lien d'agenda", () => {
    const evenement = { ...entretien, id: "e", debut: "2027-01-07T09:00:00Z" };
    const ics = genererIcs([evenement], 0, "en");
    expect(ics).toContain("SUMMARY:Interview — Exemple");
    expect(ics).toContain("Format: Video call");
  });
});

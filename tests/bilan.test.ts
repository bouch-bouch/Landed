import { describe, expect, it } from "vitest";
import { calculerBilan, lundiDe } from "@/lib/candidatures/bilan";
import { calculerEfficacite } from "@/lib/candidatures/efficacite";
import type { Candidature } from "@/lib/candidatures/types";
import type { Cv } from "@/lib/cvs/types";
import type { Entretien } from "@/lib/entretiens/types";

const candidature = (id: string, champs: Partial<Candidature>): Candidature => ({
  id, entreprise: id, poste: "Stage", typeContrat: "Stage", localisation: "", statut: "Postulé",
  dateCandidature: "", source: "LinkedIn", prochaineAction: "", dateProchaineAction: "", niveauInteret: "Moyen",
  remuneration: "", lienOffre: "", contactNom: "", contactEmail: "", autresContacts: [], notes: "",
  dossierId: null, cvId: null, ...champs,
});
const entretien = (candidatureId: string, debut: string): Entretien => ({
  id: `${candidatureId}-${debut}`, candidatureId, debut, fuseau: "Europe/Paris", dureeMinutes: 60,
  format: "Visio", lieu: "", interlocuteurs: "", notes: "",
});

// Mercredi 6 janvier 2027, midi à Paris.
const AUJOURDHUI = "2027-01-06";
const MAINTENANT = Date.parse("2027-01-06T11:00:00Z");
const bilan = (c: Candidature[], e: Entretien[] = []) => calculerBilan(c, e, AUJOURDHUI, MAINTENANT);

describe("bilan de la semaine", () => {
  it("fait commencer la semaine le lundi", () => {
    expect(["2027-01-04", "2027-01-06", "2027-01-10", "2027-01-11"].map(lundiDe)).toEqual([
      "2027-01-04", "2027-01-04", "2027-01-04", "2027-01-11",
    ]);
  });

  it("compte les envois et les entretiens, à cheval sur deux années", () => {
    const { cetteSemaine, semaineDerniere } = bilan(
      [
        candidature("a", { dateCandidature: "2027-01-04" }),
        candidature("b", { dateCandidature: "2027-01-05", statut: "À postuler" }), // Pas envoyée
        candidature("c", { dateCandidature: "2027-01-03" }),
        candidature("d", { dateCandidature: "2026-12-28", statut: "Refusé" }),
        candidature("e", { dateCandidature: "2026-12-27" }),
      ],
      [entretien("a", "2027-01-05T09:00:00Z"), entretien("d", "2026-12-30T09:00:00Z")],
    );
    expect(cetteSemaine).toEqual({ envoyees: 1, entretiens: 1 });
    expect(semaineDerniere).toEqual({ envoyees: 2, entretiens: 1 });
  });

  it("liste ce qui est à faire, retards d'abord, sans les candidatures terminées", () => {
    const { aFaire } = bilan(
      [
        candidature("demain", { dateProchaineAction: "2027-01-07" }),
        candidature("retard", { dateProchaineAction: "2027-01-02" }),
        candidature("loin", { dateProchaineAction: "2027-01-14" }),
        candidature("finie", { dateProchaineAction: "2027-01-07", statut: "Refusé" }),
        candidature("rdv", { statut: "Entretien" }),
      ],
      [entretien("rdv", "2027-01-07T09:00:00Z"), entretien("finie", "2027-01-07T09:00:00Z")],
    );
    expect(aFaire.map((a) => [a.candidature.id, a.enRetard, !!a.entretien])).toEqual([
      ["retard", true, false], ["rdv", false, true], ["demain", false, false],
    ]);
  });

  it("repère ce qui dort depuis deux semaines", () => {
    const { endormies } = bilan(
      [
        candidature("dort", { dateCandidature: "2026-12-23" }),
        candidature("plus vieille", { dateCandidature: "2026-11-01", statut: "Relancé" }),
        candidature("récente", { dateCandidature: "2026-12-24" }),
        candidature("suivie", { dateCandidature: "2026-11-01", dateProchaineAction: "2027-02-01" }),
        candidature("vue", { dateCandidature: "2026-11-01", statut: "Entretien" }),
        candidature("prévue", { dateCandidature: "2026-11-01", statut: "Entretien" }),
        candidature("finie", { dateCandidature: "2026-11-01", statut: "Accepté" }),
        candidature("sans date", {}),
      ],
      [entretien("vue", "2027-01-04T09:00:00Z"), entretien("prévue", "2027-02-04T09:00:00Z")],
    );
    expect(endormies.map((e) => [e.candidature.id, e.jours])).toEqual([["plus vieille", 66], ["dort", 14]]);
  });
});

it("compte réponses et entretiens par source et par CV", () => {
  const cv: Cv = { id: "cv", label: "PE", fileName: "a.pdf", storagePath: "", fileSize: 1, mimeType: "", isPrimary: true, createdAt: "" };
  const { envoyees, parSource, parCv } = calculerEfficacite(
    [
      candidature("a", { statut: "Refusé", cvId: "cv" }), // Refusée après un entretien
      candidature("b", { statut: "Refusé" }),
      candidature("c", {}),
      candidature("d", { statut: "Offre reçue", source: "Salon / forum", cvId: "cv" }),
      candidature("e", { statut: "À postuler" }),
      candidature("f", { statut: "Abandonné" }),
    ],
    [entretien("a", "2027-01-05T09:00:00Z")],
    [cv],
  );
  expect(envoyees).toBe(4);
  expect(parSource).toEqual([
    { libelle: "LinkedIn", envoyees: 3, reponses: 2, entretiens: 1 },
    { libelle: "Salon / forum", envoyees: 1, reponses: 1, entretiens: 1 },
  ]);
  expect(parCv).toEqual([{ libelle: "PE", envoyees: 2, reponses: 2, entretiens: 2 }]);
});

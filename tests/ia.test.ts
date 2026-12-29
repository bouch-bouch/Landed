import { describe, expect, it } from "vitest";
import { devinerCorrespondance } from "@/lib/candidatures/import";
import { CONSIGNES } from "@/lib/ia/consignes";
import { TEXTES_A_COPIER } from "@/lib/ia/texte-a-copier";

describe("textes donnés aux IA", () => {
  it.each([
    ["fr", "Entreprise |"], ["en", "Company |"],
  ] as const)("demande un tableau dont l'import reconnaît chaque colonne (%s)", (langue, debut) => {
    const titres = TEXTES_A_COPIER[langue].split("\n")
      .find((ligne) => ligne.startsWith(debut))!
      .split(" | ");
    const colonnes = Object.values(devinerCorrespondance(titres));
    expect([...colonnes].sort((a, b) => a - b)).toEqual(titres.map((_, i) => i));
  });

  it("met l'essentiel dans les 512 premiers caractères", () => {
    const debut = CONSIGNES.slice(0, 512);
    for (const mot of ["lire_guide", "lister_candidatures", "attends son accord"])
      expect(debut).toContain(mot);
  });
});

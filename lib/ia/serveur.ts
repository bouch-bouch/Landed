// =========================================================================
// Ce que Landed propose à une IA connectée (serveur uniquement)
// -------------------------------------------------------------------------
// Protocole MCP : le standard que Claude et ChatGPT utilisent pour se brancher à
// une application. Chaque « outil » ci-dessous est une action que l'IA peut
// demander. Volontairement, AUCUN outil ne supprime.
//
// En « lecture seule », les outils qui écrivent ne sont même pas annoncés.
// =========================================================================

import "server-only";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  NIVEAUX_INTERET,
  SOURCES,
  STATUTS,
  TYPES_CONTRAT,
} from "@/lib/candidatures/types";
import { FORMATS_ENTRETIEN, LONGUEUR_MAX } from "@/lib/entretiens/types";
import { CONSIGNES, GUIDES, SUJETS } from "./consignes";
import {
  ErreurIa,
  ajouter,
  ajouterEntretien,
  lireDetail,
  lister,
  modifier,
  modifierEntretien,
} from "./donnees";

const NB_AJOUTS_PAR_ENVOI = 25;

// --- Champs acceptés --------------------------------------------------------

const texte = (max: number) => z.string().trim().max(max);
const date = z.iso.date().describe("Date au format AAAA-MM-JJ");
const vide = z.literal("");
// Seulement http(s) : ce lien devient cliquable dans Landed.
const lien = z.url({ protocol: /^https?$/ }).max(2000);

const champs = {
  type_contrat: z.enum(TYPES_CONTRAT),
  localisation: texte(200).describe("Ville ou pays"),
  statut: z.enum(STATUTS),
  source: z.enum(SOURCES).describe("Où l'offre a été trouvée"),
  prochaine_action: texte(500).describe("Ex. « Relancer par email »"),
  interet: z.enum(NIVEAUX_INTERET),
  remuneration: texte(200),
  contact_nom: texte(200),
  dossier: texte(200).describe("Nom d'un dossier existant dans Landed"),
};

const nouvelleCandidature = z.strictObject({
  entreprise: texte(200).min(1),
  poste: texte(300).min(1),
  ...z.object(champs).partial().shape,
  date_candidature: date.optional(),
  date_prochaine_action: date
    .optional()
    .describe("Jour du rappel envoyé à l'étudiant, AAAA-MM-JJ"),
  lien_offre: lien.optional(),
  contact_email: z.email().max(320).optional(),
  notes: texte(5000).optional(),
});

const EFFACER = "Une chaîne vide efface la valeur.";
const modification = z.strictObject({
  id: z.uuid(),
  entreprise: texte(200).min(1).optional(),
  poste: texte(300).min(1).optional(),
  ...z.object(champs).partial().shape,
  date_candidature: z.union([date, vide]).optional().describe(EFFACER),
  date_prochaine_action: z.union([date, vide]).optional().describe(EFFACER),
  lien_offre: z.union([lien, vide]).optional().describe(EFFACER),
  contact_email: z
    .union([z.email().max(320), vide])
    .optional()
    .describe(EFFACER),
  note_a_ajouter: texte(5000)
    .min(1)
    .optional()
    .describe("Ajoutée à la suite des notes existantes, sans rien effacer"),
});

const fuseau = z
  .string()
  .max(64)
  .refine((f) => {
    try {
      return Boolean(new Intl.DateTimeFormat("fr", { timeZone: f }));
    } catch {
      return false;
    }
  }, "Fuseau inconnu (exemples : Europe/Paris, Europe/London)");
const heure = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure au format HH:MM");

const champsEntretien = {
  duree_minutes: z.int().min(5).max(1440).optional(),
  format: z.enum(FORMATS_ENTRETIEN).optional(),
  lieu: texte(LONGUEUR_MAX.lieu)
    .optional()
    .describe("Lien de la visio, numéro de téléphone ou adresse"),
  interlocuteurs: texte(LONGUEUR_MAX.interlocuteurs).optional(),
};

// --- Réponses ---------------------------------------------------------------

const repondre = (contenu: unknown) => ({
  content: [
    {
      type: "text" as const,
      text: typeof contenu === "string" ? contenu : JSON.stringify(contenu),
    },
  ],
});

// Une panne ne révèle rien à l'IA ; les journaux ne gardent que le code.
async function executer(action: () => Promise<unknown>) {
  try {
    return repondre(await action());
  } catch (e) {
    if (e instanceof ErreurIa)
      return { ...repondre(e.message), isError: true };
    console.error("[ia/outil]", e instanceof Error ? e.message : "erreur");
    return {
      ...repondre(
        "Landed n'a pas pu répondre. Vérifie ce qui a été enregistré avec « lister_candidatures » avant de réessayer.",
      ),
      isError: true,
    };
  }
}

const LECTURE = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const AJOUT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};
// Une modification remplace une valeur : l'IA doit demander confirmation.
const MODIFICATION = { ...AJOUT, destructiveHint: true, idempotentHint: true };

// --- Serveur ----------------------------------------------------------------

export function creerServeurIa(userId: string, peutModifier: boolean) {
  const serveur = new McpServer(
    { name: "landed", title: "Landed", version: "1.0.0" },
    {
      instructions: peutModifier
        ? CONSIGNES
        : `${CONSIGNES}\nL'étudiant t'a donné un accès en LECTURE SEULE : tu ne peux rien ajouter ni modifier. S'il te le demande, dis-lui de changer ce réglage dans Landed (Profil → Votre IA).`,
    },
  );

  serveur.registerTool(
    "lire_guide",
    {
      title: "Lire le mode d'emploi de Landed",
      description:
        "Mode d'emploi de Landed. À lire AVANT de chercher des candidatures dans des emails (emails), de reprendre un Excel (tableau), d'ajouter une offre (offre), de préparer des relances (relances) ou d'enregistrer un entretien (entretiens). « fonctionnement » explique les statuts et l'application.",
      inputSchema: z.strictObject({ sujet: z.enum(SUJETS) }),
      annotations: LECTURE,
    },
    async ({ sujet }) => repondre(GUIDES[sujet]),
  );

  serveur.registerTool(
    "lister_candidatures",
    {
      title: "Voir les candidatures",
      description:
        "Liste les candidatures de l'étudiant (résumé), des plus récentes aux plus anciennes, avec leur identifiant et les dossiers existants.",
      inputSchema: z.strictObject({
        recherche: texte(200).optional().describe("Entreprise ou poste"),
        statuts: z.array(z.enum(STATUTS)).max(STATUTS.length).optional(),
        dossier: texte(200).optional(),
        relances_dues: z
          .boolean()
          .optional()
          .describe("Seulement celles à relancer aujourd'hui ou en retard"),
        a_partir_de: z.int().min(0).default(0),
        nombre: z.int().min(1).max(200).default(100),
      }),
      annotations: LECTURE,
    },
    (filtres) => executer(() => lister(userId, filtres)),
  );

  serveur.registerTool(
    "lire_candidature",
    {
      title: "Lire une candidature",
      description:
        "Tout le détail d'une candidature : contacts, notes, lien de l'offre et entretiens.",
      inputSchema: z.strictObject({ id: z.uuid() }),
      annotations: LECTURE,
    },
    ({ id }) => executer(() => lireDetail(userId, id)),
  );

  if (!peutModifier) return serveur;

  serveur.registerTool(
    "ajouter_candidatures",
    {
      title: "Ajouter des candidatures",
      description: `Ajoute 1 à ${NB_AJOUTS_PAR_ENVOI} candidatures, après accord de l'étudiant. Celles qui existent déjà (même entreprise et même poste) sont laissées de côté et signalées. Sans précision : contrat « Stage », statut « À postuler ».`,
      inputSchema: z.strictObject({
        candidatures: z
          .array(nouvelleCandidature)
          .min(1)
          .max(NB_AJOUTS_PAR_ENVOI),
        accepter_doublons: z
          .boolean()
          .default(false)
          .describe("Seulement si l'étudiant confirme avoir postulé deux fois"),
      }),
      annotations: AJOUT,
    },
    ({ candidatures, accepter_doublons }) =>
      executer(() => ajouter(userId, candidatures, accepter_doublons)),
  );

  serveur.registerTool(
    "modifier_candidature",
    {
      title: "Modifier une candidature",
      description:
        "Modifie seulement les champs fournis (statut, relance, contact…). Les notes existantes ne sont jamais remplacées.",
      inputSchema: modification,
      annotations: MODIFICATION,
    },
    ({ id, note_a_ajouter, ...reste }) =>
      executer(() => modifier(userId, id, reste, note_a_ajouter)),
  );

  serveur.registerTool(
    "ajouter_entretien",
    {
      title: "Ajouter un entretien",
      description:
        "Ajoute un entretien à une candidature. L'étudiant recevra un rappel la veille et le jour même.",
      inputSchema: z.strictObject({
        candidature_id: z.uuid(),
        date,
        heure,
        fuseau: fuseau.default("Europe/Paris"),
        ...champsEntretien,
      }),
      annotations: AJOUT,
    },
    ({ candidature_id, ...e }) =>
      executer(() => ajouterEntretien(userId, candidature_id, e)),
  );

  serveur.registerTool(
    "modifier_entretien",
    {
      title: "Modifier un entretien",
      description:
        "Déplace ou complète un entretien. Son identifiant est donné par « lire_candidature ».",
      inputSchema: z.strictObject({
        id: z.uuid(),
        date: date.optional(),
        heure: heure.optional(),
        fuseau: fuseau.optional(),
        ...champsEntretien,
      }),
      annotations: MODIFICATION,
    },
    ({ id, ...e }) => executer(() => modifierEntretien(userId, id, e)),
  );

  return serveur;
}

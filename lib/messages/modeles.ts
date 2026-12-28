// =========================================================================
// Modèles de messages (relance, remerciement, prise de contact…)
// -------------------------------------------------------------------------
// Du texte pur, sans JSX : chaque modèle reçoit ce que l'on sait de la candidature
// et renvoie un objet et un texte, que l'utilisateur relit et modifie avant de les
// envoyer lui-même. Landed n'envoie rien.
//
// Ce que Landed ne peut pas deviner est laissé [entre crochets] : l'écran invite à
// compléter tant qu'il en reste (voir « passagesACompleter »).
// =========================================================================

import type { Candidature, Statut } from "@/lib/candidatures/types";
import { dansFuseau } from "@/lib/entretiens/dates";
import { finEntretien, type Entretien } from "@/lib/entretiens/types";

export type Contexte = {
  entreprise: string;
  poste: string;
  contact: string; // Nom du destinataire, vide si inconnu
  signature: string; // Prénom et nom de l'utilisateur, vide si inconnus
  dateCandidature: string; // « AAAA-MM-JJ », vide si inconnue
  dateEntretien: string; // Dernier entretien passé, vide s'il n'y en a pas
  aujourdhui: string;
};

export type Message = { objet: string; texte: string };

type Modele = {
  titre: string;
  usage: string; // Quand s'en servir
  rediger: (c: Contexte) => Message;
};

// « 7 janvier », avec l'année si ce n'est pas celle d'aujourd'hui.
function jour(date: string, aujourdhui: string): string {
  return new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("fr-FR", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      ...(date.slice(0, 4) !== aujourdhui.slice(0, 4) && { year: "numeric" }),
    })
    .replace(/^1 /, "1er ");
}

// Assemble salutation, paragraphes et signature.
function lettre(c: Contexte, ...paragraphes: string[]): string {
  return [
    c.contact ? `Bonjour ${c.contact},` : "Bonjour,",
    ...paragraphes,
    c.signature || "[Votre prénom et nom]",
  ].join("\n\n");
}

export const MODELES = {
  relance: {
    titre: "Relancer après une candidature",
    usage: "Sans réponse une à deux semaines après l'envoi.",
    rediger: (c) => ({
      objet: `Candidature « ${c.poste} » : suite à mon envoi`,
      texte: lettre(
        c,
        `Je me permets de revenir vers vous au sujet de ma candidature au poste « ${c.poste} » chez ${c.entreprise}${c.dateCandidature ? `, envoyée le ${jour(c.dateCandidature, c.aujourdhui)}` : ""}.`,
        "Ce poste m'intéresse toujours vivement, en particulier pour [ce qui vous attire dans le poste ou l'équipe]. Pourriez-vous me dire où en est le processus de recrutement ?",
        "Je reste disponible pour un échange, à votre convenance, et peux vous transmettre tout document utile.",
        "Bien cordialement,",
      ),
    }),
  },
  remerciement: {
    titre: "Remercier après un entretien",
    usage: "Le jour même ou le lendemain de l'entretien.",
    rediger: (c) => ({
      objet: `Merci pour notre échange, poste « ${c.poste} »`,
      texte: lettre(
        c,
        `Merci pour le temps que vous m'avez accordé ${c.dateEntretien ? `le ${jour(c.dateEntretien, c.aujourdhui)}` : "lors de notre entretien"} au sujet du poste « ${c.poste} ».`,
        `Notre échange sur [un sujet précis abordé pendant l'entretien] a confirmé mon envie de rejoindre ${c.entreprise}.`,
        "Je reste à votre disposition pour toute information complémentaire et me réjouis de connaître la suite.",
        "Bien cordialement,",
      ),
    }),
  },
  relanceEntretien: {
    titre: "Relancer après un entretien",
    usage: "Si le délai annoncé pour la réponse est dépassé.",
    rediger: (c) => ({
      objet: `Suite à notre entretien, poste « ${c.poste} »`,
      texte: lettre(
        c,
        `Nous avons échangé ${c.dateEntretien ? `le ${jour(c.dateEntretien, c.aujourdhui)} ` : ""}au sujet du poste « ${c.poste} » chez ${c.entreprise}, et je vous en remercie à nouveau.`,
        "Avez-vous pu avancer dans votre décision ? Ma motivation est intacte et je suis disponible pour un nouvel échange si cela peut vous être utile.",
        "Bien cordialement,",
      ),
    }),
  },
  contact: {
    titre: "Demander un échange à un contact",
    usage: "Un ancien de votre école, ou une personne de l'équipe visée.",
    rediger: (c) => ({
      objet: `Votre expérience chez ${c.entreprise}`,
      texte: lettre(
        c,
        `Actuellement en [votre formation et votre école], je m'intéresse de près à ${c.entreprise} et plus particulièrement au poste « ${c.poste} ».`,
        "Votre parcours a retenu mon attention, notamment [un élément précis de son parcours]. Auriez-vous 15 minutes dans les prochains jours pour me parler de votre expérience et de votre équipe ?",
        "Je m'adapte bien sûr à vos disponibilités. Merci d'avance pour votre aide.",
        "Bien cordialement,",
      ),
    }),
  },
  delai: {
    titre: "Demander un délai pour répondre à une offre",
    usage: "Quand d'autres processus sont encore en cours.",
    rediger: (c) => ({
      objet: `Votre proposition pour le poste « ${c.poste} »`,
      texte: lettre(
        c,
        `Je vous remercie vivement pour votre proposition concernant le poste « ${c.poste} ». Elle retient toute mon attention.`,
        "Afin de vous donner une réponse réfléchie, me serait-il possible de revenir vers vous d'ici le [date souhaitée] ?",
        "Je vous remercie de votre compréhension et reste à votre disposition pour en discuter.",
        "Bien cordialement,",
      ),
    }),
  },
  refus: {
    titre: "Décliner une offre ou se retirer",
    usage: "Pour garder une bonne relation avec le recruteur.",
    rediger: (c) => ({
      objet: `Ma candidature au poste « ${c.poste} »`,
      texte: lettre(
        c,
        `Je vous remercie pour le temps consacré à ma candidature au poste « ${c.poste} » et pour la qualité de nos échanges.`,
        "Après réflexion, j'ai décidé de ne pas y donner suite, ayant choisi une autre opportunité plus proche de mon projet actuel.",
        `Je garde une très bonne impression de ${c.entreprise} et espère que nos chemins se recroiseront.`,
        "Bien cordialement,",
      ),
    }),
  },
} satisfies Record<string, Modele>;

export type CleModele = keyof typeof MODELES;
export const CLES_MODELES = Object.keys(MODELES) as CleModele[];

// --- Choix de départ ------------------------------------------------------

const DEUX_JOURS_MS = 2 * 24 * 3600 * 1000;

// Dernier entretien déjà terminé d'une candidature, ou null.
export function dernierEntretienPasse(
  entretiens: Entretien[],
  candidatureId: string,
  maintenant: number,
): Entretien | null {
  return entretiens
    .filter(
      (e) => e.candidatureId === candidatureId && finEntretien(e) < maintenant,
    )
    .reduce<Entretien | null>(
      (dernier, e) =>
        !dernier || finEntretien(e) > finEntretien(dernier) ? e : dernier,
      null,
    );
}

// Modèle proposé à l'ouverture, selon l'avancement de la candidature.
export function modeleConseille(
  statut: Statut,
  dernierEntretien: Entretien | null,
  maintenant: number,
): CleModele {
  switch (statut) {
    case "À postuler":
      return "contact";
    case "Entretien":
      return dernierEntretien &&
        maintenant - finEntretien(dernierEntretien) > DEUX_JOURS_MS
        ? "relanceEntretien"
        : "remerciement";
    case "Offre reçue":
      return "delai";
    case "Accepté":
    case "Refusé":
    case "Abandonné":
      return "refus";
    default:
      return "relance";
  }
}

// --- Destinataires et rédaction -------------------------------------------

export type Destinataire = { nom: string; email: string };

export function destinataires(
  c: Pick<Candidature, "contactNom" | "contactEmail" | "autresContacts">,
): Destinataire[] {
  return [
    { nom: c.contactNom, email: c.contactEmail },
    ...c.autresContacts,
  ]
    .map(({ nom, email }) => ({ nom: nom.trim(), email: email.trim() }))
    .filter(({ nom, email }) => nom || email);
}

// Espaces insécables : ni guillemet ni « ? » seul en début ou en fin de ligne.
const insecables = (texte: string) =>
  texte.replace(/« /g, "«\u00a0").replace(/ (?=[»?:])/g, "\u00a0");

export function redigerMessage(
  cle: CleModele,
  candidature: Pick<Candidature, "entreprise" | "poste" | "dateCandidature">,
  dernierEntretien: Entretien | null,
  destinataire: Destinataire | null,
  signature: string,
  aujourdhui: string,
): Message {
  const { objet, texte } = MODELES[cle].rediger({
    entreprise: candidature.entreprise.trim() || "[l'entreprise]",
    poste: candidature.poste.trim() || "[le poste]",
    contact: destinataire?.nom ?? "",
    signature: signature.trim(),
    dateCandidature: candidature.dateCandidature,
    dateEntretien: dernierEntretien
      ? dansFuseau(dernierEntretien.debut, dernierEntretien.fuseau).date
      : "",
    aujourdhui,
  });
  return {
    objet: insecables(objet.replace(/\s+/g, " ")),
    texte: insecables(texte),
  };
}

// Passages laissés entre crochets par le modèle, encore présents dans le texte.
export function passagesACompleter({ objet, texte }: Message): string[] {
  return `${objet}\n${texte}`.match(/\[[^\][\n]+\]/g) ?? [];
}

// Lien qui ouvre la messagerie de l'appareil avec le message prêt à envoyer. Les
// retours à la ligne s'écrivent « %0D%0A » dans ce type de lien.
export function lienMessagerie(email: string, { objet, texte }: Message): string {
  const corps = encodeURIComponent(texte.replace(/\r?\n/g, "\r\n"));
  return `mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent(objet)}&body=${corps}`;
}

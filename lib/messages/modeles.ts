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
import { ecrireDate } from "@/lib/i18n/dates";
import type { Langue } from "@/lib/i18n/langues";
import { aTraduire } from "@/lib/i18n/traduire";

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

// Un modèle peut être écrit en français ou en anglais : la langue du recruteur n'est
// pas forcément celle dans laquelle l'étudiant utilise Landed.
type Modele = {
  titre: string;
  usage: string; // Quand s'en servir
};

export const MODELES = {
  relance: {
    titre: aTraduire("Relancer après une candidature"),
    usage: aTraduire("Sans réponse une à deux semaines après l'envoi."),
  },
  remerciement: {
    titre: aTraduire("Remercier après un entretien"),
    usage: aTraduire("Le jour même ou le lendemain de l'entretien."),
  },
  relanceEntretien: {
    titre: aTraduire("Relancer après un entretien"),
    usage: aTraduire("Si le délai annoncé pour la réponse est dépassé."),
  },
  contact: {
    titre: aTraduire("Demander un échange à un contact"),
    usage: aTraduire("Un ancien de votre école, ou une personne de l'équipe visée."),
  },
  delai: {
    titre: aTraduire("Demander un délai pour répondre à une offre"),
    usage: aTraduire("Quand d'autres processus sont encore en cours."),
  },
  refus: {
    titre: aTraduire("Décliner une offre ou se retirer"),
    usage: aTraduire("Pour garder une bonne relation avec le recruteur."),
  },
} satisfies Record<string, Modele>;

export type CleModele = keyof typeof MODELES;
export const CLES_MODELES = Object.keys(MODELES) as CleModele[];

type Redaction = Record<CleModele, (c: Contexte) => Message>;

// « 7 janvier », avec l'année si ce n'est pas celle d'aujourd'hui.
function jour(date: string, aujourdhui: string, langue: Langue): string {
  return ecrireDate(date, langue, {
    day: "numeric",
    month: "long",
    ...(date.slice(0, 4) !== aujourdhui.slice(0, 4) && { year: "numeric" }),
  });
}

// --- Textes français ------------------------------------------------------

function lettre(c: Contexte, ...paragraphes: string[]): string {
  return [
    c.contact ? `Bonjour ${c.contact},` : "Bonjour,",
    ...paragraphes,
    "Bien cordialement,",
    c.signature || "[Votre prénom et nom]",
  ].join("\n\n");
}

const FRANCAIS: Redaction = {
  relance: (c) => ({
    objet: `Candidature « ${c.poste} » : suite à mon envoi`,
    texte: lettre(
      c,
      `Je me permets de revenir vers vous au sujet de ma candidature au poste « ${c.poste} » chez ${c.entreprise}${c.dateCandidature ? `, envoyée le ${jour(c.dateCandidature, c.aujourdhui, "fr")}` : ""}.`,
      "Ce poste m'intéresse toujours vivement, en particulier pour [ce qui vous attire dans le poste ou l'équipe]. Pourriez-vous me dire où en est le processus de recrutement ?",
      "Je reste disponible pour un échange, à votre convenance, et peux vous transmettre tout document utile.",
    ),
  }),
  remerciement: (c) => ({
    objet: `Merci pour notre échange, poste « ${c.poste} »`,
    texte: lettre(
      c,
      `Merci pour le temps que vous m'avez accordé ${c.dateEntretien ? `le ${jour(c.dateEntretien, c.aujourdhui, "fr")}` : "lors de notre entretien"} au sujet du poste « ${c.poste} ».`,
      `Notre échange sur [un sujet précis abordé pendant l'entretien] a confirmé mon envie de rejoindre ${c.entreprise}.`,
      "Je reste à votre disposition pour toute information complémentaire et me réjouis de connaître la suite.",
    ),
  }),
  relanceEntretien: (c) => ({
    objet: `Suite à notre entretien, poste « ${c.poste} »`,
    texte: lettre(
      c,
      `Nous avons échangé ${c.dateEntretien ? `le ${jour(c.dateEntretien, c.aujourdhui, "fr")} ` : ""}au sujet du poste « ${c.poste} » chez ${c.entreprise}, et je vous en remercie à nouveau.`,
      "Avez-vous pu avancer dans votre décision ? Ma motivation est intacte et je suis disponible pour un nouvel échange si cela peut vous être utile.",
    ),
  }),
  contact: (c) => ({
    objet: `Votre expérience chez ${c.entreprise}`,
    texte: lettre(
      c,
      `Actuellement en [votre formation et votre école], je m'intéresse de près à ${c.entreprise} et plus particulièrement au poste « ${c.poste} ».`,
      "Votre parcours a retenu mon attention, notamment [un élément précis de son parcours]. Auriez-vous 15 minutes dans les prochains jours pour me parler de votre expérience et de votre équipe ?",
      "Je m'adapte bien sûr à vos disponibilités. Merci d'avance pour votre aide.",
    ),
  }),
  delai: (c) => ({
    objet: `Votre proposition pour le poste « ${c.poste} »`,
    texte: lettre(
      c,
      `Je vous remercie vivement pour votre proposition concernant le poste « ${c.poste} ». Elle retient toute mon attention.`,
      "Afin de vous donner une réponse réfléchie, me serait-il possible de revenir vers vous d'ici le [date souhaitée] ?",
      "Je vous remercie de votre compréhension et reste à votre disposition pour en discuter.",
    ),
  }),
  refus: (c) => ({
    objet: `Ma candidature au poste « ${c.poste} »`,
    texte: lettre(
      c,
      `Je vous remercie pour le temps consacré à ma candidature au poste « ${c.poste} » et pour la qualité de nos échanges.`,
      "Après réflexion, j'ai décidé de ne pas y donner suite, ayant choisi une autre opportunité plus proche de mon projet actuel.",
      `Je garde une très bonne impression de ${c.entreprise} et espère que nos chemins se recroiseront.`,
    ),
  }),
};

// --- Textes anglais -------------------------------------------------------

function letter(c: Contexte, ...paragraphes: string[]): string {
  return [
    c.contact ? `Dear ${c.contact},` : "Hello,",
    ...paragraphes,
    "Kind regards,",
    c.signature || "[Your full name]",
  ].join("\n\n");
}

const ANGLAIS: Redaction = {
  relance: (c) => ({
    objet: `Following up on my application: ${c.poste}`,
    texte: letter(
      c,
      `I am writing to follow up on my application for the ${c.poste} position at ${c.entreprise}${c.dateCandidature ? `, which I sent on ${jour(c.dateCandidature, c.aujourdhui, "en")}` : ""}.`,
      "I remain very interested in this role, particularly because of [what draws you to the role or the team]. Could you let me know where things stand in the recruitment process?",
      "I would be happy to talk at a time that suits you, and to send any further documents you may need.",
    ),
  }),
  remerciement: (c) => ({
    objet: `Thank you for your time: ${c.poste}`,
    texte: letter(
      c,
      `Thank you for taking the time to speak with me ${c.dateEntretien ? `on ${jour(c.dateEntretien, c.aujourdhui, "en")}` : "during our interview"} about the ${c.poste} position.`,
      `Our conversation about [a specific topic you discussed] confirmed how much I would like to join ${c.entreprise}.`,
      "Please let me know if you need anything else from me. I look forward to hearing about the next steps.",
    ),
  }),
  relanceEntretien: (c) => ({
    objet: `Following up on our interview: ${c.poste}`,
    texte: letter(
      c,
      `Thank you again for speaking with me ${c.dateEntretien ? `on ${jour(c.dateEntretien, c.aujourdhui, "en")} ` : ""}about the ${c.poste} position at ${c.entreprise}.`,
      "Have you been able to move forward with your decision? I am still very motivated, and I am available for another conversation if that would help.",
    ),
  }),
  contact: (c) => ({
    objet: `Your experience at ${c.entreprise}`,
    texte: letter(
      c,
      `I am currently studying [your programme and school], and I am very interested in ${c.entreprise}, especially the ${c.poste} position.`,
      "Your background caught my attention, in particular [something specific about their career]. Would you have 15 minutes in the coming days to tell me about your experience and your team?",
      "I am of course happy to fit around your schedule. Thank you in advance for your help.",
    ),
  }),
  delai: (c) => ({
    objet: `Your offer: ${c.poste}`,
    texte: letter(
      c,
      `Thank you very much for your offer for the ${c.poste} position. I am giving it my full attention.`,
      "So that I can give you a considered answer, would it be possible to get back to you by [the date you would like]?",
      "Thank you for your understanding. I am happy to discuss this if you wish.",
    ),
  }),
  refus: (c) => ({
    objet: `My application: ${c.poste}`,
    texte: letter(
      c,
      `Thank you for the time you spent on my application for the ${c.poste} position, and for our conversations.`,
      "After careful thought, I have decided not to take it further, as I have chosen another opportunity that is closer to my current plans.",
      `I have a very good impression of ${c.entreprise} and hope our paths will cross again.`,
    ),
  }),
};

const TEXTES: Record<Langue, Redaction> = { fr: FRANCAIS, en: ANGLAIS };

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

// Espaces insécables du français : ni guillemet ni « ? » seul en début ou en fin de ligne.
const insecables = (texte: string) =>
  texte.replace(/« /g, "«\u00a0").replace(/ (?=[»?:])/g, "\u00a0");

export function redigerMessage(
  cle: CleModele,
  candidature: Pick<Candidature, "entreprise" | "poste" | "dateCandidature">,
  dernierEntretien: Entretien | null,
  destinataire: Destinataire | null,
  signature: string,
  aujourdhui: string,
  langue: Langue,
): Message {
  const anglais = langue === "en";
  const { objet, texte } = TEXTES[langue][cle]({
    entreprise:
      candidature.entreprise.trim() ||
      (anglais ? "[the company]" : "[l'entreprise]"),
    poste: candidature.poste.trim() || (anglais ? "[the role]" : "[le poste]"),
    contact: destinataire?.nom ?? "",
    signature: signature.trim(),
    dateCandidature: candidature.dateCandidature,
    dateEntretien: dernierEntretien
      ? dansFuseau(dernierEntretien.debut, dernierEntretien.fuseau).date
      : "",
    aujourdhui,
  });
  const finition = anglais ? (t: string) => t : insecables;
  return {
    objet: finition(objet.replace(/\s+/g, " ")),
    texte: finition(texte),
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

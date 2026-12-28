// =========================================================================
// Échanges avec Google (serveur uniquement)
// -------------------------------------------------------------------------
// Autorisation OAuth et lecture de Gmail. LECTURE SEULE : l'unique permission
// demandée est « gmail.readonly », et seuls les en-têtes et l'extrait des
// emails sont demandés, jamais leur contenu.
//
// Ne JAMAIS écrire dans les logs un jeton, une adresse ou un email : les
// erreurs ci-dessous ne portent que le code de réponse de Google.
// =========================================================================

import "server-only";
import type { Echange } from "./types";

const PERMISSION = "https://www.googleapis.com/auth/gmail.readonly";
const URL_AUTORISATION = "https://accounts.google.com/o/oauth2/v2/auth";
const URL_OAUTH = "https://oauth2.googleapis.com";
const URL_GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";

const DELAI_MAX_MS = 10_000;
const NB_ECHANGES = 10;
const NB_CONTACTS_MAX = 20;

// Recherche des nouvelles réponses : adresses par recherche, emails lus à la
// fois, et nombre maximal de tours (garde-fou).
const NB_ADRESSES_PAR_RECHERCHE = 50;
const NB_EMAILS_PAR_TOUR = 10;
const NB_TOURS_MAX = 10;

// Adresses de Landed déclarées chez Google (retour après autorisation). Pour
// installer sa propre version, renseigner APP_URL avec son adresse.
const ORIGINES = [
  "http://localhost:3000",
  process.env.APP_URL || "https://landed-puce.vercel.app",
].flatMap((adresse) =>
  // Une adresse mal saisie (sans « https:// ») est ignorée.
  /^https?:\/\//.test(adresse) && URL.canParse(adresse)
    ? [new URL(adresse).origin]
    : [],
);

// Faux si la connexion Gmail, facultative, n'a pas été mise en place sur cette
// installation : l'interface n'en parle alors pas.
export function gmailConfigure(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GMAIL_TOKEN_KEY,
  );
}

// Google refuse le jeton : l'utilisateur doit reconnecter Gmail.
export class AccesExpire extends Error {}

// --- Requêtes --------------------------------------------------------------

// Pas de cache : aucune réponse de Google ne doit être conservée par Next.js.
// « etape » identifie l'appel dans les logs s'il n'aboutit pas.
async function requete(
  etape: string,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(DELAI_MAX_MS),
    });
  } catch (e) {
    throw new Error(`${etape} : ${codeReseau(e)}`);
  }
}

// Code d'un échec réseau : « TimeoutError » (délai dépassé), « ENOTFOUND »…
function codeReseau(e: unknown): string {
  if (!(e instanceof Error)) return "inconnu";
  const cause = e.cause as { code?: unknown } | undefined;
  return typeof cause?.code === "string" ? cause.code : e.name;
}

function identifiants() {
  const client_id = process.env.GOOGLE_CLIENT_ID;
  const client_secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!client_id || !client_secret)
    throw new Error("Configuration Google incomplète.");
  return { client_id, client_secret };
}

// Origine de Landed pour cette requête, ou null si elle n'est pas déclarée chez
// Google (ex. adresse de prévisualisation Vercel).
export function origineDeclaree(request: Request): string | null {
  const hote = request.headers.get("host");
  return ORIGINES.find((origine) => new URL(origine).host === hote) ?? null;
}

// Vrai si la requête vient bien d'une page de Landed (protège les routes POST
// contre un formulaire placé sur un autre site).
export function memeOrigine(request: Request): boolean {
  const origine = request.headers.get("origin");
  if (!origine || !URL.canParse(origine)) return false;
  return new URL(origine).host === request.headers.get("host");
}

// --- Autorisation ----------------------------------------------------------

const adresseRetour = (origine: string) => `${origine}/api/gmail/callback`;

export function urlAutorisation(origine: string, etat: string): string {
  const url = new URL(URL_AUTORISATION);
  url.search = new URLSearchParams({
    client_id: identifiants().client_id,
    redirect_uri: adresseRetour(origine),
    response_type: "code",
    scope: PERMISSION,
    access_type: "offline", // Accès durable (jeton de renouvellement)
    prompt: "consent", // Sinon Google ne redonne pas ce jeton
    state: etat,
  }).toString();
  return url.toString();
}

// Échange le code reçu de Google contre les jetons.
export async function echangerCode(origine: string, code: string) {
  const reponse = await requete("Google (code)", `${URL_OAUTH}/token`, {
    method: "POST",
    body: new URLSearchParams({
      ...identifiants(),
      grant_type: "authorization_code",
      code,
      redirect_uri: adresseRetour(origine),
    }),
  });
  if (!reponse.ok) throw new Error(`Google (code) : ${reponse.status}`);
  const donnees = await reponse.json();
  return {
    jetonAcces: donnees.access_token as string,
    jetonDurable: donnees.refresh_token as string | undefined,
    // L'utilisateur peut décocher la permission sur la page de Google.
    lectureAccordee: String(donnees.scope ?? "")
      .split(" ")
      .includes(PERMISSION),
  };
}

// Obtient un jeton d'accès temporaire à partir du jeton durable.
export async function obtenirJetonAcces(jetonDurable: string): Promise<string> {
  const reponse = await requete("Google (renouvellement)", `${URL_OAUTH}/token`, {
    method: "POST",
    body: new URLSearchParams({
      ...identifiants(),
      grant_type: "refresh_token",
      refresh_token: jetonDurable,
    }),
  });
  if (!reponse.ok) {
    const { error } = await reponse.json().catch(() => ({ error: null }));
    if (error === "invalid_grant") throw new AccesExpire();
    throw new Error(`Google (renouvellement) : ${reponse.status}`);
  }
  return (await reponse.json()).access_token;
}

// Révoque l'accès chez Google. Un jeton déjà invalide compte comme révoqué.
export async function revoquer(jeton: string): Promise<void> {
  const reponse = await requete("Google (révocation)", `${URL_OAUTH}/revoke`, {
    method: "POST",
    body: new URLSearchParams({ token: jeton }),
  });
  if (reponse.ok) return;
  const { error } = await reponse.json().catch(() => ({ error: null }));
  if (error !== "invalid_token")
    throw new Error(`Google (révocation) : ${reponse.status}`);
}

// --- Lecture de Gmail ------------------------------------------------------

async function lireGmail(etape: string, jetonAcces: string, chemin: string) {
  const reponse = await requete(etape, `${URL_GMAIL}${chemin}`, {
    headers: { Authorization: `Bearer ${jetonAcces}` },
  });
  if (reponse.status === 401) throw new AccesExpire(`${etape} : 401`);
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw new Error(`${etape} : ${reponse.status}`);
  return reponse.json();
}

export async function lireAdresseGmail(jetonAcces: string): Promise<string> {
  const profil = await lireGmail("Gmail (adresse)", jetonAcces, "/profile");
  if (!profil?.emailAddress) throw new Error("Gmail : adresse introuvable");
  return profil.emailAddress;
}

// Adresses utilisables dans une recherche Gmail. Volontairement plus strict que
// le formulaire : ni espace, ni guillemet, ni accolade, ni parenthèse, ni
// deux-points, donc aucun moyen d'ajouter un opérateur (« OR », « in:anywhere »…).
const ADRESSE_SURE =
  /^[a-z0-9_][a-z0-9._%+'-]*@[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*\.[a-z]{2,}$/;

export function adressesRecherchables(
  emails: string[],
  adresseGmail: string,
): string[] {
  const propres = emails
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length <= 254 && ADRESSE_SURE.test(email))
    // Sa propre adresse ferait ressortir toute la boîte.
    .filter((email) => email !== adresseGmail.toLowerCase());
  return [...new Set(propres)].slice(0, NB_CONTACTS_MAX);
}

type Message = {
  id: string;
  threadId: string;
  internalDate: string;
  labelIds?: string[];
  snippet?: string;
  payload?: { headers?: { name: string; value: string }[] };
};

// Les extraits de Gmail arrivent encodés pour le HTML (« &#39; » pour « ' »).
const ENTITES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  nbsp: " ",
};
function decoderEntites(texte: string): string {
  return texte.replace(/&(#\d{1,6}|[a-z]+);/g, (entite, nom: string) =>
    nom.startsWith("#")
      ? String.fromCodePoint(Number(nom.slice(1)))
      : (ENTITES[nom] ?? entite),
  );
}

// Les derniers emails échangés avec ces adresses, du plus récent au plus ancien.
// « adresses » doit venir de « adressesRecherchables ».
export async function listerEchanges(
  jetonAcces: string,
  adresses: string[],
  adresseGmail: string,
): Promise<Echange[]> {
  // Accolades = « l'un ou l'autre ». Spam et corbeille sont exclus par défaut.
  const criteres = adresses
    .flatMap((a) => [`from:"${a}"`, `to:"${a}"`, `cc:"${a}"`])
    .join(" ");
  const recherche = new URLSearchParams({
    q: `{${criteres}} -in:drafts`,
    // Marge : le contrôle exact ci-dessous peut écarter quelques résultats.
    maxResults: String(NB_ECHANGES * 2),
  });
  const liste = await lireGmail(
    "Gmail (liste)",
    jetonAcces,
    `/messages?${recherche}`,
  );

  const parametres = new URLSearchParams({
    format: "metadata",
    fields: "id,threadId,internalDate,labelIds,snippet,payload/headers",
  });
  for (const nom of ["From", "To", "Cc", "Subject"])
    parametres.append("metadataHeaders", nom);

  const messages: (Message | null)[] = await Promise.all(
    ((liste?.messages ?? []) as { id: string }[]).map(({ id }) =>
      lireGmail(
        "Gmail (email)",
        jetonAcces,
        `/messages/${encodeURIComponent(id)}?${parametres}`,
      ),
    ),
  );

  return messages
    .filter((message) => message !== null)
    .map((message) => {
      const enTete = (nom: string) =>
        (message.payload?.headers ?? [])
          .filter((h) => h.name.toLowerCase() === nom)
          .map((h) => h.value)
          .join(", ");
      return { message, enTete };
    })
    .filter(({ enTete }) => {
      // Second contrôle : l'adresse EXACTE d'un contact doit figurer dans les
      // en-têtes, quoi qu'ait renvoyé la recherche.
      const presentes = `${enTete("from")}, ${enTete("to")}, ${enTete("cc")}`
        .toLowerCase()
        .match(/[^\s<>"(),;:]+@[^\s<>"(),;:]+/g);
      return presentes?.some((a) => adresses.includes(a)) ?? false;
    })
    .map(({ message, enTete }) => ({
      id: message.id,
      date: Number(message.internalDate),
      sens: message.labelIds?.includes("SENT")
        ? ("envoye" as const)
        : ("recu" as const),
      expediteur: enTete("from"),
      objet: enTete("subject"),
      extrait: decoderEntites(message.snippet ?? ""),
      lien: `https://mail.google.com/mail/?authuser=${encodeURIComponent(adresseGmail)}#all/${encodeURIComponent(message.threadId)}`,
    }))
    .sort((a, b) => b.date - a.date)
    .slice(0, NB_ECHANGES);
}

// Adresse réelle de l'expéditeur : « "Nom" <adresse> » ou « adresse ». Le nom
// affiché est ignoré, car on peut y écrire n'importe quoi.
function adresseExpediteur(enTete: string): string {
  return (/<([^<>]+)>\s*$/.exec(enTete)?.[1] ?? enTete).trim().toLowerCase();
}

// Date du dernier email REÇU de chaque adresse, si elle a écrit depuis la date
// indiquée. Seuls l'expéditeur et la date sont demandés à Gmail.
//
// Une même recherche couvre jusqu'à 50 adresses. Gmail renvoie les emails du
// plus récent au plus ancien : dès qu'une adresse apparaît, on connaît son
// dernier email et on la retire de la recherche suivante. Un contact très
// bavard ne masque donc pas les autres.
export async function dernieresReceptions(
  jetonAcces: string,
  depuis: Map<string, number>,
): Promise<Map<string, number>> {
  const dernieres = new Map<string, number>();
  const parametres = new URLSearchParams({
    format: "metadata",
    metadataHeaders: "From",
    fields: "internalDate,payload/headers",
  });
  const adresses = [...depuis.keys()];

  for (let i = 0; i < adresses.length; i += NB_ADRESSES_PAR_RECHERCHE) {
    const restantes = new Set(
      adresses.slice(i, i + NB_ADRESSES_PAR_RECHERCHE),
    );
    let page: string | undefined;

    for (let tour = 0; tour < NB_TOURS_MAX && restantes.size > 0; tour++) {
      const criteres = [...restantes].map((a) => `from:"${a}"`).join(" ");
      const plusAncienne = Math.min(
        ...[...restantes].map((a) => depuis.get(a) ?? 0),
      );
      // Spam et corbeille sont exclus par défaut.
      const recherche = new URLSearchParams({
        q: `{${criteres}} after:${Math.floor(plusAncienne / 1000)} -in:sent -in:drafts`,
        maxResults: String(NB_EMAILS_PAR_TOUR),
        ...(page ? { pageToken: page } : {}),
      });
      const liste = await lireGmail(
        "Gmail (nouvelles, liste)",
        jetonAcces,
        `/messages?${recherche}`,
      );
      const messages: (Message | null)[] = await Promise.all(
        ((liste?.messages ?? []) as { id: string }[]).map(({ id }) =>
          lireGmail(
            "Gmail (nouvelles, email)",
            jetonAcces,
            `/messages/${encodeURIComponent(id)}?${parametres}`,
          ),
        ),
      );

      const trouvees = new Set<string>();
      for (const message of messages) {
        const de = adresseExpediteur(
          message?.payload?.headers?.find(
            (h) => h.name.toLowerCase() === "from",
          )?.value ?? "",
        );
        if (!message || !restantes.has(de)) continue;
        trouvees.add(de);
        dernieres.set(
          de,
          Math.max(Number(message.internalDate), dernieres.get(de) ?? 0),
        );
      }
      trouvees.forEach((a) => restantes.delete(a));

      if (!liste?.nextPageToken) break;
      // Aucune adresse reconnue : on passe à la page suivante. Sinon, on
      // relance une recherche plus étroite depuis le début.
      page = trouvees.size === 0 ? liste.nextPageToken : undefined;
    }
  }
  return dernieres;
}

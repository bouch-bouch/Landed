// =========================================================================
// Route d'extraction d'une offre d'emploi à partir de son lien (« Ajout rapide »)
// -------------------------------------------------------------------------
// Cette route s'exécute UNIQUEMENT côté serveur. On l'appelle depuis le
// navigateur (POST avec { url }) pour deux raisons :
//   1. éviter les blocages CORS (le navigateur ne peut pas toujours lire une
//      page d'un autre domaine) ;
//   2. pouvoir envoyer un « User-Agent » de navigateur classique.
//
// Elle va chercher la page de l'offre et tente d'en extraire, par ordre de
// priorité :
//   - POSTE : JSON-LD JobPosting (title) en priorité, sinon Open Graph
//     (og:title) ou la balise <title>.
//   - ENTREPRISE : UNIQUEMENT depuis le JSON-LD JobPosting
//     (hiringOrganization.name), source fiable. On n'utilise JAMAIS og:site_name
//     ni <title> pour deviner l'entreprise : ça produit des libellés faux
//     (ex. « …Candidate Experience page »). Si l'entreprise n'est pas trouvée
//     de façon fiable, le champ reste VIDE — l'utilisateur le complétera.
//
// AUCUNE API payante, aucune clé externe : on lit seulement les métadonnées
// publiques de la page.
//
// En cas d'échec (page inaccessible, derrière une connexion comme LinkedIn,
// illisible…), la route NE PLANTE PAS : elle renvoie l'URL et des champs vides.
// C'est le navigateur qui ouvrira alors le formulaire pré-rempli avec l'URL et
// un petit message « complète à la main ».
// =========================================================================

// On force l'exécution « dynamique » (à chaque appel) : ce n'est pas une page
// à mettre en cache, mais une lecture en direct d'une URL fournie.
export const dynamic = "force-dynamic";

// Forme de la réponse renvoyée au navigateur.
type ResultatExtraction = {
  entreprise: string;
  poste: string;
  source_url: string;
};

// User-Agent d'un navigateur classique : certains sites refusent les requêtes
// sans User-Agent « réaliste ».
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

// Délai maximal de récupération de la page (8 s) : on n'attend pas indéfiniment
// si le site est lent ou ne répond pas.
const DELAI_MAX_MS = 8000;

// --- Petits utilitaires de lecture du HTML ---------------------------------

// Décode les entités HTML les plus courantes (&amp;, &#39;, etc.) pour des
// titres propres. On reste volontairement simple (pas de librairie).
function decoderEntites(texte: string): string {
  return texte
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

// Récupère le contenu d'une balise <meta> par sa propriété (ex. « og:title »).
// Gère les deux ordres d'attributs possibles : property avant content OU
// content avant property.
function lireMeta(html: string, propriete: string): string {
  const p = propriete.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // échappe pour le regex
  // Cas 1 : <meta property="og:title" content="…">
  const motif1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${p}["'][^>]*\\scontent=["']([^"']*)["']`,
    "i",
  );
  // Cas 2 : <meta content="…" property="og:title">
  const motif2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${p}["']`,
    "i",
  );
  const m = html.match(motif1) ?? html.match(motif2);
  return m ? decoderEntites(m[1]) : "";
}

// Récupère le contenu de la balise <title> de la page.
function lireTitre(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decoderEntites(m[1]) : "";
}

// Cherche, dans tous les blocs JSON-LD de la page, un objet « JobPosting » et
// en extrait le poste et l'entreprise. Renvoie des chaînes vides si absent.
function lireJsonLd(html: string): { poste: string; entreprise: string } {
  const vide = { poste: "", entreprise: "" };

  // Tous les <script type="application/ld+json"> … </script> de la page.
  const blocs = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );

  for (const bloc of blocs) {
    let donnees: unknown;
    try {
      donnees = JSON.parse(bloc[1].trim());
    } catch {
      // Bloc JSON-LD invalide : on l'ignore et on continue avec les suivants.
      continue;
    }

    // Le JSON-LD peut être un objet seul, un tableau d'objets, ou contenir un
    // tableau « @graph ». On aplatit tout ça en une liste d'objets à inspecter.
    const candidats: Record<string, unknown>[] = [];
    const empiler = (valeur: unknown) => {
      if (Array.isArray(valeur)) {
        valeur.forEach(empiler);
      } else if (valeur && typeof valeur === "object") {
        const obj = valeur as Record<string, unknown>;
        candidats.push(obj);
        if ("@graph" in obj) empiler(obj["@graph"]);
      }
    };
    empiler(donnees);

    for (const obj of candidats) {
      const type = obj["@type"];
      const estJobPosting = Array.isArray(type)
        ? type.includes("JobPosting")
        : type === "JobPosting";
      if (!estJobPosting) continue;

      // Poste : champ « title ».
      const poste =
        typeof obj.title === "string" ? decoderEntites(obj.title) : "";

      // Entreprise : « hiringOrganization » peut être une chaîne ou un objet
      // contenant « name ».
      let entreprise = "";
      const org = obj.hiringOrganization;
      if (typeof org === "string") {
        entreprise = decoderEntites(org);
      } else if (org && typeof org === "object") {
        const nom = (org as Record<string, unknown>).name;
        if (typeof nom === "string") entreprise = decoderEntites(nom);
      }

      return { poste, entreprise };
    }
  }

  return vide;
}

// =========================================================================
// La route elle-même (méthode POST)
// =========================================================================
export async function POST(request: Request) {
  // --- 1. Lecture et validation de l'URL fournie --------------------------
  let url = "";
  try {
    const corps = await request.json();
    url = typeof corps?.url === "string" ? corps.url.trim() : "";
  } catch {
    // Corps illisible : on renvoie une erreur claire.
    return Response.json(
      { erreur: "Requête invalide (URL manquante)." },
      { status: 400 },
    );
  }

  // On n'accepte que des liens http(s) bien formés.
  let urlValide: URL;
  try {
    urlValide = new URL(url);
    if (urlValide.protocol !== "http:" && urlValide.protocol !== "https:") {
      throw new Error("Protocole non autorisé");
    }
  } catch {
    return Response.json(
      { erreur: "Lien invalide. Colle une adresse commençant par http(s)." },
      { status: 400 },
    );
  }

  // Réponse par défaut : au minimum, on conserve toujours l'URL source.
  const resultat: ResultatExtraction = {
    entreprise: "",
    poste: "",
    source_url: urlValide.toString(),
  };

  // --- 2. Récupération de la page (sans jamais planter) -------------------
  // Tout échec (réseau, délai dépassé, page protégée…) est rattrapé : on
  // renvoie alors simplement l'URL et des champs vides, avec « lue: false ».
  let html = "";
  try {
    const controleur = new AbortController();
    const minuteur = setTimeout(() => controleur.abort(), DELAI_MAX_MS);
    const reponse = await fetch(urlValide.toString(), {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
      },
      redirect: "follow",
      signal: controleur.signal,
    });
    clearTimeout(minuteur);

    // Page non accessible (404, 403, page de connexion…) : on s'arrête là mais
    // proprement (l'URL est déjà conservée dans « resultat »).
    if (!reponse.ok) {
      return Response.json({ ...resultat, lue: false });
    }

    html = await reponse.text();
  } catch (e) {
    // Réseau coupé, délai dépassé, domaine introuvable… : pas de plantage.
    console.error("[extraire-offre] Échec de récupération :", e);
    return Response.json({ ...resultat, lue: false });
  }

  // --- 3. Extraction par ordre de priorité --------------------------------
  // a) données structurées JobPosting (le plus fiable).
  const jsonLd = lireJsonLd(html);
  resultat.poste = jsonLd.poste;

  // ENTREPRISE : uniquement la valeur fiable du JSON-LD. On NE complète JAMAIS
  // avec og:site_name ou <title> (sources peu fiables qui donnent des libellés
  // faux). Si vide ici, le champ restera vide dans le formulaire.
  resultat.entreprise = jsonLd.entreprise;

  // POSTE : à défaut du JSON-LD, on accepte og:title puis la balise <title>
  // (le poste est moins sensible : l'utilisateur le relit de toute façon).
  if (!resultat.poste) {
    resultat.poste = lireMeta(html, "og:title") || lireTitre(html);
  }

  // « lue: true » indique que la page a bien été lue (même si certains champs
  // restent vides). Le navigateur s'en sert pour décider du message à afficher.
  return Response.json({ ...resultat, lue: true });
}

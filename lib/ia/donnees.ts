// =========================================================================
// Candidatures et entretiens vus par une IA connectée (serveur uniquement)
// -------------------------------------------------------------------------
// ATTENTION : la clé « service role » ignore la RLS. Chaque requête doit donc
// filtrer sur « user_id ». Aucune fonction ne supprime quoi que ce soit.
// =========================================================================

import "server-only";
import { remapperStatut } from "@/lib/candidatures/db";
import { normaliserTexte } from "@/lib/candidatures/filtres";
import {
  STATUTS_TERMINES,
  type Contact,
  type Statut,
} from "@/lib/candidatures/types";
import { dansFuseau, momentExact } from "@/lib/entretiens/dates";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { nbAjoutsDuJour, noterAuJournal } from "./liens";

const TAILLE_PAGE = 1000; // Maximum renvoyé par Supabase en une réponse
const NB_AJOUTS_PAR_JOUR = 300;
const LONGUEUR_NOTES = 20_000;
const NOTES_COMPARABLES = 1500;

// Erreur dont le message est destiné à l'IA (et donc à l'étudiant).
export class ErreurIa extends Error {}

function verifier(etape: string, error: { code?: string } | null): void {
  if (error) throw new Error(`${etape} : ${error.code}`);
}

// Nom donné par l'IA → colonne de la base.
const COLONNES = {
  entreprise: "entreprise",
  poste: "poste",
  type_contrat: "type_contrat",
  localisation: "localisation",
  statut: "statut",
  date_candidature: "date_candidature",
  source: "source",
  prochaine_action: "prochaine_action",
  date_prochaine_action: "date_prochaine_action",
  interet: "niveau_interet",
  remuneration: "remuneration",
  lien_offre: "lien_offre",
  contact_nom: "contact_nom",
  contact_email: "contact_email",
} as const;
type Champ = keyof typeof COLONNES;
const CHAMPS = Object.keys(COLONNES) as Champ[];

export type ChampsCandidature = Partial<Record<Champ, string>> & {
  dossier?: string;
};
export type NouvelleCandidature = ChampsCandidature & {
  entreprise: string;
  poste: string;
  notes?: string;
};

type Ligne = Record<string, string | null> & {
  id: string;
  autres_contacts: Contact[] | null;
};

// --- Lecture ----------------------------------------------------------------

async function lireDossiers(userId: string) {
  const { data, error } = await creerClientAdmin()
    .from("dossiers")
    .select("id, nom")
    .eq("user_id", userId)
    .order("created_at");
  verifier("Lecture des dossiers", error);
  return (data ?? []) as { id: string; nom: string }[];
}

async function lireToutes(userId: string): Promise<Ligne[]> {
  const lignes: Ligne[] = [];
  for (let debut = 0; ; debut += TAILLE_PAGE) {
    const { data, error } = await creerClientAdmin()
      .from("candidatures")
      .select(
        "id, entreprise, poste, statut, date_candidature, prochaine_action, date_prochaine_action, dossier_id",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(debut, debut + TAILLE_PAGE - 1);
    verifier("Lecture des candidatures", error);
    lignes.push(...((data ?? []) as unknown as Ligne[]));
    if ((data ?? []).length < TAILLE_PAGE) return lignes;
  }
}

async function lireUne(userId: string, id: string): Promise<Ligne> {
  const { data, error } = await creerClientAdmin()
    .from("candidatures")
    .select("*")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  verifier("Lecture d'une candidature", error);
  if (!data)
    throw new ErreurIa(
      "Cette candidature n'existe pas. Retrouve son identifiant avec « lister_candidatures ».",
    );
  return data as Ligne;
}

// Retire les champs vides : la réponse reste courte et lisible.
function sansVides<T extends object>(objet: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(objet).filter(
      ([, v]) =>
        v !== null && v !== "" && !(Array.isArray(v) && v.length === 0),
    ),
  ) as Partial<T>;
}

export async function lister(
  userId: string,
  filtres: {
    recherche?: string;
    statuts?: Statut[];
    dossier?: string;
    relances_dues?: boolean;
    a_partir_de: number;
    nombre: number;
  },
) {
  const [lignes, dossiers] = await Promise.all([
    lireToutes(userId),
    lireDossiers(userId),
  ]);
  const nomDossier = new Map(dossiers.map((d) => [d.id, d.nom]));
  const dossierVoulu = filtres.dossier
    ? trouverDossier(dossiers, filtres.dossier).id
    : null;
  const aujourdhui = dateParis();
  const recherche = normaliserTexte(filtres.recherche ?? "").trim();

  const trouvees = lignes.filter((l) => {
    const statut = remapperStatut(l.statut ?? "");
    if (filtres.statuts?.length && !filtres.statuts.includes(statut))
      return false;
    if (dossierVoulu && l.dossier_id !== dossierVoulu) return false;
    if (
      filtres.relances_dues &&
      (!l.date_prochaine_action ||
        l.date_prochaine_action > aujourdhui ||
        STATUTS_TERMINES.includes(statut))
    )
      return false;
    return (
      !recherche ||
      normaliserTexte(`${l.entreprise} ${l.poste}`).includes(recherche)
    );
  });

  const { a_partir_de: debut, nombre } = filtres;
  return {
    aujourdhui,
    total_dans_landed: lignes.length,
    correspondent: trouvees.length,
    ...(debut + nombre < trouvees.length && {
      suite: `Appelle de nouveau avec a_partir_de = ${debut + nombre}.`,
    }),
    dossiers: dossiers.map((d) => d.nom),
    candidatures: trouvees.slice(debut, debut + nombre).map((l) =>
      sansVides({
        id: l.id,
        entreprise: l.entreprise,
        poste: l.poste,
        statut: remapperStatut(l.statut ?? ""),
        date_candidature: l.date_candidature,
        prochaine_action: l.prochaine_action,
        date_prochaine_action: l.date_prochaine_action,
        dossier: nomDossier.get(l.dossier_id ?? "") ?? null,
      }),
    ),
  };
}

export async function lireDetail(userId: string, id: string) {
  const [ligne, dossiers, entretiens] = await Promise.all([
    lireUne(userId, id),
    lireDossiers(userId),
    creerClientAdmin()
      .from("entretiens")
      .select("id, debut, fuseau, duree_minutes, format, lieu, interlocuteurs, notes")
      .eq("user_id", userId)
      .eq("candidature_id", id)
      .order("debut"),
  ]);
  verifier("Lecture des entretiens", entretiens.error);
  return sansVides({
    id: ligne.id,
    ...Object.fromEntries(CHAMPS.map((c) => [c, ligne[COLONNES[c]]])),
    statut: remapperStatut(ligne.statut ?? ""),
    autres_contacts: ligne.autres_contacts ?? [],
    dossier: dossiers.find((d) => d.id === ligne.dossier_id)?.nom ?? null,
    notes: ligne.notes,
    entretiens: (entretiens.data ?? []).map(({ debut, ...reste }) =>
      sansVides({ ...reste, ...dansFuseau(debut, reste.fuseau) }),
    ),
  });
}

// --- Écriture ---------------------------------------------------------------

function trouverDossier(dossiers: { id: string; nom: string }[], nom: string) {
  const cherche = normaliserTexte(nom).trim();
  const dossier = dossiers.find(
    (d) => normaliserTexte(d.nom).trim() === cherche,
  );
  if (dossier) return dossier;
  throw new ErreurIa(
    dossiers.length
      ? `Le dossier « ${nom} » n'existe pas. Dossiers : ${dossiers.map((d) => `« ${d.nom} »`).join(", ")}. L'étudiant peut en créer un dans Landed.`
      : `Le dossier « ${nom} » n'existe pas. L'étudiant peut le créer dans Landed (menu « Dossiers »).`,
  );
}

// Champs fournis → colonnes. Une date vide devient « null » (date effacée).
function versColonnes(champs: ChampsCandidature) {
  return Object.fromEntries(
    CHAMPS.filter((c) => champs[c] !== undefined).map((c) => [
      COLONNES[c],
      c.startsWith("date_") ? champs[c] || null : champs[c],
    ]),
  );
}

const cle = (entreprise: string | null, poste: string | null) =>
  JSON.stringify([
    normaliserTexte(entreprise ?? "").trim(),
    normaliserTexte(poste ?? "").trim(),
  ]);

export async function ajouter(
  userId: string,
  nouvelles: NouvelleCandidature[],
  accepterDoublons: boolean,
) {
  const [existantes, dossiers, dejaAjoutees] = await Promise.all([
    lireToutes(userId),
    lireDossiers(userId),
    nbAjoutsDuJour(userId),
  ]);
  if (dejaAjoutees + nouvelles.length > NB_AJOUTS_PAR_JOUR)
    throw new ErreurIa(
      `Limite atteinte : ${NB_AJOUTS_PAR_JOUR} candidatures ajoutées par une IA en 24 heures. Rien n'a été ajouté.`,
    );

  const connues = new Map(
    existantes.map((l) => [cle(l.entreprise, l.poste), l.id]),
  );
  const ignorees: { entreprise: string; poste: string; id_existant: string }[] =
    [];
  const lignes = nouvelles.flatMap((n) => {
    const k = cle(n.entreprise, n.poste);
    const existante = connues.get(k);
    if (existante !== undefined && !accepterDoublons) {
      ignorees.push({
        entreprise: n.entreprise,
        poste: n.poste,
        id_existant: existante || "présente deux fois dans cet envoi",
      });
      return [];
    }
    if (existante === undefined) connues.set(k, "");
    return [
      {
        // Mêmes colonnes pour chaque ligne : exigé pour un ajout groupé.
        type_contrat: "Stage",
        statut: "À postuler",
        source: "Autre",
        niveau_interet: "Moyen",
        ...Object.fromEntries(
          (
            [
              "localisation",
              "prochaine_action",
              "remuneration",
              "lien_offre",
              "contact_nom",
              "contact_email",
            ] as const
          ).map((c) => [c, ""]),
        ),
        date_candidature: null,
        date_prochaine_action: null,
        ...versColonnes(n),
        notes: n.notes ?? "",
        dossier_id: n.dossier ? trouverDossier(dossiers, n.dossier).id : null,
        user_id: userId,
      },
    ];
  });

  let ajoutees: { id: string; entreprise: string; poste: string }[] = [];
  if (lignes.length > 0) {
    const { data, error } = await creerClientAdmin()
      .from("candidatures")
      .insert(lignes)
      .select("id, entreprise, poste, statut");
    verifier("Ajout de candidatures", error);
    ajoutees = data ?? [];
    await noterAuJournal(
      userId,
      (data ?? []).map((c) => ({
        action: "ajout" as const,
        titre: `${c.entreprise} — ${c.poste}`,
        detail: `Statut : ${c.statut}`,
      })),
    );
  }
  return {
    ajoutees: ajoutees.map(({ id, entreprise, poste }) => ({
      id,
      entreprise,
      poste,
    })),
    deja_presentes: ignorees,
  };
}

const LIBELLES: Record<Champ, string> = {
  entreprise: "Entreprise",
  poste: "Poste",
  type_contrat: "Contrat",
  localisation: "Lieu",
  statut: "Statut",
  date_candidature: "Date de candidature",
  source: "Source",
  prochaine_action: "Prochaine action",
  date_prochaine_action: "Date de relance",
  interet: "Intérêt",
  remuneration: "Rémunération",
  lien_offre: "Lien de l'offre",
  contact_nom: "Contact",
  contact_email: "Email du contact",
};

export async function modifier(
  userId: string,
  id: string,
  champs: ChampsCandidature,
  note?: string,
) {
  const avant = await lireUne(userId, id);
  const maj: Record<string, string | null> = {};
  const changements: string[] = [];
  const noter = (libelle: string, ancien: string | null, nouveau: string) =>
    changements.push(`${libelle} : ${ancien || "vide"} → ${nouveau || "vide"}`);

  const colonnes = versColonnes(champs);
  for (const c of CHAMPS) {
    if (!(COLONNES[c] in colonnes)) continue;
    const nouveau = colonnes[COLONNES[c]] ?? null;
    const ancien = avant[COLONNES[c]];
    if ((ancien ?? "") === (nouveau ?? "")) continue;
    maj[COLONNES[c]] = nouveau;
    noter(LIBELLES[c], ancien, nouveau ?? "");
  }
  if (champs.dossier !== undefined) {
    const dossiers = await lireDossiers(userId);
    const dossier = champs.dossier
      ? trouverDossier(dossiers, champs.dossier)
      : null;
    if ((dossier?.id ?? null) !== avant.dossier_id) {
      maj.dossier_id = dossier?.id ?? null;
      noter(
        "Dossier",
        dossiers.find((d) => d.id === avant.dossier_id)?.nom ?? null,
        dossier?.nom ?? "",
      );
    }
  }
  // Les notes de l'étudiant ne sont jamais remplacées, seulement complétées.
  if (note) {
    maj.notes = avant.notes?.trim() ? `${avant.notes}\n\n${note}` : note;
    if (maj.notes.length > LONGUEUR_NOTES)
      throw new ErreurIa("Les notes de cette candidature sont trop longues.");
    changements.push(`Note ajoutée : ${note}`);
  }
  if (changements.length === 0) return { modifie: false, changements };

  let requete = creerClientAdmin()
    .from("candidatures")
    .update(maj)
    .eq("user_id", userId)
    .eq("id", id);
  // Si l'étudiant a changé ses notes entre-temps, on n'écrit rien par-dessus.
  // Des notes très longues feraient une adresse trop longue pour Supabase : on s'en
  // passe alors, la candidature vient d'être relue.
  if (note && (avant.notes ?? "").length <= NOTES_COMPARABLES)
    requete =
      avant.notes === null
        ? requete.is("notes", null)
        : requete.eq("notes", avant.notes);
  const { data, error } = await requete.select("id");
  verifier("Modification d'une candidature", error);
  if (!data?.length)
    throw new ErreurIa(
      "La candidature vient d'être modifiée ailleurs : rien n'a été enregistré. Relis-la et recommence.",
    );
  await noterAuJournal(userId, [
    {
      action: "modification",
      titre: `${avant.entreprise} — ${avant.poste}`,
      detail: changements.join("\n"),
    },
  ]);
  return { modifie: true, changements };
}

// --- Entretiens -------------------------------------------------------------

export type ChampsEntretien = {
  date?: string;
  heure?: string;
  fuseau?: string;
  duree_minutes?: number;
  format?: string;
  lieu?: string;
  interlocuteurs?: string;
};

const FORMAT_LISIBLE = (e: { date: string; heure: string }, fuseau: string) =>
  `${e.date} à ${e.heure} (${fuseau})`;

export async function ajouterEntretien(
  userId: string,
  candidatureId: string,
  e: ChampsEntretien & { date: string; heure: string; fuseau: string },
) {
  // Vérifie aussi que la candidature appartient bien à cet utilisateur.
  const candidature = await lireUne(userId, candidatureId);
  const debut = momentExact(e.date, e.heure, e.fuseau);
  const supabase = creerClientAdmin();
  const deja = await supabase
    .from("entretiens")
    .select("id")
    .eq("user_id", userId)
    .eq("candidature_id", candidatureId)
    .eq("debut", debut)
    .limit(1);
  verifier("Lecture des entretiens", deja.error);
  if (deja.data?.length)
    return { ajoute: false, raison: "Cet entretien est déjà enregistré." };

  const { data, error } = await supabase
    .from("entretiens")
    .insert({
      user_id: userId,
      candidature_id: candidatureId,
      debut,
      fuseau: e.fuseau,
      duree_minutes: e.duree_minutes ?? 60,
      format: e.format ?? "Visio",
      lieu: e.lieu ?? "",
      interlocuteurs: e.interlocuteurs ?? "",
    })
    .select("id")
    .single();
  verifier("Ajout d'un entretien", error);
  await noterAuJournal(userId, [
    {
      action: "entretien",
      titre: `${candidature.entreprise} — ${candidature.poste}`,
      detail: `Entretien ajouté : ${FORMAT_LISIBLE(e, e.fuseau)}`,
    },
  ]);
  return {
    ajoute: true,
    id: data?.id,
    statut_de_la_candidature: remapperStatut(candidature.statut ?? ""),
  };
}

export async function modifierEntretien(
  userId: string,
  id: string,
  champs: ChampsEntretien,
) {
  const supabase = creerClientAdmin();
  const { data: avant, error } = await supabase
    .from("entretiens")
    .select("candidature_id, debut, fuseau")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  verifier("Lecture d'un entretien", error);
  if (!avant)
    throw new ErreurIa(
      "Cet entretien n'existe pas. Retrouve-le avec « lire_candidature ».",
    );
  const candidature = await lireUne(userId, avant.candidature_id);

  // La date, l'heure et le fuseau forment un tout : on complète avec l'existant.
  const { date, heure, fuseau, ...reste } = champs;
  const maj: Record<string, unknown> = Object.fromEntries(
    Object.entries(reste).filter(([, v]) => v !== undefined),
  );
  const ancien = dansFuseau(avant.debut, avant.fuseau);
  const nouveau = { date: date ?? ancien.date, heure: heure ?? ancien.heure };
  const nouveauFuseau = fuseau ?? avant.fuseau;
  if (date !== undefined || heure !== undefined || fuseau !== undefined) {
    maj.debut = momentExact(nouveau.date, nouveau.heure, nouveauFuseau);
    maj.fuseau = nouveauFuseau;
  }
  if (Object.keys(maj).length === 0) return { modifie: false };

  const ecriture = await supabase
    .from("entretiens")
    .update(maj)
    .eq("user_id", userId)
    .eq("id", id);
  verifier("Modification d'un entretien", ecriture.error);
  await noterAuJournal(userId, [
    {
      action: "entretien",
      titre: `${candidature.entreprise} — ${candidature.poste}`,
      detail: [
        `Entretien du ${FORMAT_LISIBLE(ancien, avant.fuseau)} modifié`,
        ...(maj.debut
          ? [`Nouvelle date : ${FORMAT_LISIBLE(nouveau, nouveauFuseau)}`]
          : []),
        ...Object.entries(reste)
          .filter(([, v]) => v !== undefined)
          .map(([c, v]) => `${c.replace("_", " ")} : ${v || "vide"}`),
      ].join("\n"),
    },
  ]);
  return { modifie: true };
}

// Le serveur est à l'heure UTC : « aujourd'hui » est donné pour la France.
function dateParis(): string {
  return dansFuseau(Date.now(), "Europe/Paris").date;
}

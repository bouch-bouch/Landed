// =========================================================================
// Formulaire d'ajout / de modification d'une candidature (fenêtre de dialogue)
// -------------------------------------------------------------------------
// Le même formulaire sert pour deux cas :
//   - AJOUT     : aucune candidature de départ → champs vides/valeurs par défaut.
//   - MODIFICATION : une candidature existante → champs pré-remplis.
//
// Les champs « Entreprise » et « Poste » sont obligatoires.
// =========================================================================

"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { Download, PenLine, Plus, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EchangesGmail } from "@/components/candidatures/echanges-gmail";
import { EntretiensCandidature } from "@/components/candidatures/entretiens-candidature";
import { MessageDialog } from "@/components/messages/message-dialog";
import {
  NIVEAUX_INTERET,
  SOURCES,
  STATUTS,
  TYPES_CONTRAT,
  type Candidature,
  type CandidatureSansId,
  type Contact,
  type Statut,
} from "@/lib/candidatures/types";
import { dateDuJourISO } from "@/lib/candidatures/filtres";
import { emailValide } from "@/lib/candidatures/email";
import { normaliserLien } from "@/lib/candidatures/lien";
import { lireCvDeCandidature } from "@/lib/candidatures/db";
import { useDossiers } from "@/lib/dossiers/store";
import { genererLienTelechargement, listerCvs } from "@/lib/cvs/db";
import { trouverCvPrincipal, type Cv } from "@/lib/cvs/types";
import { aTraduire } from "@/lib/i18n/traduire";
import { useT } from "@/lib/i18n/contexte";

// Valeur sentinelle pour l'option « Non classé » (le composant Select de
// Radix interdit la valeur "" ; on utilise une chaîne réservée).
const VALEUR_SANS_DOSSIER = "__sans_dossier__";

// Même principe pour l'option « Aucun » du menu « CV utilisé ».
const VALEUR_SANS_CV = "__sans_cv__";

// Message affiché sous un email de contact invalide.
const MESSAGE_EMAIL_INVALIDE = aTraduire(
  "Email invalide (ex. : nom@entreprise.com)",
);

// Valeurs de départ pour une NOUVELLE candidature.
function valeursParDefaut(): CandidatureSansId {
  return {
    entreprise: "",
    poste: "",
    typeContrat: "Stage",
    localisation: "",
    statut: "À postuler",
    dateCandidature: dateDuJourISO(),
    source: "LinkedIn",
    prochaineAction: "",
    dateProchaineAction: "",
    niveauInteret: "Moyen",
    remuneration: "",
    lienOffre: "",
    contactNom: "",
    contactEmail: "",
    autresContacts: [],
    notes: "",
    dossierId: null,
    cvId: null,
  };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Candidature à modifier, ou null pour un ajout.
  candidatureInitiale: Candidature | null;
  // Appelée quand l'utilisateur valide le formulaire. Si elle échoue, le
  // formulaire reste ouvert avec la saisie et affiche un message.
  onEnregistrer: (donnees: CandidatureSansId) => Promise<void>;
  // Appelée quand l'ajout d'un entretien vient de changer le statut en base.
  onStatutEnregistre: (statut: Statut) => void;
};

export function CandidatureFormDialog({
  open,
  onOpenChange,
  candidatureInitiale,
  onEnregistrer,
  onStatutEnregistre,
}: Props) {
  const t = useT();
  // On est en mode « modification » si une candidature de départ est fournie.
  const modeModification = candidatureInitiale !== null;

  // Accès aux dossiers (liste + création à la volée).
  const { dossiers, ajouter: ajouterDossier } = useDossiers();

  // État du formulaire (toutes les valeurs des champs).
  const [valeurs, setValeurs] = useState<CandidatureSansId>(valeursParDefaut());
  // Messages d'erreur (champs obligatoires et emails de contact). Pour les
  // contacts supplémentaires, l'erreur est rangée par numéro de ligne.
  const [erreurs, setErreurs] = useState<{
    entreprise?: string;
    poste?: string;
    lienOffre?: string;
    contactEmail?: string;
    autresContacts?: Record<number, string>;
  }>({});

  // Enregistrement en cours, et message si la base a refusé ou n'a pas répondu
  // (sert aussi au téléchargement du CV et à la création de dossier).
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);
  const [erreurAction, setErreurAction] = useState<string | null>(null);

  // Fenêtre des modèles de messages.
  const [messageOuvert, setMessageOuvert] = useState(false);

  // Création de dossier à la volée :
  //   - « creationDossierOuverte » bascule l'affichage du mini-champ ;
  //   - « nouveauDossierNom » est le texte saisi pour ce nouveau dossier.
  const [creationDossierOuverte, setCreationDossierOuverte] = useState(false);
  const [nouveauDossierNom, setNouveauDossierNom] = useState("");
  const [creationDossierEnCours, setCreationDossierEnCours] = useState(false);
  // Pendant un enregistrement ou une création de dossier, on attend le résultat :
  // ni second envoi, ni fermeture.
  const occupe = enregistrementEnCours || creationDossierEnCours;

  // État LOCAL dédié au menu déroulant « Dossier ».
  // Pourquoi un état séparé ? Le composant <Select> de Radix attend une valeur
  // string non vide. Le « pas de dossier » est représenté par une chaîne
  // sentinelle (VALEUR_SANS_DOSSIER). On convertit en « null » uniquement au
  // moment d'enregistrer la candidature (cf. soumettre).
  const [dossierSelectionne, setDossierSelectionne] =
    useState<string>(VALEUR_SANS_DOSSIER);

  // État dédié au menu « CV utilisé » : la liste des CV de l'utilisateur,
  // l'option choisie (chaîne, avec la sentinelle VALEUR_SANS_CV pour « Aucun »)
  // et un indicateur le temps de générer le lien de téléchargement.
  const [cvs, setCvs] = useState<Cv[]>([]);
  // Où en est le chargement de cette liste (« echec » ≠ « aucun CV »), et
  // compteur augmenté par « Réessayer » pour le relancer.
  const [etatCvs, setEtatCvs] = useState<"chargement" | "pret" | "echec">(
    "chargement",
  );
  const [tentativeCvs, setTentativeCvs] = useState(0);
  const [cvSelectionne, setCvSelectionne] = useState<string>(VALEUR_SANS_CV);
  const [lienCvEnCours, setLienCvEnCours] = useState(false);

  // À l'ouverture, on remplit le formulaire : soit avec la candidature à
  // modifier, soit avec les valeurs par défaut pour un ajout. (Ajustement d'état
  // pendant le rendu : évite d'afficher un instant la saisie précédente.)
  const [ouvertPour, setOuvertPour] = useState<string | null>(null);
  const cible = open ? (candidatureInitiale?.id ?? "nouvelle") : null;
  if (cible !== ouvertPour) {
    setOuvertPour(cible);
    if (open) {
      setValeurs(candidatureInitiale ?? valeursParDefaut());
      setDossierSelectionne(
        candidatureInitiale?.dossierId ?? VALEUR_SANS_DOSSIER,
      );
      // En création : « Aucun », remplacé par le CV principal une fois la liste
      // des CV chargée (voir l'effet ci-dessous).
      setCvSelectionne(candidatureInitiale?.cvId ?? VALEUR_SANS_CV);
      setErreurs({});
      setErreurAction(null);
      setEtatCvs("chargement");
      // On remet aussi l'état de la création de dossier à zéro.
      setCreationDossierOuverte(false);
      setNouveauDossierNom("");
    }
  }

  // Charge la liste des CV de l'utilisateur à chaque ouverture du formulaire.
  // Pour une NOUVELLE candidature, on présélectionne le CV principal
  // s'il existe. En modification, on garde le CV déjà associé (réglé ci-dessus).
  useEffect(() => {
    if (!open) return;
    let annule = false;
    (async () => {
      try {
        const liste = await listerCvs();
        // CV remplacé ou supprimé depuis (dans un autre onglet) : on relit celui
        // de la candidature au lieu d'afficher un menu vide.
        const initial = candidatureInitiale?.cvId;
        const actuel =
          candidatureInitiale && initial && !liste.some((c) => c.id === initial)
            ? await lireCvDeCandidature(candidatureInitiale.id)
            : initial;
        if (annule) return;
        setCvs(liste);
        setEtatCvs("pret");
        if (!candidatureInitiale) {
          const principal = trouverCvPrincipal(liste);
          setCvSelectionne(principal ? principal.id : VALEUR_SANS_CV);
        } else if (actuel !== initial) {
          setCvSelectionne((choisi) =>
            choisi === initial ? (actuel ?? VALEUR_SANS_CV) : choisi,
          );
        }
      } catch (e) {
        console.error("Échec du chargement des CV :", e);
        if (annule) return;
        setCvs([]);
        setEtatCvs("echec");
      }
    })();
    // Si le formulaire se referme avant la fin du chargement, on ignore le résultat.
    return () => {
      annule = true;
    };
  }, [open, candidatureInitiale, tentativeCvs]);

  // Bouton « Réessayer » du menu « CV utilisé ».
  function rechargerCvs() {
    setEtatCvs("chargement");
    setTentativeCvs((n) => n + 1);
  }

  // Télécharge le CV actuellement sélectionné, via un lien signé temporaire
  // (le bucket « cv » est privé). Le fichier garde son nom d'origine.
  async function telechargerCvSelectionne() {
    const cv = cvs.find((c) => c.id === cvSelectionne);
    if (!cv) return;
    setErreurAction(null);
    setLienCvEnCours(true);
    try {
      const url = await genererLienTelechargement(cv);
      const lien = document.createElement("a");
      lien.href = url;
      lien.rel = "noopener";
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
    } catch (e) {
      console.error("Échec de la génération du lien :", e);
      setErreurAction(t("Le téléchargement du CV a échoué. Réessayez."));
    } finally {
      setLienCvEnCours(false);
    }
  }

  // Met à jour un champ donné du formulaire.
  function majChamp<K extends keyof CandidatureSansId>(
    champ: K,
    valeur: CandidatureSansId[K],
  ) {
    setValeurs((v) => ({ ...v, [champ]: valeur }));
  }

  // Contacts supplémentaires : ajouter, modifier ou retirer une ligne.
  function ajouterContact() {
    majChamp("autresContacts", [
      ...valeurs.autresContacts,
      { nom: "", email: "" },
    ]);
  }

  function majContact(index: number, modification: Partial<Contact>) {
    majChamp(
      "autresContacts",
      valeurs.autresContacts.map((contact, i) =>
        i === index ? { ...contact, ...modification } : contact,
      ),
    );
  }

  function retirerContact(index: number) {
    majChamp(
      "autresContacts",
      valeurs.autresContacts.filter((_, i) => i !== index),
    );
    // Les lignes suivantes changent de numéro : on efface leurs erreurs, elles
    // seront recalculées à l'enregistrement.
    setErreurs((e) => ({ ...e, autresContacts: undefined }));
  }

  // Crée un nouveau dossier à la volée, puis le sélectionne dans le formulaire.
  async function creerDossierEtSelectionner() {
    const nom = nouveauDossierNom.trim();
    if (!nom || occupe) return;
    setErreurAction(null);
    setCreationDossierEnCours(true);
    try {
      const nouveau = await ajouterDossier(nom);
      // On met à jour DIRECTEMENT l'état du menu déroulant (et plus rien d'autre).
      setDossierSelectionne(nouveau.id);
      setCreationDossierOuverte(false);
      setNouveauDossierNom("");
    } catch (e) {
      console.error("Échec de la création du dossier :", e);
      setErreurAction(
        t("Le dossier n'a pas été créé. Vérifiez votre connexion et réessayez."),
      );
    } finally {
      setCreationDossierEnCours(false);
    }
  }

  // Validation + enregistrement.
  async function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();
    if (occupe) return;
    setErreurAction(null);

    // Vérifie les champs obligatoires (sans espaces superflus).
    const nouvellesErreurs: typeof erreurs = {};
    if (!valeurs.entreprise.trim())
      nouvellesErreurs.entreprise = t("L'entreprise est obligatoire.");
    if (!valeurs.poste.trim())
      nouvellesErreurs.poste = t("Le poste est obligatoire.");

    // Complète le lien de l'offre (« www.… » → « https://www.… »).
    const lienOffre = normaliserLien(valeurs.lienOffre);
    if (lienOffre === null)
      nouvellesErreurs.lienOffre = t(
        "Lien invalide (ex. : https://entreprise.com/offre)",
      );

    // Vérifie les emails de contact (facultatifs, mais valides si renseignés).
    const contactEmail = valeurs.contactEmail.trim();
    if (!emailValide(contactEmail))
      nouvellesErreurs.contactEmail = t(MESSAGE_EMAIL_INVALIDE);
    const lignesInvalides = valeurs.autresContacts.flatMap((contact, i) =>
      emailValide(contact.email.trim()) ? [] : [i],
    );
    if (lignesInvalides.length > 0)
      nouvellesErreurs.autresContacts = Object.fromEntries(
        lignesInvalides.map((i) => [i, t(MESSAGE_EMAIL_INVALIDE)]),
      );

    if (Object.keys(nouvellesErreurs).length > 0) {
      setErreurs(nouvellesErreurs);
      // On place le curseur sur le premier champ en erreur : le formulaire
      // défile, le message pourrait sinon être hors de l'écran.
      const premierChamp = nouvellesErreurs.entreprise
        ? "entreprise"
        : nouvellesErreurs.poste
          ? "poste"
          : nouvellesErreurs.lienOffre
            ? "lienOffre"
            : nouvellesErreurs.contactEmail
              ? "contactEmail"
              : `contactEmail-${lignesInvalides[0]}`;
      document.getElementById(premierChamp)?.focus();
      return;
    }

    // On reconstruit l'objet à enregistrer en injectant le dossier choisi.
    //   - VALEUR_SANS_DOSSIER (chaîne sentinelle) → null en base.
    //   - sinon → l'identifiant du dossier choisi.
    const donneesAEnregistrer: CandidatureSansId = {
      ...valeurs,
      lienOffre: lienOffre ?? "",
      contactEmail,
      // Contacts supplémentaires : sans espaces superflus ni lignes vides.
      autresContacts: valeurs.autresContacts
        .map(({ nom, email }) => ({ nom: nom.trim(), email: email.trim() }))
        .filter(({ nom, email }) => nom || email),
      dossierId:
        dossierSelectionne === VALEUR_SANS_DOSSIER ? null : dossierSelectionne,
      // « Aucun » (sentinelle) → null en base ; sinon l'identifiant du CV choisi.
      cvId: cvSelectionne === VALEUR_SANS_CV ? null : cvSelectionne,
    };

    // On ne ferme le formulaire qu'une fois l'enregistrement confirmé.
    setEnregistrementEnCours(true);
    try {
      await onEnregistrer(donneesAEnregistrer);
      onOpenChange(false);
    } catch {
      setErreurAction(
        t("L'enregistrement a échoué. Votre saisie est conservée : vérifiez votre connexion et réessayez."),
      );
    } finally {
      setEnregistrementEnCours(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(ouvert) => {
        if (!occupe) onOpenChange(ouvert);
      }}
    >
      <DialogContent
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl ecran-bas:overflow-y-auto"
        // Cliquer à côté ne ferme pas le formulaire : c'est aussi le geste qui
        // referme un menu déroulant, et la saisie était perdue.
        onInteractOutside={(e) => e.preventDefault()}
        // Écran tactile : pas de curseur dans le premier champ, sinon le clavier
        // recouvre la candidature dès l'ouverture.
        onOpenAutoFocus={(e) => {
          if (!window.matchMedia("(pointer: coarse)").matches) return;
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        // Pendant la saisie d'un nouveau dossier, Échap ne ferme que ce champ.
        onEscapeKeyDown={(e) => {
          if (!creationDossierOuverte) return;
          e.preventDefault();
          setCreationDossierOuverte(false);
          setNouveauDossierNom("");
        }}
      >
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle className="text-lg">
            {modeModification
              ? t("Modifier la candidature")
              : t("Ajouter une candidature")}
          </DialogTitle>
          <DialogDescription>
            {t("Les champs marqués d'un astérisque (*) sont obligatoires.")}
          </DialogDescription>
        </DialogHeader>

        {/* Le formulaire défile si l'écran est petit (beaucoup de champs). La
            zone de champs rétrécit au besoin (« min-h-0 ») : le message d'échec
            et les boutons restent toujours visibles. « relative » : retient les
            éléments invisibles des menus, qui décalaient sinon la fenêtre.
            « ecran-bas » : s'il reste trop peu de hauteur (téléphone à
            l'horizontale, clavier ouvert), c'est toute la fenêtre qui défile. */}
        <form
          onSubmit={soumettre}
          className="flex min-h-0 flex-col ecran-bas:shrink-0"
        >
          <div className="relative min-h-0 overflow-y-auto px-6 py-2 sm:max-h-[60vh] ecran-bas:max-h-none ecran-bas:shrink-0 ecran-bas:overflow-visible">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Entreprise (obligatoire) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="entreprise">{t("Entreprise *")}</Label>
                <Input
                  id="entreprise"
                  value={valeurs.entreprise}
                  onChange={(e) => majChamp("entreprise", e.target.value)}
                  aria-invalid={!!erreurs.entreprise}
                  placeholder={t("Ex : Doctolib")}
                />
                {erreurs.entreprise && (
                  <p className="text-xs text-danger">{erreurs.entreprise}</p>
                )}
              </div>

              {/* Poste (obligatoire) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="poste">{t("Poste / intitulé *")}</Label>
                <Input
                  id="poste"
                  value={valeurs.poste}
                  onChange={(e) => majChamp("poste", e.target.value)}
                  aria-invalid={!!erreurs.poste}
                  placeholder={t("Ex : Développeur front-end")}
                />
                {erreurs.poste && (
                  <p className="text-xs text-danger">{erreurs.poste}</p>
                )}
              </div>

              {/* Type de contrat */}
              <div className="flex flex-col gap-1.5">
                <Label>{t("Type de contrat")}</Label>
                <Select
                  value={valeurs.typeContrat}
                  onValueChange={(v) =>
                    majChamp("typeContrat", v as CandidatureSansId["typeContrat"])
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TYPES_CONTRAT.map((option) => (
                      <SelectItem key={option} value={option}>
                        {t(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Localisation */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="localisation">{t("Localisation")}</Label>
                <Input
                  id="localisation"
                  value={valeurs.localisation}
                  onChange={(e) => majChamp("localisation", e.target.value)}
                  placeholder={t("Ex : Paris, Télétravail")}
                />
              </div>

              {/* Statut */}
              <div className="flex flex-col gap-1.5">
                <Label>{t("Statut")}</Label>
                <Select
                  value={valeurs.statut}
                  onValueChange={(v) =>
                    majChamp("statut", v as CandidatureSansId["statut"])
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUTS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {t(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date de candidature */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateCandidature">{t("Date de candidature")}</Label>
                <Input
                  id="dateCandidature"
                  type="date"
                  value={valeurs.dateCandidature}
                  onChange={(e) => majChamp("dateCandidature", e.target.value)}
                />
              </div>

              {/* Source.
                  On part de la liste officielle SOURCES. Si la candidature en
                  cours d'édition a une ancienne valeur qui n'y figure plus
                  (ex. « Site carrière », « Cooptation »), on l'ajoute en tête
                  pour qu'elle reste affichable et qu'on ne la perde pas. */}
              <div className="flex flex-col gap-1.5">
                <Label>{t("Source")}</Label>
                <Select
                  value={valeurs.source}
                  onValueChange={(v) =>
                    majChamp("source", v as CandidatureSansId["source"])
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {valeurs.source &&
                      !(SOURCES as readonly string[]).includes(
                        valeurs.source,
                      ) && (
                        <SelectItem value={valeurs.source}>
                          {valeurs.source}
                        </SelectItem>
                      )}
                    {SOURCES.map((option) => (
                      <SelectItem key={option} value={option}>
                        {t(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Niveau d'intérêt */}
              <div className="flex flex-col gap-1.5">
                <Label>{t("Niveau d'intérêt")}</Label>
                <Select
                  value={valeurs.niveauInteret}
                  onValueChange={(v) =>
                    majChamp(
                      "niveauInteret",
                      v as CandidatureSansId["niveauInteret"],
                    )
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NIVEAUX_INTERET.map((option) => (
                      <SelectItem key={option} value={option}>
                        {t(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Prochaine action */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prochaineAction">{t("Prochaine action")}</Label>
                <Input
                  id="prochaineAction"
                  value={valeurs.prochaineAction}
                  onChange={(e) => majChamp("prochaineAction", e.target.value)}
                  placeholder={t("Ex : Relancer le recruteur")}
                />
              </div>

              {/* Date de la prochaine action */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateProchaineAction">
                  {t("Date de la prochaine action")}
                </Label>
                <Input
                  id="dateProchaineAction"
                  type="date"
                  value={valeurs.dateProchaineAction}
                  onChange={(e) =>
                    majChamp("dateProchaineAction", e.target.value)
                  }
                />
              </div>

              {/* Rémunération (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="remuneration">{t("Rémunération")}</Label>
                <Input
                  id="remuneration"
                  value={valeurs.remuneration}
                  onChange={(e) => majChamp("remuneration", e.target.value)}
                  placeholder={t("Ex : 1300 € / mois")}
                />
              </div>

              {/* Lien vers l'offre (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="lienOffre">{t("Lien vers l'offre")}</Label>
                <Input
                  id="lienOffre"
                  // Comme pour les emails : pas de « type="url" », sinon le
                  // navigateur affiche son propre message avant le nôtre.
                  inputMode="url"
                  value={valeurs.lienOffre}
                  onChange={(e) => majChamp("lienOffre", e.target.value)}
                  aria-invalid={!!erreurs.lienOffre}
                  placeholder="https://…"
                />
                {erreurs.lienOffre && (
                  <p className="text-xs text-danger">{erreurs.lienOffre}</p>
                )}
              </div>

              {/* Contact : nom (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="contactNom">{t("Contact — nom")}</Label>
                <Input
                  id="contactNom"
                  value={valeurs.contactNom}
                  onChange={(e) => majChamp("contactNom", e.target.value)}
                  placeholder={t("Ex : Camille Martin")}
                />
              </div>

              {/* Contact : email (optionnel), avec le bouton « + » qui ajoute
                  une ligne de contact supplémentaire.
                  Champ « text » et non « email » : le navigateur afficherait
                  sinon son propre message, dans sa langue, avant le nôtre. */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="contactEmail">{t("Contact — email")}</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="contactEmail"
                    inputMode="email"
                    value={valeurs.contactEmail}
                    onChange={(e) => majChamp("contactEmail", e.target.value)}
                    aria-invalid={!!erreurs.contactEmail}
                    placeholder={t("prenom.nom@entreprise.com")}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title={t("Ajouter un contact")}
                    aria-label={t("Ajouter un contact")}
                    onClick={ajouterContact}
                  >
                    <Plus className="size-4 text-muted-foreground" />
                  </Button>
                </div>
                {erreurs.contactEmail && (
                  <p className="text-xs text-danger">{erreurs.contactEmail}</p>
                )}
              </div>

              {/* Contacts supplémentaires : une ligne nom + email chacun, avec
                  une croix pour la retirer. */}
              {valeurs.autresContacts.map((contact, index) => {
                const erreur = erreurs.autresContacts?.[index];
                return (
                  <Fragment key={index}>
                    <Input
                      value={contact.nom}
                      onChange={(e) =>
                        majContact(index, { nom: e.target.value })
                      }
                      aria-label={t("Contact {n} — nom", { n: index + 2 })}
                      placeholder={t("Nom")}
                      // Une ligne vide vient d'être ajoutée : on y place le curseur.
                      autoFocus={!contact.nom && !contact.email}
                    />
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <Input
                          id={`contactEmail-${index}`}
                          inputMode="email"
                          value={contact.email}
                          onChange={(e) =>
                            majContact(index, { email: e.target.value })
                          }
                          aria-label={t("Contact {n} — email", { n: index + 2 })}
                          aria-invalid={!!erreur}
                          placeholder={t("Email")}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title={t("Retirer ce contact")}
                          aria-label={t("Retirer le contact {n}", { n: index + 2 })}
                          onClick={() => retirerContact(index)}
                        >
                          <X className="size-4 text-muted-foreground" />
                        </Button>
                      </div>
                      {erreur && (
                        <p className="text-xs text-danger">{erreur}</p>
                      )}
                    </div>
                  </Fragment>
                );
              })}

              {/* Dossier (sur toute la largeur) — avec création à la volée.
                  Le bouton « + Nouveau » bascule un mini-champ qui permet de
                  créer un dossier sans quitter le formulaire ; le dossier
                  créé est automatiquement sélectionné. */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label>{t("Dossier")}</Label>
                {creationDossierOuverte ? (
                  // Mini-champ de création
                  <div className="flex items-center gap-2">
                    <Input
                      id="nouveauDossier"
                      value={nouveauDossierNom}
                      onChange={(e) => setNouveauDossierNom(e.target.value)}
                      placeholder={t("Nom du nouveau dossier")}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          creerDossierEtSelectionner();
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          setCreationDossierOuverte(false);
                          setNouveauDossierNom("");
                        }
                      }}
                    />
                    <Button
                      type="button"
                      onClick={creerDossierEtSelectionner}
                      disabled={!nouveauDossierNom.trim() || occupe}
                    >
                      {t("Créer")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("Annuler la création du dossier")}
                      onClick={() => {
                        setCreationDossierOuverte(false);
                        setNouveauDossierNom("");
                      }}
                    >
                      <X className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                ) : (
                  // Mode normal : liste déroulante + bouton « + Nouveau ».
                  // Le Select est piloté par un état LOCAL « dossierSelectionne »
                  // (toujours une chaîne) — la conversion vers « null » se fait
                  // uniquement au moment du submit, dans « soumettre ».
                  <div className="flex items-center gap-2">
                    <Select
                      value={dossierSelectionne}
                      // Le menu signale « "" » quand son option n'est pas encore dans la
                      // liste (dossier tout juste créé) : on l'ignore.
                      onValueChange={(v) => v && setDossierSelectionne(v)}
                    >
                      <SelectTrigger className="min-w-0 flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={VALEUR_SANS_DOSSIER}>
                          {t("Non classé")}
                        </SelectItem>
                        {dossiers.map((dossier) => (
                          <SelectItem key={dossier.id} value={dossier.id}>
                            {dossier.nom}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCreationDossierOuverte(true)}
                    >
                      <Plus className="size-4" />
                      {t("Nouveau")}
                    </Button>
                  </div>
                )}
              </div>

              {/* CV utilisé (sur toute la largeur) — menu optionnel.
                  Liste les CV de la page Profil (libellé sinon nom de fichier).
                  Si aucun CV : message discret + lien vers /profil. Si un CV est
                  choisi : petit lien « Télécharger » (lien signé temporaire). */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label>{t("CV utilisé")}</Label>
                {etatCvs === "echec" ? (
                  <p className="text-sm text-danger">
                    {t("Vos CV n'ont pas pu être chargés.")}{" "}
                    <button
                      type="button"
                      onClick={rechargerCvs}
                      className="font-medium underline"
                    >
                      {t("Réessayer")}
                    </button>
                  </p>
                ) : etatCvs === "chargement" && cvs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("Chargement…")}</p>
                ) : cvs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("Aucun CV —")}{" "}
                    <Link
                      href="/profil"
                      className="text-primary hover:underline"
                    >
                      {t("ajoutez-en un dans Profil")}
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="flex items-center gap-2">
                    <Select
                      value={cvSelectionne}
                      onValueChange={(v) => v && setCvSelectionne(v)}
                    >
                      <SelectTrigger className="min-w-0 flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={VALEUR_SANS_CV}>{t("Aucun")}</SelectItem>
                        {cvs.map((cv) => (
                          <SelectItem key={cv.id} value={cv.id}>
                            {cv.label || cv.fileName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {/* Lien de téléchargement, seulement si un CV est choisi */}
                    {cvSelectionne !== VALEUR_SANS_CV && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={telechargerCvSelectionne}
                        disabled={lienCvEnCours}
                      >
                        <Download className="size-4" />
                        {t("Télécharger")}
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Notes (sur toute la largeur) */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="notes">{t("Notes")}</Label>
                <Textarea
                  id="notes"
                  value={valeurs.notes}
                  onChange={(e) => majChamp("notes", e.target.value)}
                  placeholder={t("Impressions, points à retenir, questions à poser…")}
                  rows={4}
                />
              </div>

              {/* Entretiens (candidature existante) */}
              {candidatureInitiale && (
                <div className="min-w-0 sm:col-span-2">
                  <EntretiensCandidature
                    candidature={candidatureInitiale}
                    statutAffiche={valeurs.statut}
                    onStatutChange={(statut) => {
                      majChamp("statut", statut);
                      onStatutEnregistre(statut);
                    }}
                  />
                </div>
              )}

              {/* Modèles de messages (candidature existante) */}
              {candidatureInitiale && (
                <section className="min-w-0 sm:col-span-2">
                  <div className="flex min-h-7 items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">{t("Messages")}</h3>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setMessageOuvert(true)}
                    >
                      <PenLine className="size-4" />
                      {t("Écrire un message")}
                    </Button>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("Relance, remerciement, prise de contact : des modèles déjà remplis, à adapter.")}
                  </p>
                  <MessageDialog
                    open={messageOuvert}
                    onOpenChange={setMessageOuvert}
                    candidatureId={candidatureInitiale.id}
                    valeurs={valeurs}
                    onNoter={(champs) => setValeurs((v) => ({ ...v, ...champs }))}
                  />
                </section>
              )}

              {/* Échanges Gmail avec les contacts (candidature existante) */}
              {candidatureInitiale && (
                <div className="min-w-0 pb-2 sm:col-span-2">
                  <EchangesGmail
                    key={candidatureInitiale.id}
                    candidatureId={candidatureInitiale.id}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Message d'échec : hors de la zone qui défile, donc toujours visible. */}
          {erreurAction && (
            <p
              role="alert"
              className="mx-6 my-3 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {erreurAction}
            </p>
          )}

          <DialogFooter className="m-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={occupe}
            >
              {t("Annuler")}
            </Button>
            <Button type="submit" disabled={occupe}>
              {enregistrementEnCours
                ? t("Enregistrement…")
                : modeModification
                  ? t("Enregistrer")
                  : t("Ajouter")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

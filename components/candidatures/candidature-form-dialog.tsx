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

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Plus, X } from "lucide-react";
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
import {
  NIVEAUX_INTERET,
  SOURCES,
  STATUTS,
  TYPES_CONTRAT,
  type Candidature,
  type CandidatureSansId,
} from "@/lib/candidatures/types";
import { useDossiers } from "@/lib/dossiers/store";
import { genererLienTelechargement, listerCvs } from "@/lib/cvs/db";
import type { Cv } from "@/lib/cvs/types";

// Valeur sentinelle pour l'option « Non classé » (le composant Select de
// Radix interdit la valeur "" ; on utilise une chaîne réservée).
const VALEUR_SANS_DOSSIER = "__sans_dossier__";

// Même principe pour l'option « Aucun » du menu « CV utilisé ».
const VALEUR_SANS_CV = "__sans_cv__";

// Renvoie la date du jour au format "AAAA-MM-JJ" (compatible avec <input type="date">).
function dateDuJour(): string {
  return new Date().toISOString().slice(0, 10);
}

// Valeurs de départ pour une NOUVELLE candidature.
function valeursParDefaut(): CandidatureSansId {
  return {
    entreprise: "",
    poste: "",
    typeContrat: "Stage",
    localisation: "",
    statut: "À postuler",
    dateCandidature: dateDuJour(),
    source: "LinkedIn",
    prochaineAction: "",
    dateProchaineAction: "",
    niveauInteret: "Moyen",
    remuneration: "",
    lienOffre: "",
    contactNom: "",
    contactEmail: "",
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
  // Valeurs de pré-remplissage pour un AJOUT (ex. « Ajout rapide depuis un
  // lien »). Ignorées en mode modification. Seuls les champs fournis écrasent
  // les valeurs par défaut.
  valeursInitiales?: Partial<CandidatureSansId> | null;
  // Petit message d'information affiché en haut du formulaire (ex. « Je n'ai
  // pas pu tout lire automatiquement, complète à la main »). Optionnel.
  messageInfo?: string | null;
  // Appelée quand l'utilisateur valide le formulaire.
  onEnregistrer: (donnees: CandidatureSansId) => void;
};

export function CandidatureFormDialog({
  open,
  onOpenChange,
  candidatureInitiale,
  valeursInitiales,
  messageInfo,
  onEnregistrer,
}: Props) {
  // On est en mode « modification » si une candidature de départ est fournie.
  const modeModification = candidatureInitiale !== null;

  // Accès aux dossiers (liste + création à la volée).
  const { dossiers, ajouter: ajouterDossier } = useDossiers();

  // État du formulaire (toutes les valeurs des champs).
  const [valeurs, setValeurs] = useState<CandidatureSansId>(valeursParDefaut());
  // Messages d'erreur pour les champs obligatoires.
  const [erreurs, setErreurs] = useState<{ entreprise?: string; poste?: string }>(
    {},
  );

  // Création de dossier à la volée :
  //   - « creationDossierOuverte » bascule l'affichage du mini-champ ;
  //   - « nouveauDossierNom » est le texte saisi pour ce nouveau dossier.
  const [creationDossierOuverte, setCreationDossierOuverte] = useState(false);
  const [nouveauDossierNom, setNouveauDossierNom] = useState("");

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
  const [cvSelectionne, setCvSelectionne] = useState<string>(VALEUR_SANS_CV);
  const [lienCvEnCours, setLienCvEnCours] = useState(false);

  // À l'ouverture, on remplit le formulaire : soit avec la candidature à
  // modifier, soit avec les valeurs par défaut pour un ajout.
  useEffect(() => {
    if (open) {
      if (candidatureInitiale) {
        // On retire l'identifiant : le formulaire ne manipule que les champs.
        const { id: _id, ...champs } = candidatureInitiale;
        setValeurs(champs);
        // On synchronise aussi le menu Dossier sur la valeur courante.
        setDossierSelectionne(champs.dossierId ?? VALEUR_SANS_DOSSIER);
        // Menu « CV utilisé » : on part du CV déjà associé à la candidature.
        setCvSelectionne(champs.cvId ?? VALEUR_SANS_CV);
      } else {
        // Ajout : valeurs par défaut, éventuellement complétées par les
        // valeurs de pré-remplissage (« Ajout rapide depuis un lien »).
        const base = valeursParDefaut();
        setValeurs(valeursInitiales ? { ...base, ...valeursInitiales } : base);
        // Le dossier de pré-remplissage est rare, mais on le respecte s'il est
        // fourni (sinon « Non classé »).
        setDossierSelectionne(
          valeursInitiales?.dossierId ?? VALEUR_SANS_DOSSIER,
        );
        // En création : « Aucun » par défaut, remplacé par le CV principal
        // une fois la liste des CV chargée (voir l'effet dédié plus bas).
        setCvSelectionne(VALEUR_SANS_CV);
      }
      setErreurs({});
      // On remet aussi l'état de la création de dossier à zéro.
      setCreationDossierOuverte(false);
      setNouveauDossierNom("");
    }
  }, [open, candidatureInitiale, valeursInitiales]);

  // Charge la liste des CV de l'utilisateur à chaque ouverture du formulaire.
  // Pour une NOUVELLE candidature, on présélectionne le CV principal (is_primary)
  // s'il existe. En modification, on garde le CV déjà associé (réglé ci-dessus).
  useEffect(() => {
    if (!open) return;
    let annule = false;
    (async () => {
      try {
        const liste = await listerCvs();
        if (annule) return;
        setCvs(liste);
        if (!candidatureInitiale) {
          const principal = liste.find((cv) => cv.isPrimary);
          setCvSelectionne(principal ? principal.id : VALEUR_SANS_CV);
        }
      } catch (e) {
        console.error("Échec du chargement des CV :", e);
      }
    })();
    // Si le formulaire se referme avant la fin du chargement, on ignore le résultat.
    return () => {
      annule = true;
    };
  }, [open, candidatureInitiale]);

  // Télécharge le CV actuellement sélectionné, via un lien signé temporaire
  // (le bucket « cv » est privé). Le fichier garde son nom d'origine.
  async function telechargerCvSelectionne() {
    const cv = cvs.find((c) => c.id === cvSelectionne);
    if (!cv) return;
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

  // Crée un nouveau dossier à la volée, puis le sélectionne dans le formulaire.
  async function creerDossierEtSelectionner() {
    const nom = nouveauDossierNom.trim();
    if (!nom) return;
    try {
      const nouveau = await ajouterDossier(nom);
      // On met à jour DIRECTEMENT l'état du menu déroulant (et plus rien d'autre).
      setDossierSelectionne(nouveau.id);
      setCreationDossierOuverte(false);
      setNouveauDossierNom("");
    } catch (e) {
      console.error("Échec de la création du dossier :", e);
    }
  }

  // Validation + enregistrement.
  function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();

    // Vérifie les champs obligatoires (sans espaces superflus).
    const nouvellesErreurs: typeof erreurs = {};
    if (!valeurs.entreprise.trim())
      nouvellesErreurs.entreprise = "L'entreprise est obligatoire.";
    if (!valeurs.poste.trim())
      nouvellesErreurs.poste = "Le poste est obligatoire.";

    if (Object.keys(nouvellesErreurs).length > 0) {
      setErreurs(nouvellesErreurs);
      return;
    }

    // On reconstruit l'objet à enregistrer en injectant le dossier choisi.
    //   - VALEUR_SANS_DOSSIER (chaîne sentinelle) → null en base.
    //   - sinon → l'identifiant du dossier choisi.
    const donneesAEnregistrer: CandidatureSansId = {
      ...valeurs,
      dossierId:
        dossierSelectionne === VALEUR_SANS_DOSSIER ? null : dossierSelectionne,
      // « Aucun » (sentinelle) → null en base ; sinon l'identifiant du CV choisi.
      cvId: cvSelectionne === VALEUR_SANS_CV ? null : cvSelectionne,
    };

    onEnregistrer(donneesAEnregistrer);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle className="text-lg">
            {modeModification
              ? "Modifier la candidature"
              : "Ajouter une candidature"}
          </DialogTitle>
          <DialogDescription>
            Les champs marqués d&apos;un astérisque (*) sont obligatoires.
          </DialogDescription>
        </DialogHeader>

        {/* Le formulaire défile si l'écran est petit (beaucoup de champs). */}
        <form onSubmit={soumettre} className="flex min-h-0 flex-col">
          <div className="max-h-[60vh] overflow-y-auto px-6 py-2">
            {/* Petit message d'information (ex. pré-remplissage partiel après
                un « Ajout rapide depuis un lien »). Affiché seulement s'il est
                fourni et hors mode modification. */}
            {messageInfo && !modeModification && (
              <p className="mb-4 rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-foreground">
                {messageInfo}
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Entreprise (obligatoire) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="entreprise">Entreprise *</Label>
                <Input
                  id="entreprise"
                  value={valeurs.entreprise}
                  onChange={(e) => majChamp("entreprise", e.target.value)}
                  aria-invalid={!!erreurs.entreprise}
                  placeholder="Ex : Doctolib"
                />
                {erreurs.entreprise && (
                  <p className="text-xs text-danger">{erreurs.entreprise}</p>
                )}
              </div>

              {/* Poste (obligatoire) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="poste">Poste / intitulé *</Label>
                <Input
                  id="poste"
                  value={valeurs.poste}
                  onChange={(e) => majChamp("poste", e.target.value)}
                  aria-invalid={!!erreurs.poste}
                  placeholder="Ex : Développeur front-end"
                />
                {erreurs.poste && (
                  <p className="text-xs text-danger">{erreurs.poste}</p>
                )}
              </div>

              {/* Type de contrat */}
              <div className="flex flex-col gap-1.5">
                <Label>Type de contrat</Label>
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
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Localisation */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="localisation">Localisation</Label>
                <Input
                  id="localisation"
                  value={valeurs.localisation}
                  onChange={(e) => majChamp("localisation", e.target.value)}
                  placeholder="Ex : Paris, Télétravail"
                />
              </div>

              {/* Statut */}
              <div className="flex flex-col gap-1.5">
                <Label>Statut</Label>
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
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date de candidature */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateCandidature">Date de candidature</Label>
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
                <Label>Source</Label>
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
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Niveau d'intérêt */}
              <div className="flex flex-col gap-1.5">
                <Label>Niveau d&apos;intérêt</Label>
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
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Prochaine action */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prochaineAction">Prochaine action</Label>
                <Input
                  id="prochaineAction"
                  value={valeurs.prochaineAction}
                  onChange={(e) => majChamp("prochaineAction", e.target.value)}
                  placeholder="Ex : Relancer le recruteur"
                />
              </div>

              {/* Date de la prochaine action */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateProchaineAction">
                  Date de la prochaine action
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
                <Label htmlFor="remuneration">Rémunération</Label>
                <Input
                  id="remuneration"
                  value={valeurs.remuneration}
                  onChange={(e) => majChamp("remuneration", e.target.value)}
                  placeholder="Ex : 1300 € / mois"
                />
              </div>

              {/* Lien vers l'offre (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="lienOffre">Lien vers l&apos;offre</Label>
                <Input
                  id="lienOffre"
                  type="url"
                  value={valeurs.lienOffre}
                  onChange={(e) => majChamp("lienOffre", e.target.value)}
                  placeholder="https://…"
                />
              </div>

              {/* Contact : nom (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="contactNom">Contact — nom</Label>
                <Input
                  id="contactNom"
                  value={valeurs.contactNom}
                  onChange={(e) => majChamp("contactNom", e.target.value)}
                  placeholder="Ex : Camille Martin"
                />
              </div>

              {/* Contact : email (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="contactEmail">Contact — email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  value={valeurs.contactEmail}
                  onChange={(e) => majChamp("contactEmail", e.target.value)}
                  placeholder="prenom.nom@entreprise.com"
                />
              </div>

              {/* Dossier (sur toute la largeur) — avec création à la volée.
                  Le bouton « + Nouveau » bascule un mini-champ qui permet de
                  créer un dossier sans quitter le formulaire ; le dossier
                  créé est automatiquement sélectionné. */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label>Dossier</Label>
                {creationDossierOuverte ? (
                  // Mini-champ de création
                  <div className="flex items-center gap-2">
                    <Input
                      value={nouveauDossierNom}
                      onChange={(e) => setNouveauDossierNom(e.target.value)}
                      placeholder="Nom du nouveau dossier"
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
                      disabled={!nouveauDossierNom.trim()}
                    >
                      Créer
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Annuler la création du dossier"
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
                      onValueChange={setDossierSelectionne}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={VALEUR_SANS_DOSSIER}>
                          Non classé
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
                      Nouveau
                    </Button>
                  </div>
                )}
              </div>

              {/* CV utilisé (sur toute la largeur) — menu optionnel.
                  Liste les CV de la page Profil (libellé sinon nom de fichier).
                  Si aucun CV : message discret + lien vers /profil. Si un CV est
                  choisi : petit lien « Télécharger » (lien signé temporaire). */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label>CV utilisé</Label>
                {cvs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Aucun CV —{" "}
                    <Link
                      href="/profil"
                      className="text-primary hover:underline"
                    >
                      ajoutez-en un dans Profil
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="flex items-center gap-2">
                    <Select
                      value={cvSelectionne}
                      onValueChange={setCvSelectionne}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={VALEUR_SANS_CV}>Aucun</SelectItem>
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
                        Télécharger
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Notes (sur toute la largeur) */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={valeurs.notes}
                  onChange={(e) => majChamp("notes", e.target.value)}
                  placeholder="Impressions, points à retenir, questions à poser…"
                  rows={4}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="mt-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
            <Button type="submit">
              {modeModification ? "Enregistrer" : "Ajouter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

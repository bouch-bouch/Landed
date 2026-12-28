// =========================================================================
// Vue Profil — gestion du CV de l'utilisateur
// -------------------------------------------------------------------------
// Pensée pour le cas courant : UN seul CV.
//   - Aucun CV   → une zone d'envoi (glisser-déposer ou bouton).
//   - Un CV      → « Mon CV » : nom + date + Télécharger / Remplacer / Supprimer.
//   - Discrètement, un lien « + Ajouter une autre version » permet d'envoyer
//     des CV supplémentaires, chacun avec un libellé optionnel (ex. « PE »).
//
// Stockage : fichier dans le bucket privé « cv », ligne dans la table « cvs »
// (voir lib/cvs/db.ts). Téléchargement via lien signé temporaire. Suppression
// du fichier ET de la ligne.
//
// Avant de remplacer ou de supprimer un CV, on regarde quelles candidatures
// l'utilisent : elles perdraient sinon leur CV sans prévenir.
// =========================================================================

"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  definirCvPrincipal,
  genererLienTelechargement,
  listerCvs,
  supprimerCv,
  uploaderCv,
  validerFichier,
} from "@/lib/cvs/db";
import { ACCEPT_FICHIER, trouverCvPrincipal, type Cv } from "@/lib/cvs/types";
import {
  changerCvDesCandidatures,
  listerCandidaturesUtilisantCv,
} from "@/lib/candidatures/db";
import { useCandidatures } from "@/lib/candidatures/store";

// --- Petits utilitaires d'affichage ---------------------------------------

// Affiche une taille de fichier en Ko ou Mo (lisible).
function tailleLisible(octets: number): string {
  if (!octets) return "";
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

// Affiche une date ISO au format français « 24 juin 2026 ».
function dateLisible(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

// « Maison Verdier, Orbite Conseil et 2 autres » : au plus trois noms, sans doublon.
function listeLisible(noms: string[]): string {
  const uniques = [...new Set(noms)];
  const affiches =
    uniques.length > 3
      ? [...uniques.slice(0, 2), `${uniques.length - 2} autres`]
      : uniques;
  return new Intl.ListFormat("fr").format(affiches);
}

// « 1 candidature (Orbite Conseil) ».
function candidaturesLisibles(entreprises: string[]): string {
  const n = entreprises.length;
  return `${n} candidature${n > 1 ? "s" : ""} (${listeLisible(entreprises)})`;
}

// Ce qu'on fait de l'ancien CV une fois le nouveau envoyé :
//   - "supprimer" : aucune candidature ne l'utilise, il disparaît ;
//   - "garder"    : il passe dans « Autres versions », rien d'autre ne change ;
//   - "partout"   : ses candidatures passent au nouveau CV, puis il disparaît.
type SortAncienCv = "supprimer" | "garder" | "partout";

export function ProfilView() {
  // Pour resynchroniser les candidatures quand leur CV a changé en base.
  const { recharger: rechargerCandidatures } = useCandidatures();

  // Liste des CV de l'utilisateur, état de chargement et messages d'erreur.
  const [cvs, setCvs] = useState<Cv[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string>("");
  // Faux tant que la liste n'a jamais pu être chargée : on ne propose alors pas
  // la zone d'envoi, qui laisserait croire qu'il n'y a aucun CV.
  const [listeChargee, setListeChargee] = useState(false);

  // Envoi en cours (désactive les boutons et affiche un indicateur).
  const [envoiEnCours, setEnvoiEnCours] = useState(false);

  // Zone « + Ajouter une autre version » (repliée par défaut pour rester sobre).
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [labelAjout, setLabelAjout] = useState("");

  // CV en attente de confirmation (suppression ou remplacement), avec les
  // entreprises des candidatures qui l'utilisent.
  const [aSupprimer, setASupprimer] = useState<{
    cv: Cv;
    entreprises: string[];
  } | null>(null);
  const [aRemplacer, setARemplacer] = useState<{
    ancien: Cv;
    fichier: File;
    entreprises: string[];
  } | null>(null);

  // Champs <input type="file"> cachés, déclenchés par nos propres boutons.
  const refRemplacer = useRef<HTMLInputElement>(null);
  const refAjouter = useRef<HTMLInputElement>(null);

  // Survol de la zone de dépôt (pour le retour visuel du glisser-déposer).
  const [surVol, setSurVol] = useState(false);

  // Chargement initial de la liste des CV.
  useEffect(() => {
    charger();
  }, []);

  async function charger() {
    try {
      setCvs(await listerCvs());
      setListeChargee(true);
    } catch (e) {
      console.error("Échec du chargement des CV :", e);
      setErreur(
        "Vos CV n'ont pas pu être chargés. Ils ne sont pas perdus : vérifiez votre connexion, puis réessayez.",
      );
    } finally {
      setChargement(false);
    }
  }

  // Bouton « Réessayer » après un chargement en échec.
  function reessayer() {
    setErreur("");
    setChargement(true);
    charger();
  }

  // CV principal (« Mon CV ») et autres versions.
  const cvPrincipal = trouverCvPrincipal(cvs);
  const autresVersions = cvs.filter((c) => c.id !== cvPrincipal?.id);

  // Cœur de l'envoi : valide le fichier puis l'envoie.
  //   - principal : ce CV devient « Mon CV ».
  //   - remplace  : si fourni, l'ancien CV et ce qu'on en fait une fois le
  //                 nouveau en place (utilisé par « Remplacer »).
  async function envoyer(
    fichier: File,
    options: {
      label?: string;
      principal: boolean;
      remplace?: { ancien: Cv; sort: SortAncienCv };
    },
  ) {
    setErreur("");

    // Validation (format + taille).
    const messageErreur = validerFichier(fichier);
    if (messageErreur) {
      setErreur(messageErreur);
      return;
    }

    setEnvoiEnCours(true);
    try {
      const nouveau = await uploaderCv(
        fichier,
        options.label ?? "",
        options.principal,
      );
      if (options.remplace)
        await traiterAncienCv(options.remplace, nouveau.id);

      // On recharge la liste et on referme la zone d'ajout.
      await charger();
      setAjoutOuvert(false);
      setLabelAjout("");
    } catch (e) {
      console.error("Échec de l'envoi du CV :", e);
      setErreur("L'envoi a échoué. Vérifiez votre connexion et réessayez.");
    } finally {
      setEnvoiEnCours(false);
    }
  }

  // Le nouveau CV est en place : on s'occupe de l'ancien. Tant que ses
  // candidatures n'ont pas changé de CV, on ne le supprime surtout pas.
  async function traiterAncienCv(
    { ancien, sort }: { ancien: Cv; sort: SortAncienCv },
    nouveauId: string,
  ) {
    if (sort === "garder") return;
    if (sort === "partout") {
      try {
        await changerCvDesCandidatures(ancien.id, nouveauId);
      } catch (e) {
        console.error("Échec du changement de CV des candidatures :", e);
        setErreur(
          "Le nouveau CV est en place, mais vos candidatures utilisent encore l'ancien. Il reste dans « Autres versions ».",
        );
        return;
      }
    }
    try {
      await supprimerCv(ancien);
    } catch (e) {
      console.error("Échec de la suppression de l'ancien CV :", e);
      setErreur(
        "Le nouveau CV est en place, mais l'ancien n'a pas pu être supprimé. Il reste dans « Autres versions ».",
      );
    }
    await rechargerCandidatures();
  }

  // Entreprises des candidatures qui utilisent ce CV, ou null si la vérification
  // a échoué (un message est alors affiché et on ne va pas plus loin).
  async function verifierUtilisation(cv: Cv): Promise<string[] | null> {
    setErreur("");
    setEnvoiEnCours(true);
    try {
      const liees = await listerCandidaturesUtilisantCv(cv.id);
      return liees.map((c) => c.entreprise);
    } catch (e) {
      console.error("Échec de la recherche des candidatures liées :", e);
      setErreur(
        "Impossible de vérifier quelles candidatures utilisent ce CV. Rien n'a été modifié : réessayez.",
      );
      return null;
    } finally {
      setEnvoiEnCours(false);
    }
  }

  // « Remplacer » : direct si aucune candidature n'utilise l'ancien CV, sinon
  // on demande quoi en faire.
  async function demanderRemplacement(ancien: Cv, fichier: File) {
    const messageErreur = validerFichier(fichier);
    if (messageErreur) {
      setErreur(messageErreur);
      return;
    }
    const entreprises = await verifierUtilisation(ancien);
    if (!entreprises) return;
    if (entreprises.length > 0) setARemplacer({ ancien, fichier, entreprises });
    else
      await envoyer(fichier, {
        principal: true,
        remplace: { ancien, sort: "supprimer" },
      });
  }

  function confirmerRemplacement(sort: SortAncienCv) {
    if (!aRemplacer) return;
    const { ancien, fichier } = aRemplacer;
    setARemplacer(null);
    envoyer(fichier, { principal: true, remplace: { ancien, sort } });
  }

  async function demanderSuppression(cv: Cv) {
    const entreprises = await verifierUtilisation(cv);
    if (entreprises) setASupprimer({ cv, entreprises });
  }

  // Téléchargement : génère un lien signé temporaire puis déclenche le
  // téléchargement avec le nom d'origine.
  async function telecharger(cv: Cv) {
    setErreur("");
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
      setErreur("Impossible de générer le lien de téléchargement.");
    }
  }

  // Confirme et exécute la suppression d'un CV (fichier + ligne).
  async function confirmerSuppression() {
    if (!aSupprimer) return;
    const { cv: cible, entreprises } = aSupprimer;
    setASupprimer(null);
    setErreur("");
    setEnvoiEnCours(true);
    try {
      await supprimerCv(cible);
      await charger();
      if (entreprises.length > 0) await rechargerCandidatures();
    } catch (e) {
      console.error("Échec de la suppression :", e);
      setErreur("La suppression a échoué. Réessayez plus tard.");
    } finally {
      setEnvoiEnCours(false);
    }
  }

  // Définit une version secondaire comme CV principal.
  async function rendrePrincipal(cv: Cv) {
    setErreur("");
    setEnvoiEnCours(true);
    try {
      await definirCvPrincipal(cv.id);
      await charger();
    } catch (e) {
      console.error("Échec du changement de CV principal :", e);
      setErreur("Impossible de définir ce CV comme principal.");
    } finally {
      setEnvoiEnCours(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Mon CV"
        description="Conservez votre CV à portée de main et gardez-le à jour."
      />

      {/* Message d'erreur global (validation, envoi, etc.) */}
      {erreur && (
        <p className="mb-4 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
          {erreur}
        </p>
      )}

      {chargement ? (
        <Card className="items-center py-16 text-center">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Chargement…
          </p>
        </Card>
      ) : !listeChargee ? (
        <Button variant="outline" onClick={reessayer}>
          <RefreshCw className="size-4" />
          Réessayer
        </Button>
      ) : (
        <div className="flex flex-col gap-6">
          {/* ----- Bloc principal : « Mon CV » -------------------------- */}
          {cvPrincipal ? (
            <Card className="p-5">
              <CarteCv
                cv={cvPrincipal}
                principal
                onTelecharger={() => telecharger(cvPrincipal)}
                onSupprimer={() => demanderSuppression(cvPrincipal)}
                onRemplacer={() => refRemplacer.current?.click()}
                envoiEnCours={envoiEnCours}
              />
              {/* Champ caché pour « Remplacer » */}
              <input
                ref={refRemplacer}
                type="file"
                accept={ACCEPT_FICHIER}
                className="hidden"
                onChange={(e) => {
                  const fichier = e.target.files?.[0];
                  if (fichier) demanderRemplacement(cvPrincipal, fichier);
                  // Réinitialise pour pouvoir re-sélectionner le même fichier.
                  e.target.value = "";
                }}
              />
            </Card>
          ) : (
            // Aucun CV : zone d'envoi (glisser-déposer ou bouton).
            <ZoneDepot
              surVol={surVol}
              setSurVol={setSurVol}
              envoiEnCours={envoiEnCours}
              onFichier={(fichier) => envoyer(fichier, { principal: true })}
            />
          )}

          {/* ----- Autres versions (discret) ---------------------------- */}
          {cvPrincipal && (
            <div>
              {/* Liste des versions secondaires, s'il y en a */}
              {autresVersions.length > 0 && (
                <div className="mb-3 flex flex-col gap-2">
                  <p className="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Autres versions
                  </p>
                  {autresVersions.map((cv) => (
                    <Card key={cv.id} className="p-4" size="sm">
                      <CarteCv
                        cv={cv}
                        principal={false}
                        onTelecharger={() => telecharger(cv)}
                        onSupprimer={() => demanderSuppression(cv)}
                        onRendrePrincipal={() => rendrePrincipal(cv)}
                        envoiEnCours={envoiEnCours}
                      />
                    </Card>
                  ))}
                </div>
              )}

              {/* Lien discret « + Ajouter une autre version » */}
              {!ajoutOuvert ? (
                <button
                  type="button"
                  onClick={() => setAjoutOuvert(true)}
                  className="inline-flex items-center gap-1.5 px-1 text-sm text-muted-foreground transition-colors hover:text-foreground pointer-coarse:py-2.5"
                >
                  <Plus className="size-4" />
                  Ajouter une autre version
                </button>
              ) : (
                <Card className="p-4" size="sm">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">
                        Nouvelle version
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Annuler l'ajout"
                        onClick={() => {
                          setAjoutOuvert(false);
                          setLabelAjout("");
                        }}
                      >
                        <X className="size-4 text-muted-foreground" />
                      </Button>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="label-version"
                        className="text-xs text-muted-foreground"
                      >
                        Libellé (optionnel) — ex. « PE », « M&A »
                      </label>
                      <Input
                        id="label-version"
                        value={labelAjout}
                        onChange={(e) => setLabelAjout(e.target.value)}
                        placeholder="Libellé"
                        className="h-8 max-w-xs"
                      />
                    </div>
                    <div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={envoiEnCours}
                        onClick={() => refAjouter.current?.click()}
                      >
                        {envoiEnCours ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <UploadCloud className="size-4" />
                        )}
                        Choisir un fichier
                      </Button>
                      <input
                        ref={refAjouter}
                        type="file"
                        accept={ACCEPT_FICHIER}
                        className="hidden"
                        onChange={(e) => {
                          const fichier = e.target.files?.[0];
                          if (fichier) {
                            envoyer(fichier, {
                              label: labelAjout,
                              principal: false,
                            });
                          }
                          e.target.value = "";
                        }}
                      />
                    </div>
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      )}

      {/* Indication discrète sur les contraintes d'envoi */}
      {listeChargee && (
        <p className="mt-6 text-xs text-muted-foreground">
          Formats acceptés : PDF, DOC, DOCX. Taille maximale : 5 Mo.
        </p>
      )}

      {/* Confirmation avant suppression d'un CV */}
      <AlertDialog
        open={aSupprimer !== null}
        onOpenChange={(ouvert) => {
          if (!ouvert) setASupprimer(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce CV ?</AlertDialogTitle>
            <AlertDialogDescription>
              {aSupprimer
                ? `Le fichier « ${aSupprimer.cv.fileName} » sera définitivement supprimé. Cette action est irréversible.`
                : ""}
            </AlertDialogDescription>
            {aSupprimer && aSupprimer.entreprises.length > 0 && (
              <p className="mt-1 text-sm wrap-anywhere text-foreground">
                Il est utilisé par{" "}
                {candidaturesLisibles(aSupprimer.entreprises)}. Rien d&apos;autre
                ne sera supprimé, mais vous n&apos;y retrouverez plus le CV
                envoyé.
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerSuppression}
              className="bg-danger text-white hover:bg-danger/90"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remplacement d'un CV déjà utilisé : que devient l'ancien ? */}
      <AlertDialog
        open={aRemplacer !== null}
        onOpenChange={(ouvert) => {
          if (!ouvert) setARemplacer(null);
        }}
      >
        <AlertDialogContent className="data-[size=default]:sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Que faire de l&apos;ancien CV ?</AlertDialogTitle>
            <AlertDialogDescription>
              {aRemplacer
                ? `« ${aRemplacer.ancien.fileName} » est utilisé par ${candidaturesLisibles(aRemplacer.entreprises)}.`
                : ""}
            </AlertDialogDescription>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-left text-sm text-foreground marker:text-primary">
              <li>
                <strong className="font-medium">Garder l&apos;ancien</strong> :
                vos candidatures conservent le CV réellement envoyé. Le nouveau
                servira pour les prochaines.
              </li>
              <li>
                <strong className="font-medium">Remplacer partout</strong> : vos
                candidatures passent au nouveau CV et l&apos;ancien est supprimé
                définitivement.
              </li>
            </ul>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              variant="outline"
              onClick={() => confirmerRemplacement("partout")}
            >
              Remplacer partout
            </AlertDialogAction>
            <AlertDialogAction onClick={() => confirmerRemplacement("garder")}>
              Garder l&apos;ancien
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// =========================================================================
// Sous-composant : une ligne « CV » (principal ou version secondaire)
// =========================================================================
function CarteCv({
  cv,
  principal,
  onTelecharger,
  onSupprimer,
  onRemplacer,
  onRendrePrincipal,
  envoiEnCours,
}: {
  cv: Cv;
  principal: boolean;
  onTelecharger: () => void;
  onSupprimer: () => void;
  onRemplacer?: () => void;
  onRendrePrincipal?: () => void;
  envoiEnCours: boolean;
}) {
  const taille = tailleLisible(cv.fileSize);

  return (
    <div className="flex flex-wrap items-center gap-4">
      {/* Icône fichier */}
      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <FileText className="size-5" />
      </div>

      {/* Infos */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium text-foreground" title={cv.fileName}>
            {cv.fileName}
          </p>
          {/* Libellé éventuel (versions secondaires) */}
          {cv.label && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              {cv.label}
            </span>
          )}
          {principal && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <Star className="size-3" />
              Principal
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Ajouté le {dateLisible(cv.createdAt)}
          {taille ? ` · ${taille}` : ""}
        </p>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onTelecharger}
        >
          <Download className="size-4" />
          Télécharger
        </Button>

        {/* Remplacer : uniquement sur le CV principal */}
        {onRemplacer && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRemplacer}
            disabled={envoiEnCours}
          >
            {envoiEnCours ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Remplacer
          </Button>
        )}

        {/* Définir comme principal : uniquement sur les versions secondaires */}
        {onRendrePrincipal && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRendrePrincipal}
            disabled={envoiEnCours}
          >
            <Star className="size-4" />
            Définir comme principal
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Supprimer ce CV"
          onClick={onSupprimer}
          disabled={envoiEnCours}
          className="text-muted-foreground hover:text-danger"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  );
}

// =========================================================================
// Sous-composant : zone d'envoi (glisser-déposer ou bouton) — état « aucun CV »
// =========================================================================
function ZoneDepot({
  surVol,
  setSurVol,
  envoiEnCours,
  onFichier,
}: {
  surVol: boolean;
  setSurVol: (v: boolean) => void;
  envoiEnCours: boolean;
  onFichier: (fichier: File) => void;
}) {
  const refInput = useRef<HTMLInputElement>(null);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setSurVol(true);
      }}
      onDragLeave={() => setSurVol(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSurVol(false);
        const fichier = e.dataTransfer.files?.[0];
        if (fichier) onFichier(fichier);
      }}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors",
        surVol
          ? "border-primary bg-primary/5"
          : "border-border bg-card",
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        {envoiEnCours ? (
          <Loader2 className="size-6 animate-spin" />
        ) : (
          <UploadCloud className="size-6" />
        )}
      </div>
      <div>
        <p className="font-medium text-foreground">
          Glissez votre CV ici
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          ou sélectionnez un fichier depuis votre ordinateur
        </p>
      </div>
      <Button
        type="button"
        variant="default"
        size="sm"
        disabled={envoiEnCours}
        onClick={() => refInput.current?.click()}
      >
        Choisir un fichier
      </Button>
      <input
        ref={refInput}
        type="file"
        accept={ACCEPT_FICHIER}
        className="hidden"
        onChange={(e) => {
          const fichier = e.target.files?.[0];
          if (fichier) onFichier(fichier);
          e.target.value = "";
        }}
      />
    </div>
  );
}

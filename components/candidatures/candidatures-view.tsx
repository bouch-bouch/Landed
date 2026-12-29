// =========================================================================
// Vue Candidatures — orchestrateur de la page « /candidatures »
// -------------------------------------------------------------------------
// Responsabilités :
//   - lire les paramètres d'URL :
//       * « dossier » → filtre par dossier (cf. barre latérale),
//       * « vue »     → « tableau » (par défaut) ou « kanban ».
//   - calculer la liste affichée (filtrée),
//   - tenir l'état partagé (formulaire d'ajout/édition, sélection multiple,
//     dialogues de confirmation),
//   - rendre la bonne vue (TableauView ou KanbanView) avec ses props.
//
// Valeurs possibles du paramètre « dossier » :
//   - absent  → toutes les candidatures (y compris celles sans dossier)
//   - <uuid>  → uniquement les candidatures de ce dossier
//
// Valeurs possibles du paramètre « vue » :
//   - absent / "tableau" → vue liste classique
//   - "kanban"           → board à colonnes par statut
// =========================================================================

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  FileDown,
  FileUp,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ImportDialog } from "@/components/import/import-dialog";
import { useFormulaireCandidature } from "@/components/candidatures/use-formulaire-candidature";
import { EchecChargement } from "@/components/candidatures/echec-chargement";
import { TableauView } from "@/components/candidatures/tableau-view";
import { KanbanView } from "@/components/candidatures/kanban-view";
import { BarreOutilsCandidatures } from "@/components/candidatures/barre-outils-candidatures";
import { useAujourdhui } from "@/lib/entretiens/store";
import { cn } from "@/lib/utils";
import {
  candidaturesVersCsv,
  telechargerTexte,
} from "@/lib/candidatures/export";
import { useCandidatures } from "@/lib/candidatures/store";
import { useDossiers } from "@/lib/dossiers/store";
import { useNouvellesReponses } from "@/lib/gmail/nouvelles-reponses";
import {
  correspondRecherche,
  relanceAFaire,
  trierCandidatures,
  type ChampTri,
  type SensTri,
} from "@/lib/candidatures/filtres";
import type {
  Candidature,
  Statut,
} from "@/lib/candidatures/types";
import { useT } from "@/lib/i18n/contexte";

// Les deux modes d'affichage possibles pour la page Candidatures.
type ModeVue = "tableau" | "kanban";

export function CandidaturesView() {
  const t = useT();
  const {
    candidatures,
    pretes,
    chargementEchoue,
    modifier,
    supprimer,
    supprimerPlusieurs,
  } = useCandidatures();
  const { dossiers } = useDossiers();
  const { expire: gmailExpire } = useNouvellesReponses();

  // Lecture des paramètres d'URL.
  const searchParams = useSearchParams();
  const dossierParam = searchParams?.get("dossier") ?? null;
  const vueParam: ModeVue =
    searchParams?.get("vue") === "kanban" ? "kanban" : "tableau";

  // Formulaire d'ajout et de modification.
  const { ouvrirAjout, ouvrirModification, formulaire } =
    useFormulaireCandidature();

  // Fenêtre d'import d'un tableau.
  const [importOuvert, setImportOuvert] = useState(false);

  // Message affiché en haut de page quand une action (suppression, glisser-
  // déposer) a échoué. Les échecs du formulaire s'affichent dans celui-ci.
  const [erreurAction, setErreurAction] = useState<string | null>(null);

  // Candidature dont on demande la suppression (null = pas de demande).
  const [candidatureASupprimer, setCandidatureASupprimer] =
    useState<Candidature | null>(null);

  // Sélection multiple (vue Tableau uniquement) : ensemble des id cochés.
  const [selection, setSelection] = useState<Set<string>>(new Set());

  // --- Recherche / filtres / tri (vue Tableau uniquement) ---------------
  const [recherche, setRecherche] = useState("");
  // Filtre par statut (multi-sélection). Vide = aucun filtre (tous les statuts).
  const [statutsFiltre, setStatutsFiltre] = useState<Set<Statut>>(new Set());
  // Raccourci « Relances à faire » : ne montrer que les relances dues.
  const [relancesAFaireSeulement, setRelancesAFaireSeulement] = useState(false);
  // Tri : critère choisi (null = ordre par défaut) + sens.
  const [champTri, setChampTri] = useState<ChampTri | null>(null);
  const [sensTri, setSensTri] = useState<SensTri>("asc");

  // Date du jour (format "AAAA-MM-JJ"). Sert à déterminer l'état des relances
  // (en retard / aujourd'hui / à venir).
  const aujourdhui = useAujourdhui();

  // Demande de suppression en masse (false = pas de demande en cours).
  const [confirmerSuppressionMultiple, setConfirmerSuppressionMultiple] =
    useState(false);

  // Table d'accès rapide « id de dossier » → « nom de dossier ».
  const nomParDossierId = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of dossiers) map.set(d.id, d.nom);
    return map;
  }, [dossiers]);

  // Application du filtre par dossier. C'est la base commune aux deux vues
  // (le Kanban n'utilise QUE ce filtre — la recherche/le tri sont propres au
  // Tableau).
  const candidaturesAffichees = useMemo(() => {
    if (!dossierParam) return candidatures;
    return candidatures.filter((c) => c.dossierId === dossierParam);
  }, [candidatures, dossierParam]);

  // Nombre de relances à faire dans le périmètre courant (dossier) — affiché
  // sur le bouton « Relances à faire ».
  const nbRelancesAFaire = useMemo(() => {
    return candidaturesAffichees.filter((c) => relanceAFaire(c, aujourdhui))
      .length;
  }, [candidaturesAffichees, aujourdhui]);

  // Liste affichée dans le TABLEAU : filtre dossier + recherche + statut +
  // « relances à faire », puis tri. (Le Kanban, lui, reçoit
  // « candidaturesAffichees » sans ces filtres.)
  const candidaturesTableau = useMemo(() => {
    let liste = candidaturesAffichees;

    if (recherche.trim()) {
      liste = liste.filter((c) => correspondRecherche(c, recherche));
    }
    if (statutsFiltre.size > 0) {
      liste = liste.filter((c) => statutsFiltre.has(c.statut));
    }
    if (relancesAFaireSeulement) {
      liste = liste.filter((c) => relanceAFaire(c, aujourdhui));
    }
    if (champTri) {
      liste = trierCandidatures(liste, champTri, sensTri);
    }
    return liste;
  }, [
    candidaturesAffichees,
    recherche,
    statutsFiltre,
    relancesAFaireSeulement,
    champTri,
    sensTri,
    aujourdhui,
  ]);

  // À chaque changement de dossier, on remet la sélection à zéro. On utilise
  // le pattern React « ajuster un état pendant le rendu » (plutôt qu'un effet)
  // pour éviter un rendu en cascade : on mémorise le dossier précédent et, dès
  // qu'il change, on vide la sélection.
  const [dossierPrecedent, setDossierPrecedent] = useState(dossierParam);
  if (dossierParam !== dossierPrecedent) {
    setDossierPrecedent(dossierParam);
    setSelection(new Set());
  }

  // Sélection effective restreinte aux candidatures ACTUELLEMENT visibles dans
  // le tableau (donc après recherche/filtres). Garantit qu'on ne supprime
  // jamais une candidature masquée par un filtre.
  const idsSelectionnesVisibles = useMemo(() => {
    return candidaturesTableau
      .filter((c) => selection.has(c.id))
      .map((c) => c.id);
  }, [candidaturesTableau, selection]);

  const nombreSelectionne = idsSelectionnesVisibles.length;

  // État visuel de la case « Tout sélectionner » (sur les lignes visibles).
  const etatToutSelectionner: boolean | "indeterminate" =
    candidaturesTableau.length > 0 &&
    nombreSelectionne === candidaturesTableau.length
      ? true
      : nombreSelectionne > 0
        ? "indeterminate"
        : false;

  // Titre et description adaptés au filtre courant.
  const { titre, description } = useMemo(() => {
    if (!dossierParam) {
      return {
        titre: t("Candidatures"),
        description: t("Toutes vos candidatures, au même endroit."),
      };
    }
    const nom = nomParDossierId.get(dossierParam);
    return {
      titre: nom ?? t("Dossier"),
      description: nom
        ? t("Candidatures du dossier « {nom} ».", { nom })
        : t("Ce dossier n'existe plus."),
    };
  }, [dossierParam, nomParDossierId, t]);

  // Construit une URL en préservant le filtre dossier et en changeant la vue.
  function lienVers(vue: ModeVue): string {
    const params = new URLSearchParams();
    if (dossierParam) params.set("dossier", dossierParam);
    // « tableau » étant la valeur par défaut, on l'omet pour des URLs propres.
    if (vue !== "tableau") params.set("vue", vue);
    const query = params.toString();
    return `/candidatures${query ? `?${query}` : ""}`;
  }

  async function confirmerSuppression() {
    if (!candidatureASupprimer) return;
    const { id, entreprise } = candidatureASupprimer;
    setCandidatureASupprimer(null);
    setErreurAction(null);
    try {
      await supprimer(id);
    } catch {
      setErreurAction(
        t("La candidature chez {entreprise} n'a pas été supprimée. Vérifiez votre connexion et réessayez.", { entreprise }),
      );
    }
  }

  function basculerLigne(id: string, coche: boolean) {
    setSelection((prev) => {
      const nouveau = new Set(prev);
      if (coche) nouveau.add(id);
      else nouveau.delete(id);
      return nouveau;
    });
  }

  function basculerToutSelectionner(coche: boolean) {
    setSelection((prev) => {
      const nouveau = new Set(prev);
      // On ne (dé)coche QUE les lignes actuellement visibles dans le tableau.
      for (const c of candidaturesTableau) {
        if (coche) nouveau.add(c.id);
        else nouveau.delete(c.id);
      }
      return nouveau;
    });
  }

  // --- Handlers de la barre d'outils (recherche / filtres / tri) ---------

  function basculerStatutFiltre(statut: Statut) {
    setStatutsFiltre((prev) => {
      const nouveau = new Set(prev);
      if (nouveau.has(statut)) nouveau.delete(statut);
      else nouveau.add(statut);
      return nouveau;
    });
  }

  function changerTri(champ: ChampTri | null) {
    setChampTri(champ);
    // En choisissant un nouveau critère, on repart en ordre croissant.
    if (champ !== null) setSensTri("asc");
  }

  function basculerSensTri() {
    setSensTri((s) => (s === "asc" ? "desc" : "asc"));
  }

  async function executerSuppressionMultiple() {
    setConfirmerSuppressionMultiple(false);
    setErreurAction(null);
    try {
      await supprimerPlusieurs(idsSelectionnesVisibles);
      setSelection(new Set());
    } catch {
      // La sélection est conservée, pour pouvoir réessayer directement.
      setErreurAction(
        t("Les candidatures sélectionnées n'ont pas été supprimées. Vérifiez votre connexion et réessayez."),
      );
    }
  }

  // Changement de statut depuis le Kanban (drag & drop) : seul le statut est
  // enregistré, les autres champs ne sont pas touchés.
  async function changerStatut(id: string, nouveauStatut: Statut) {
    const candidature = candidatures.find((c) => c.id === id);
    if (!candidature) return;
    setErreurAction(null);
    try {
      await modifier(id, { statut: nouveauStatut });
    } catch {
      setErreurAction(
        t("Le statut de la candidature chez {entreprise} n'a pas été modifié. Vérifiez votre connexion et réessayez.", { entreprise: candidature.entreprise }),
      );
    }
  }

  // Exporte les candidatures du périmètre affiché (toutes, ou celles du dossier).
  function exporter() {
    telechargerTexte(
      `landed-${t.langue === "en" ? "applications" : "candidatures"}-${aujourdhui}.csv`,
      candidaturesVersCsv(candidaturesAffichees, nomParDossierId, t.langue),
    );
  }

  function libelleCandidatures(n: number): string {
    return t.nombre(n, "{n} candidature", "{n} candidatures");
  }

  return (
    <div>
      <PageHeader
        title={titre}
        description={chargementEchoue ? undefined : description}
        action={
          <div className="flex items-center gap-2 sm:gap-3">
            <VueToggle vueActuelle={vueParam} hrefVers={lienVers} />
            <Button onClick={ouvrirAjout}>
              <Plus className="size-4" />
              <span>
                {t("Ajouter")}<span className="max-sm:sr-only"> {t("une candidature")}</span>
              </span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t("Importer ou exporter")}
                  title={t("Importer ou exporter")}
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem
                  disabled={!pretes}
                  onSelect={() => setImportOuvert(true)}
                >
                  <FileUp className="size-4" />
                  {t("Importer un tableau")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={candidaturesAffichees.length === 0}
                  onSelect={exporter}
                >
                  <FileDown className="size-4" />
                  {t("Exporter vers Excel (CSV)")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      {/* Accès Gmail expiré : les nouvelles réponses ne sont plus signalées. */}
      {gmailExpire && (
        <p className="mb-4 text-sm text-muted-foreground">
          {t("L'accès à Gmail a expiré.")}{" "}
          <Link href="/profil" className="text-primary hover:underline">
            {t("Reconnecter Gmail")}
          </Link>
        </p>
      )}

      {/* Échec d'une action (suppression, glisser-déposer). Reste en haut de
          l'écran quand on a défilé : le message serait sinon invisible. */}
      {erreurAction && (
        <div
          role="alert"
          className="sticky top-16 z-30 mb-4 rounded-lg bg-card shadow-sm md:top-4"
        >
          <div className="flex items-center justify-between gap-3 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
            {erreurAction}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("Fermer le message")}
              onClick={() => setErreurAction(null)}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Barre d'outils (recherche / filtres / tri) : vue Tableau uniquement. */}
      {vueParam === "tableau" && !chargementEchoue && (
        <BarreOutilsCandidatures
          recherche={recherche}
          onRechercheChange={setRecherche}
          statutsFiltre={statutsFiltre}
          onToggleStatut={basculerStatutFiltre}
          onEffacerStatuts={() => setStatutsFiltre(new Set())}
          relancesAFaireSeulement={relancesAFaireSeulement}
          onToggleRelances={() => setRelancesAFaireSeulement((v) => !v)}
          nbRelancesAFaire={nbRelancesAFaire}
          champTri={champTri}
          sensTri={sensTri}
          onChangerTri={changerTri}
          onToggleSens={basculerSensTri}
        />
      )}

      {/* Barre de sélection : visible uniquement en vue Tableau et si au
          moins une ligne est cochée. Pas sur téléphone, où les cartes ne
          montrent pas ce qui est coché. */}
      {vueParam === "tableau" && nombreSelectionne > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-accent/40 max-md:hidden px-4 py-2.5">
          <span className="text-sm text-foreground">
            {t.nombre(
              nombreSelectionne,
              "{n} candidature sélectionnée",
              "{n} candidatures sélectionnées",
            )}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelection(new Set())}
            >
              {t("Annuler la sélection")}
            </Button>
            <Button
              size="sm"
              onClick={() => setConfirmerSuppressionMultiple(true)}
              className="bg-danger text-white hover:bg-danger/90"
            >
              <Trash2 className="size-4" />
              {t("Supprimer la sélection ({n})", { n: nombreSelectionne })}
            </Button>
          </div>
        </div>
      )}

      {/* La vue choisie (ou un message si la liste n'a pas pu être chargée) */}
      {chargementEchoue ? (
        <EchecChargement />
      ) : vueParam === "kanban" ? (
        <KanbanView
          candidatures={candidaturesAffichees}
          pretes={pretes}
          nomParDossierId={nomParDossierId}
          aujourdhui={aujourdhui}
          onCardClick={ouvrirModification}
          onStatutChange={changerStatut}
        />
      ) : (
        <TableauView
          candidatures={candidaturesTableau}
          totalCandidatures={candidatures.length}
          totalDansPerimetre={candidaturesAffichees.length}
          pretes={pretes}
          selection={selection}
          etatToutSelectionner={etatToutSelectionner}
          nomParDossierId={nomParDossierId}
          aujourdhui={aujourdhui}
          onToggleLigne={basculerLigne}
          onToggleTous={basculerToutSelectionner}
          onModifier={ouvrirModification}
          onSupprimer={setCandidatureASupprimer}
        />
      )}

      {/* Formulaire d'ajout / de modification */}
      {formulaire}

      <ImportDialog open={importOuvert} onOpenChange={setImportOuvert} />

      {/* Confirmation avant suppression d'une candidature */}
      <AlertDialog
        open={candidatureASupprimer !== null}
        onOpenChange={(open) => {
          if (!open) setCandidatureASupprimer(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Supprimer cette candidature ?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {candidatureASupprimer
                ? t("La candidature « {poste} » chez {entreprise} sera définitivement supprimée, avec ses entretiens. Cette action est irréversible.", { poste: candidatureASupprimer.poste, entreprise: candidatureASupprimer.entreprise })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Annuler")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerSuppression}
              className="bg-danger text-white hover:bg-danger/90"
            >
              {t("Supprimer")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation avant suppression EN MASSE */}
      <AlertDialog
        open={confirmerSuppressionMultiple}
        onOpenChange={setConfirmerSuppressionMultiple}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("Supprimer {quoi} ?", {
                quoi: libelleCandidatures(nombreSelectionne),
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t.riche(
                "Vous êtes sur le point de supprimer définitivement {quoi}. Cette action est {irreversible}.",
                {
                  quoi: libelleCandidatures(nombreSelectionne),
                  irreversible: <strong>{t("irréversible")}</strong>,
                },
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Annuler")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={executerSuppressionMultiple}
              className="bg-danger text-white hover:bg-danger/90"
            >
              {t("Supprimer {quoi}", {
                quoi: libelleCandidatures(nombreSelectionne),
              })}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// =========================================================================
// VueToggle — petit sélecteur « Tableau / Kanban » (façon segmented control)
// -------------------------------------------------------------------------
// On utilise <Link> plutôt que des boutons : la vue est dans l'URL, donc on
// peut la bookmarker et la partager.
// =========================================================================

function VueToggle({
  vueActuelle,
  hrefVers,
}: {
  vueActuelle: ModeVue;
  hrefVers: (vue: ModeVue) => string;
}) {
  const t = useT();
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
      <BoutonVue
        href={hrefVers("tableau")}
        actif={vueActuelle === "tableau"}
        icone={<List className="size-4" />}
        libelle={t("Tableau")}
      />
      <BoutonVue
        href={hrefVers("kanban")}
        actif={vueActuelle === "kanban"}
        icone={<LayoutGrid className="size-4" />}
        libelle={t("Kanban")}
      />
    </div>
  );
}

function BoutonVue({
  href,
  actif,
  icone,
  libelle,
}: {
  href: string;
  actif: boolean;
  icone: React.ReactNode;
  libelle: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm transition-colors sm:px-2.5 pointer-coarse:py-2",
        actif
          ? "bg-primary text-primary-foreground"
          : "text-foreground/70 hover:bg-muted hover:text-foreground",
      )}
      aria-pressed={actif}
    >
      {icone}
      {libelle}
    </Link>
  );
}

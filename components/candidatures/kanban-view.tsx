// =========================================================================
// Vue Kanban — un board façon Trello : une colonne par statut
// -------------------------------------------------------------------------
// • Une colonne par statut, dans l'ordre défini dans STATUTS.
// • Chaque candidature est une carte compacte dans la colonne de son statut.
// • Glisser-déposer (@dnd-kit/core) d'une carte vers une autre colonne :
//   met à jour le statut de la candidature dans Supabase (via le store).
// • Cliquer sur une carte ouvre le formulaire d'édition (callback fourni
//   par le parent).
// • Le board défile horizontalement (il y a 11 colonnes).
// =========================================================================

"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { NouvelleReponseBadge } from "@/components/candidatures/nouvelle-reponse-badge";
import { ProchainEntretienBadge } from "@/components/candidatures/prochain-entretien-badge";
import { RelanceBadge } from "@/components/candidatures/relance-badge";
import { etatRelanceCandidature } from "@/lib/candidatures/filtres";
import { cn } from "@/lib/utils";
import {
  STATUTS,
  TON_PAR_STATUT,
  type Candidature,
  type Statut,
  type TonStatut,
} from "@/lib/candidatures/types";
import { useT } from "@/lib/i18n/contexte";

// Couleur (pastille / bande) associée à chaque « ton » de statut.
// Sert à la fois pour la pastille du titre de colonne et la bande latérale
// de chaque carte. (Mêmes valeurs que dans statut-badge.tsx, dupliquées ici
// pour éviter un import circulaire.)
const COULEUR_PAR_TON: Record<TonStatut, string> = {
  neutre: "bg-muted-foreground/60",
  info: "bg-info",
  attention: "bg-warning",
  succes: "bg-success",
  danger: "bg-danger",
};

// Au doigt, la colonne visée est celle qui se trouve sous le doigt. (Par défaut,
// c'est celle que la carte recouvre le plus : sur un petit écran, la carte est
// presque aussi large que l'écran et le résultat surprend.)
const colonneSousLeDoigt: CollisionDetection = ({
  droppableContainers,
  droppableRects,
  pointerCoordinates,
}) => {
  if (!pointerCoordinates) return [];
  const { x } = pointerCoordinates;
  return droppableContainers
    .filter(({ id }) => {
      const cadre = droppableRects.get(id);
      return cadre && x >= cadre.left && x <= cadre.right;
    })
    .map(({ id }) => ({ id }));
};

type Props = {
  candidatures: Candidature[];
  pretes: boolean;
  nomParDossierId: Map<string, string>;
  // Date du jour ("AAAA-MM-JJ") pour mettre en évidence les relances.
  aujourdhui: string;
  onCardClick: (candidature: Candidature) => void;
  onStatutChange: (id: string, nouveauStatut: Statut) => void;
};

export function KanbanView({
  candidatures,
  pretes,
  nomParDossierId,
  aujourdhui,
  onCardClick,
  onStatutChange,
}: Props) {
  const t = useT();
  // Carte actuellement en cours de drag (sert au DragOverlay).
  const [carteDragee, setCarteDragee] = useState<Candidature | null>(null);
  // Déplacement au doigt (et non à la souris) ?
  const [auDoigt, setAuDoigt] = useState(false);

  // Sensor : un drag ne se déclenche qu'après 8 px de déplacement.
  // → un simple clic (sans bouger) ouvre le formulaire d'édition,
  // → un vrai mouvement déclenche le drag.
  // Au doigt, il faut d'abord appuyer un instant : un geste rapide sert à faire
  // défiler le board.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
  );

  // Répartition des candidatures par colonne (par statut).
  const candidaturesParStatut = new Map<Statut, Candidature[]>();
  for (const statut of STATUTS) candidaturesParStatut.set(statut, []);
  for (const c of candidatures) candidaturesParStatut.get(c.statut)?.push(c);

  function gererDebutDrag(evenement: DragStartEvent) {
    setAuDoigt(evenement.activatorEvent.type === "touchstart");
    const id = String(evenement.active.id);
    const trouvee = candidatures.find((c) => c.id === id) ?? null;
    setCarteDragee(trouvee);
  }

  function gererFinDrag(evenement: DragEndEvent) {
    setCarteDragee(null);
    if (!evenement.over) return;

    const nouveauStatut = String(evenement.over.id) as Statut;
    const id = String(evenement.active.id);
    const candidature = candidatures.find((c) => c.id === id);
    if (!candidature) return;
    if (candidature.statut === nouveauStatut) return; // pas de changement

    onStatutChange(id, nouveauStatut);
  }

  // Chargement initial : on attend que les candidatures soient prêtes.
  if (!pretes) {
    return (
      <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground">
        {t("Chargement…")}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={auDoigt ? colonneSousLeDoigt : undefined}
      // Près du bord, le board défile tout seul. Au doigt, l'écran est étroit :
      // plus lentement, sinon la carte finit plusieurs colonnes trop loin.
      autoScroll={
        auDoigt ? { acceleration: 2, threshold: { x: 0.15, y: 0.2 } } : true
      }
      onDragStart={gererDebutDrag}
      onDragEnd={gererFinDrag}
      onDragCancel={() => setCarteDragee(null)}
    >
      {/* Board défilable horizontalement (les colonnes ne tiennent pas toutes
          à l'écran). On contient le scroll au board (`overscroll-x-contain`)
          pour qu'il ne déborde pas sur la page. */}
      <div className="overflow-x-auto overscroll-x-contain pb-3">
        <div className="flex min-w-max gap-3">
          {STATUTS.map((statut) => (
            <Colonne
              key={statut}
              statut={statut}
              cartes={candidaturesParStatut.get(statut) ?? []}
              nomParDossierId={nomParDossierId}
              aujourdhui={aujourdhui}
              onCardClick={onCardClick}
            />
          ))}
        </div>
      </div>

      {/* DragOverlay : la « fantôme » qui suit le curseur pendant le drag.
          La carte d'origine reste en place mais devient transparente. */}
      <DragOverlay>
        {carteDragee ? (
          <Carte
            candidature={carteDragee}
            nomDossier={
              carteDragee.dossierId
                ? (nomParDossierId.get(carteDragee.dossierId) ?? null)
                : null
            }
            aujourdhui={aujourdhui}
            estDragee={false}
            estApercu
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

// =========================================================================
// Colonne — l'une des 11 colonnes du board.
// =========================================================================

function Colonne({
  statut,
  cartes,
  nomParDossierId,
  aujourdhui,
  onCardClick,
}: {
  statut: Statut;
  cartes: Candidature[];
  nomParDossierId: Map<string, string>;
  aujourdhui: string;
  onCardClick: (c: Candidature) => void;
}) {
  const t = useT();
  // Zone de dépôt : l'id du droppable = le statut (la carte lâchée ici
  // récupère ce statut).
  const { setNodeRef, isOver } = useDroppable({ id: statut });

  const couleurPoint = COULEUR_PAR_TON[TON_PAR_STATUT[statut]];

  return (
    <div className="flex w-[280px] shrink-0 flex-col">
      {/* En-tête : pastille de couleur + nom du statut + compteur */}
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 truncate">
          <span className={cn("size-2 shrink-0 rounded-full", couleurPoint)} />
          <h3 className="truncate text-sm font-medium text-foreground">
            {t(statut)}
          </h3>
        </div>
        <span className="ml-2 shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {cartes.length}
        </span>
      </div>

      {/* Zone de dépôt : conteneur clair, surlignage doux quand on survole
          avec une carte en main. */}
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-32 flex-col gap-2 rounded-lg border border-transparent bg-secondary/40 p-2 transition-colors",
          isOver && "border-primary/40 bg-accent/50",
        )}
      >
        {cartes.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground/70">
            —
          </p>
        ) : (
          cartes.map((c) => (
            <CarteDraggable
              key={c.id}
              candidature={c}
              nomDossier={
                c.dossierId ? (nomParDossierId.get(c.dossierId) ?? null) : null
              }
              aujourdhui={aujourdhui}
              onClick={() => onCardClick(c)}
            />
          ))
        )}
      </div>
    </div>
  );
}

// =========================================================================
// CarteDraggable — wrapper qui rend une Carte « draggable » via @dnd-kit.
// =========================================================================

function CarteDraggable({
  candidature,
  nomDossier,
  aujourdhui,
  onClick,
}: {
  candidature: Candidature;
  nomDossier: string | null;
  aujourdhui: string;
  onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: candidature.id,
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      // On gère le focus visible nous-mêmes (Radix attributs incluent tabIndex).
      // « select-none » : un appui long déplace la carte, sans sélectionner le texte.
      className="touch-manipulation rounded-md select-none [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
    >
      <Carte
        candidature={candidature}
        nomDossier={nomDossier}
        aujourdhui={aujourdhui}
        estDragee={isDragging}
      />
    </div>
  );
}

// =========================================================================
// Carte — présentation pure (sans logique de drag), réutilisée par la
// version draggable ET par le DragOverlay.
// =========================================================================

function Carte({
  candidature,
  nomDossier,
  aujourdhui,
  estDragee,
  estApercu = false,
}: {
  candidature: Candidature;
  nomDossier: string | null;
  aujourdhui: string;
  estDragee: boolean;
  estApercu?: boolean;
}) {
  const commentaire = candidature.notes.trim();
  const couleurBande = COULEUR_PAR_TON[TON_PAR_STATUT[candidature.statut]];

  return (
    <div
      className={cn(
        "group relative cursor-grab rounded-md wrap-anywhere border border-border bg-card p-3 pl-4 shadow-sm transition-all",
        "hover:border-primary/30 hover:shadow",
        "active:cursor-grabbing",
        // Quand la carte d'origine est en cours de drag, on la « vide »
        // visuellement (le DragOverlay affiche l'aperçu qui suit le curseur).
        estDragee && "opacity-30",
        // L'aperçu DragOverlay : un peu plus appuyé pour le sortir du board.
        estApercu && "rotate-1 cursor-grabbing shadow-lg ring-1 ring-primary/40",
      )}
    >
      {/* Bande de couleur du statut, sur la gauche de la carte */}
      <span
        className={cn(
          "absolute left-0 top-0 h-full w-1 rounded-l-md",
          couleurBande,
        )}
      />

      {/* Mini-libellé du dossier (si la candidature en a un) */}
      {nomDossier && (
        <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {nomDossier}
        </p>
      )}

      <p className="text-sm font-medium text-foreground">
        {candidature.entreprise}
      </p>
      <p className="text-xs text-muted-foreground">{candidature.poste}</p>
      <ProchainEntretienBadge candidature={candidature} />
      <NouvelleReponseBadge candidatureId={candidature.id} />

      {/* Prochaine action (texte libre), si renseignée */}
      {candidature.prochaineAction && (
        <p className="mt-2 line-clamp-2 text-xs text-foreground/70 italic">
          → {candidature.prochaineAction}
        </p>
      )}

      {/* Commentaire (champ « Notes »), si renseigné : 2 lignes maximum,
          texte complet au survol. */}
      {commentaire && (
        <p
          title={commentaire}
          className="mt-2 line-clamp-2 text-xs wrap-anywhere text-muted-foreground"
        >
          {commentaire}
        </p>
      )}

      {/* Relance datée : mise en évidence (en retard / aujourd'hui / à venir).
          Rien pour les candidatures terminées ou sans date. */}
      {etatRelanceCandidature(candidature, aujourdhui) !== "aucune" && (
        <div className="mt-2">
          <RelanceBadge candidature={candidature} aujourdhui={aujourdhui} />
        </div>
      )}
    </div>
  );
}

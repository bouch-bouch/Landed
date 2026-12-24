// =========================================================================
// Vue Dashboard — vraie vue de pilotage (page « / »), LECTURE SEULE
// -------------------------------------------------------------------------
// Trois blocs, calculés à partir des vraies candidatures :
//   1. Chiffres clés (total, en cours, entretiens, offres, relances à faire).
//   2. Répartition par statut (une barre par statut).
//   3. Entonnoir du pipeline (Postulé → Entretien → Offre → Accepté) + sorties.
//
// Périmètre : tous les dossiers par défaut, ou un dossier précis via l'URL
// (« ?dossier=<uuid> »), choisi avec le sélecteur en haut de page. Aucune
// écriture, aucun SQL : on ne fait que compter et afficher.
// =========================================================================

"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { SelecteurDossier } from "@/components/dashboard/selecteur-dossier";
import { ChiffresCles } from "@/components/dashboard/chiffres-cles";
import { RepartitionStatuts } from "@/components/dashboard/repartition-statuts";
import { EntonnoirPipeline } from "@/components/dashboard/entonnoir-pipeline";
import { EchecChargement } from "@/components/candidatures/echec-chargement";
import { useCandidatures } from "@/lib/candidatures/store";
import { useDossiers } from "@/lib/dossiers/store";
import { dateDuJourISO } from "@/lib/candidatures/filtres";
import { calculerStats } from "@/lib/candidatures/stats";

export function DashboardView() {
  const { candidatures, pretes, chargementEchoue } = useCandidatures();
  const { dossiers } = useDossiers();

  // Filtre dossier piloté par l'URL (null = tous les dossiers).
  const searchParams = useSearchParams();
  const dossierParam = searchParams?.get("dossier") ?? null;

  // Date du jour (pour les relances), calculée une seule fois.
  const [aujourdhui] = useState<string>(() => dateDuJourISO());

  // Candidatures du périmètre courant (filtre dossier).
  const candidaturesPerimetre = useMemo(() => {
    if (!dossierParam) return candidatures;
    return candidatures.filter((c) => c.dossierId === dossierParam);
  }, [candidatures, dossierParam]);

  // Toutes les statistiques affichées.
  const stats = useMemo(
    () => calculerStats(candidaturesPerimetre, aujourdhui),
    [candidaturesPerimetre, aujourdhui],
  );

  // Nom du dossier courant (pour le titre / les messages), si filtré.
  const nomDossier = dossierParam
    ? (dossiers.find((d) => d.id === dossierParam)?.nom ?? null)
    : null;

  const description = dossierParam
    ? nomDossier
      ? `Statistiques du dossier « ${nomDossier} ».`
      : "Ce dossier n'existe plus."
    : "Vue d'ensemble de toutes vos candidatures.";

  // État vide : aucune candidature dans le périmètre (et données chargées).
  const vide = pretes && candidaturesPerimetre.length === 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={chargementEchoue ? undefined : description}
        action={<SelecteurDossier dossierParam={dossierParam} />}
      />

      {chargementEchoue ? (
        <EchecChargement />
      ) : vide ? (
        <Card className="items-center py-16 text-center">
          <p className="text-sm text-muted-foreground">
            {candidatures.length === 0
              ? "Aucune candidature pour le moment. Ajoutez-en depuis la page Candidatures pour voir vos statistiques apparaître ici."
              : "Aucune candidature dans ce dossier."}
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {/* 1. Chiffres clés */}
          <ChiffresCles stats={stats} pretes={pretes} />

          {/* 2 & 3 : répartition + entonnoir, côte à côte sur grand écran */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <RepartitionStatuts parStatut={stats.parStatut} pretes={pretes} />
            <EntonnoirPipeline stats={stats} pretes={pretes} />
          </div>
        </div>
      )}
    </div>
  );
}

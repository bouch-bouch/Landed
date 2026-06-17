// =========================================================================
// Page Dashboard (page d'accueil, URL « / »)
// -------------------------------------------------------------------------
// Affiche les statistiques calculées à partir des vraies candidatures
// (voir le composant DashboardView).
// =========================================================================

import { DashboardView } from "@/components/candidatures/dashboard-view";

export default function DashboardPage() {
  return <DashboardView />;
}

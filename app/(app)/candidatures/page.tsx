// =========================================================================
// Page Candidatures (URL « /candidatures »)
// -------------------------------------------------------------------------
// La page elle-même reste simple : toute la partie interactive (tableau,
// formulaire, suppression) est gérée par le composant CandidaturesView.
// =========================================================================

import { CandidaturesView } from "@/components/candidatures/candidatures-view";

export default function CandidaturesPage() {
  return <CandidaturesView />;
}

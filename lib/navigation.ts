// =========================================================================
// Configuration de la navigation principale (barre latérale)
// -------------------------------------------------------------------------
// Centraliser les onglets ici permet d'en ajouter/retirer facilement sans
// toucher au code de la barre latérale.
// =========================================================================

import {
  LayoutDashboard,
  Briefcase,
  CalendarDays,
  User,
  type LucideIcon,
} from "lucide-react";
import { aTraduire } from "@/lib/i18n/traduire";

// Description d'un onglet de navigation.
export type NavItem = {
  title: string; // Texte affiché, à passer dans t(…)
  href: string; // Adresse de la page
  icon: LucideIcon; // Icône lucide-react
};

// Liste des onglets de la barre latérale, dans l'ordre d'affichage.
export const navItems: NavItem[] = [
  {
    title: aTraduire("Dashboard"),
    href: "/",
    icon: LayoutDashboard,
  },
  {
    title: aTraduire("Candidatures"),
    href: "/candidatures",
    icon: Briefcase,
  },
  {
    title: aTraduire("Agenda"),
    href: "/agenda",
    icon: CalendarDays,
  },
  {
    title: aTraduire("Profil"),
    href: "/profil",
    icon: User,
  },
];

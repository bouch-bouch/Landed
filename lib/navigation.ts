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

// Description d'un onglet de navigation.
export type NavItem = {
  title: string; // Texte affiché
  href: string; // Adresse de la page
  icon: LucideIcon; // Icône lucide-react
};

// Liste des onglets de la barre latérale, dans l'ordre d'affichage.
export const navItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Candidatures",
    href: "/candidatures",
    icon: Briefcase,
  },
  {
    title: "Agenda",
    href: "/agenda",
    icon: CalendarDays,
  },
  {
    title: "Profil",
    href: "/profil",
    icon: User,
  },
];

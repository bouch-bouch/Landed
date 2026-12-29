// =========================================================================
// Barre latérale de navigation
// -------------------------------------------------------------------------
// Trois sections, du haut vers le bas :
//   1. Le nom « Landed » (lien vers le Dashboard).
//   2. Les onglets principaux (Dashboard, Candidatures).
//   3. La section « Dossiers », façon « projets » de Claude :
//        - bouton « + Nouveau dossier » (création en place),
//        - entrée « Tous » (toutes les candidatures, y compris celles sans dossier),
//        - un lien par dossier de l'utilisateur, avec un petit menu « … »
//          au survol pour renommer ou supprimer.
//   4. En pied : email connecté + bouton de déconnexion.
//
// Sur téléphone, le même contenu s'ouvre depuis un bouton « menu » en haut.
//
// Le filtre de la page Candidatures est piloté par l'URL :
//   /candidatures                → toutes
//   /candidatures?dossier=<uuid> → un dossier précis
// =========================================================================

"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Folder,
  Layers,
  LogOut,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { navItems } from "@/lib/navigation";
import { useTelephone } from "@/lib/ecran";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { creerClientNavigateur } from "@/lib/supabase/client";
import { useDossiers } from "@/lib/dossiers/store";
import { useCandidatures } from "@/lib/candidatures/store";
import type { Dossier } from "@/lib/dossiers/types";
import { BoutonLangue } from "@/components/layout/bouton-langue";
import { useT } from "@/lib/i18n/contexte";

export function Sidebar({ email }: { email: string }) {
  const t = useT();
  // URL actuelle (chemin + paramètres de requête).
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  // Valeur du paramètre « dossier » dans l'URL (null = « Tous »).
  const dossierParam = searchParams?.get("dossier") ?? null;

  // Accès aux dossiers et aux candidatures (resynchronisation après suppression).
  const { dossiers, ajouter, renommer, supprimer } = useDossiers();
  const { recharger: rechargerCandidatures } = useCandidatures();

  // Menu ouvert ou non (téléphone uniquement).
  const telephone = useTelephone();
  const [menuOuvert, setMenuOuvert] = useState(false);

  // Le menu se ferme si l'on change de page (bouton « retour » compris) ou si
  // l'écran devient large (téléphone tourné) : il resterait sinon ouvert mais
  // invisible, et bloquerait toute la page.
  const adresse = `${pathname}?${searchParams}`;
  const [adresseVue, setAdresseVue] = useState(adresse);
  if (adresse !== adresseVue) {
    setAdresseVue(adresse);
    setMenuOuvert(false);
  }
  if (menuOuvert && !telephone) setMenuOuvert(false);

  // États locaux pour la création et l'édition de dossiers.
  const [creationOuverte, setCreationOuverte] = useState(false);
  const [nouveauNom, setNouveauNom] = useState("");
  const [creationEnCours, setCreationEnCours] = useState(false);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [editionNom, setEditionNom] = useState("");
  const [aSupprimer, setASupprimer] = useState<Dossier | null>(null);
  // Message affiché sous le titre « Dossiers » quand une action a échoué.
  const [erreurDossier, setErreurDossier] = useState<string | null>(null);

  // Déconnexion : ferme la session Supabase puis renvoie vers /login.
  async function seDeconnecter() {
    const supabase = creerClientNavigateur();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  // Création d'un nouveau dossier.
  async function creerDossier() {
    const nom = nouveauNom.trim();
    if (!nom || creationEnCours) return;
    setErreurDossier(null);
    setCreationEnCours(true);
    try {
      await ajouter(nom);
      setNouveauNom("");
      setCreationOuverte(false);
    } catch (e) {
      console.error("Échec de la création du dossier :", e);
      setErreurDossier(t("Le dossier n'a pas été créé. Réessayez."));
    } finally {
      setCreationEnCours(false);
    }
  }

  // Lance le mode édition pour un dossier.
  function lancerEdition(dossier: Dossier) {
    setEditionId(dossier.id);
    setEditionNom(dossier.nom);
  }

  function annulerEdition() {
    setEditionId(null);
    setEditionNom("");
  }

  // Enregistre le nouveau nom d'un dossier.
  async function enregistrerEdition() {
    if (!editionId) return;
    const nom = editionNom.trim();
    if (!nom) return;
    setErreurDossier(null);
    try {
      await renommer(editionId, nom);
      annulerEdition();
    } catch (e) {
      console.error("Échec du renommage :", e);
      setErreurDossier(t("Le dossier n'a pas été renommé. Réessayez."));
    }
  }

  // Confirme et exécute la suppression d'un dossier.
  async function confirmerSuppression() {
    if (!aSupprimer) return;
    const idSupprime = aSupprimer.id;
    setErreurDossier(null);
    try {
      await supprimer(idSupprime);
      // Si on était en train de filtrer sur ce dossier, on revient à « Tous ».
      if (pathname === "/candidatures" && dossierParam === idSupprime) {
        router.push("/candidatures");
      }
      // Les candidatures qui étaient dans ce dossier ont vu leur dossier_id
      // remis à NULL côté base ; on resynchronise le cache local.
      await rechargerCandidatures();
    } catch (e) {
      console.error("Échec de la suppression :", e);
      setErreurDossier(t("Le dossier n'a pas été supprimé. Réessayez."));
    } finally {
      setASupprimer(null);
    }
  }

  // Indique si un lien de la section « Dossiers » est l'élément actif.
  //   - target === null    → entrée « Tous » (active si aucun paramètre)
  //   - target === <uuid>  → un dossier précis
  function estDossierActif(target: string | null): boolean {
    if (pathname !== "/candidatures") return false;
    if (target === null) return !dossierParam;
    return dossierParam === target;
  }

  // Classe CSS appliquée à un lien de dossier (actif vs. inactif), reprend
  // exactement le style des onglets principaux pour rester cohérent.
  function classeLienDossier(actif: boolean) {
    return cn(
      "flex flex-1 items-center gap-2 truncate rounded-md px-3 py-1.5 text-sm transition-colors",
      actif
        ? "bg-sidebar-accent font-medium text-primary"
        : "text-foreground/70 hover:bg-sidebar-accent hover:text-foreground",
    );
  }

  // Contenu commun à la barre latérale (ordinateur) et au menu (téléphone).
  const contenu = (
    <>
      {/* En-tête : nom du projet */}
      <div className="px-6 py-7">
        <Link
          href="/"
          className="font-heading text-2xl font-semibold tracking-tight text-foreground"
        >
          Landed
        </Link>
      </div>

      {/* Onglets principaux ---------------------------------------------- */}
      <nav className="flex flex-col gap-1 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          // L'onglet « Candidatures » reste actif quel que soit le filtre
          // appliqué (cohérent avec « tu es dans la section Candidatures »).
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-sidebar-accent font-medium text-primary"
                  : "text-foreground/70 hover:bg-sidebar-accent hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {t(item.title)}
            </Link>
          );
        })}
      </nav>

      {/* Section « Dossiers » -------------------------------------------- */}
      {/* « max-md:min-h-40 » : la liste garde sa place sur un téléphone tenu à
          l'horizontale (c'est alors tout le menu qui défile). */}
      <div className="mt-6 flex min-h-0 flex-1 flex-col px-3 max-md:min-h-40">
        {/* En-tête de la section + bouton « + Nouveau dossier »
            (en mode création, le bouton se transforme en mini-champ) */}
        <div className="mb-2 flex items-center justify-between px-3">
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t("Dossiers")}
          </span>
          {!creationOuverte && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t("Nouveau dossier")}
              onClick={() => setCreationOuverte(true)}
            >
              <Plus className="size-3.5" />
            </Button>
          )}
        </div>

        {erreurDossier && (
          <p role="alert" className="mb-2 px-3 text-xs text-danger">
            {erreurDossier}
          </p>
        )}

        {creationOuverte && (
          <div className="mb-2 flex items-center gap-1 px-2">
            <Input
              value={nouveauNom}
              onChange={(e) => setNouveauNom(e.target.value)}
              placeholder={t("Nom du dossier")}
              autoFocus
              className="h-8"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  creerDossier();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setCreationOuverte(false);
                  setNouveauNom("");
                }
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("Créer le dossier")}
              onClick={creerDossier}
              disabled={!nouveauNom.trim() || creationEnCours}
            >
              <Check className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("Annuler")}
              onClick={() => {
                setCreationOuverte(false);
                setNouveauNom("");
              }}
            >
              <X className="size-4 text-muted-foreground" />
            </Button>
          </div>
        )}

        {/* Liste : Tous, puis chaque dossier */}
        <ul className="flex flex-col gap-0.5 overflow-y-auto pb-3">
          {/* Entrée « Tous » (inclut aussi les candidatures sans dossier) */}
          <li>
            <Link
              href="/candidatures"
              className={classeLienDossier(estDossierActif(null))}
            >
              <Layers className="size-4" />
              <span className="truncate">{t("Tous")}</span>
            </Link>
          </li>

          {/* Un item par dossier de l'utilisateur */}
          {dossiers.map((dossier) => {
            const actif = estDossierActif(dossier.id);
            const enEdition = editionId === dossier.id;

            return (
              <li
                key={dossier.id}
                className="group/dossier flex items-center gap-1"
              >
                {enEdition ? (
                  // Mode édition : champ + valider/annuler
                  <div className="flex flex-1 items-center gap-1 px-2">
                    <Input
                      value={editionNom}
                      onChange={(e) => setEditionNom(e.target.value)}
                      className="h-8"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          enregistrerEdition();
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          annulerEdition();
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("Valider le nouveau nom")}
                      onClick={enregistrerEdition}
                      disabled={!editionNom.trim()}
                    >
                      <Check className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("Annuler l'édition")}
                      onClick={annulerEdition}
                    >
                      <X className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                ) : (
                  <>
                    {/* Lien vers la vue filtrée sur ce dossier */}
                    <Link
                      href={`/candidatures?dossier=${dossier.id}`}
                      className={classeLienDossier(actif)}
                    >
                      <Folder className="size-4 shrink-0" />
                      <span className="truncate">{dossier.nom}</span>
                    </Link>

                    {/* Menu « … » discret, visible au survol de la ligne
                        (toujours visible quand le menu est ouvert) */}
                    {/* Téléphone : « modal » désactivé, sinon ouvrir ce menu au
                        doigt fermait aussitôt celui de gauche. */}
                    <DropdownMenu modal={!telephone}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("Actions du dossier {nom}", { nom: dossier.nom })}
                          // Pas de survol sur un écran tactile : toujours visible.
                          className="opacity-0 pointer-coarse:opacity-100 group-hover/dossier:opacity-100 aria-expanded:opacity-100 focus-visible:opacity-100"
                        >
                          <MoreHorizontal className="size-4 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => lancerEdition(dossier)}
                        >
                          <Pencil className="size-4" />
                          {t("Renommer")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => setASupprimer(dossier)}
                          className="text-danger focus:text-danger"
                        >
                          <Trash2 className="size-4" />
                          {t("Supprimer")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Pied : email connecté + déconnexion ----------------------------- */}
      <div className="border-t border-sidebar-border p-3">
        {email && (
          <p
            className="truncate px-2 pb-2 text-xs text-muted-foreground"
            title={email}
          >
            {email}
          </p>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={seDeconnecter}
          className="w-full justify-start text-foreground/70 hover:text-foreground"
        >
          <LogOut className="size-4" />
          {t("Se déconnecter")}
        </Button>
      </div>
    </>
  );

  return (
    <>
      {/* Téléphone : barre en haut de l'écran, avec un menu qui s'ouvre à gauche */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-sidebar-border bg-sidebar px-2 md:hidden">
        <Dialog.Root
          open={menuOuvert && telephone}
          onOpenChange={setMenuOuvert}
        >
          <Dialog.Trigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("Ouvrir le menu")}>
              <Menu className="size-5" />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            {/* Toucher à côté ferme le menu. Le réglage par défaut
                (« onInteractOutside ») le fermait aussi en validant la
                suppression d'un dossier. */}
            <Dialog.Overlay
              onClick={() => setMenuOuvert(false)}
              className="fixed inset-0 z-50 bg-black/20 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 md:hidden"
            />
            <Dialog.Content
              aria-describedby={undefined}
              onInteractOutside={(e) => e.preventDefault()}
              // Échap annule d'abord la saisie d'un nom de dossier.
              onEscapeKeyDown={(e) => {
                if (creationOuverte || editionId) e.preventDefault();
              }}
              // Un lien touché ferme le menu.
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a"))
                  setMenuOuvert(false);
              }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-sidebar shadow-lg outline-none duration-150 data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left md:hidden"
            >
              <Dialog.Title className="sr-only">{t("Menu")}</Dialog.Title>
              {contenu}
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("Fermer le menu")}
                  className="absolute top-6 right-3"
                >
                  <X className="size-5 text-muted-foreground" />
                </Button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Link
          href="/"
          className="font-heading text-xl font-semibold tracking-tight text-foreground"
        >
          Landed
        </Link>
        <BoutonLangue className="mr-1 ml-auto" />
      </header>

      {/* Ordinateur : barre latérale fixe à gauche */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        {contenu}
      </aside>

      {/* Confirmation avant suppression d'un dossier --------------------- */}
      <AlertDialog
        open={aSupprimer !== null}
        onOpenChange={(ouvert) => {
          if (!ouvert) setASupprimer(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Supprimer ce dossier ?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {aSupprimer
                ? t("Le dossier « {nom} » sera supprimé. Les candidatures qu'il contient ne seront pas supprimées : elles repasseront simplement « non classées ».", { nom: aSupprimer.nom })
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
    </>
  );
}

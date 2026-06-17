# Landed

**Landed** est une application web de **suivi de candidatures** (stages, alternances, CDI).
Elle permet de centraliser ses candidatures, de suivre leur statut et de garder en tête
les prochaines actions à mener.

Projet personnel, destiné à devenir **open source**.

> ⚠️ Projet en cours de construction. Pour l'instant, seules la mise en page et la
> navigation sont en place (pas encore de vraies fonctionnalités ni de base de données).

## Stack technique

- [Next.js](https://nextjs.org/) (App Router) + TypeScript
- [Tailwind CSS](https://tailwindcss.com/) (v4)
- [shadcn/ui](https://ui.shadcn.com/) pour les composants
- [lucide-react](https://lucide.dev/) pour les icônes

## Prérequis

- [Node.js](https://nodejs.org/) version **LTS** (testé avec la v24).
  La commande `node --version` doit renvoyer un numéro de version.

## Lancer l'application en local

1. Installer les dépendances (à faire une seule fois, ou après un `git pull` qui modifie
   les dépendances) :

   ```bash
   npm install
   ```

2. Démarrer le serveur de développement :

   ```bash
   npm run dev
   ```

3. Ouvrir l'adresse suivante dans le navigateur :

   **http://localhost:3000**

Le serveur recharge automatiquement la page à chaque modification du code.
Pour l'arrêter, faire `Ctrl + C` dans le terminal.

## Structure du projet

```
app/                 Pages de l'application (App Router)
  page.tsx           Page Dashboard (/)
  candidatures/      Page Candidatures (/candidatures)
components/
  ui/                Composants shadcn/ui
  layout/            Mise en page (barre latérale, en-têtes…)
lib/                 Utilitaires et configuration (navigation, helpers)
```

## Licence

À définir (le projet a vocation à être publié en open source).

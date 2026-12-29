// =========================================================================
// Traduction des textes de l'interface
// -------------------------------------------------------------------------
// Le texte français écrit dans le code sert de clé : t("Ajouter une candidature").
// En anglais, on cherche sa traduction dans « en.ts » ; s'il n'y en a pas, le français
// s'affiche. « npm test » signale les traductions manquantes.
//
//   t("Et {n} de plus", { n: 3 })             → texte avec des valeurs
//   t.nombre(3, "{n} ligne", "{n} lignes")    → singulier ou pluriel
//   t.riche("À {heure}", { heure: <b>…</b> }) → idem, avec des éléments affichés
//
// Les valeurs enregistrées en base (statuts, sources…) restent TOUJOURS en français :
// on les traduit seulement au moment de les afficher, avec t(statut).
//
// Dans une page ou une route : lib/i18n/serveur.ts. Dans un composant : useT().
// =========================================================================

import { createElement, Fragment, type ReactNode } from "react";
import { EN } from "./en";
import type { Langue } from "./langues";

type Valeurs = Record<string, string | number>;

export type Traduire = {
  (texte: string, valeurs?: Valeurs): string;
  nombre: (n: number, un: string, plusieurs: string, valeurs?: Valeurs) => string;
  riche: (texte: string, elements: Record<string, ReactNode>) => ReactNode;
  langue: Langue;
};

const TROU = /\{(\w+)\}/;

function creer(langue: Langue): Traduire {
  const chercher = (texte: string) =>
    langue === "en" && Object.hasOwn(EN, texte) ? EN[texte] : texte;
  const t = (texte: string, valeurs?: Valeurs) =>
    valeurs
      ? chercher(texte).replace(new RegExp(TROU, "g"), (trou, nom) =>
          Object.hasOwn(valeurs, nom) ? String(valeurs[nom]) : trou,
        )
      : chercher(texte);
  return Object.assign(t, {
    langue,
    // Zéro : singulier en français, pluriel en anglais.
    nombre: (n: number, un: string, plusieurs: string, valeurs?: Valeurs) =>
      t((langue === "fr" ? n < 2 : n === 1) ? un : plusieurs, { ...valeurs, n }),
    // Découpé sur les trous : un morceau sur deux est le nom d'un élément.
    riche: (texte: string, elements: Record<string, ReactNode>) =>
      chercher(texte)
        .split(TROU)
        .map((morceau, i) =>
          createElement(Fragment, { key: i }, i % 2 ? elements[morceau] : morceau),
        ),
  });
}

// Une seule fonction par langue : elle ne change pas d'un affichage à l'autre.
const FONCTIONS: Record<Langue, Traduire> = { fr: creer("fr"), en: creer("en") };
export const traducteur = (langue: Langue): Traduire => FONCTIONS[langue];

// Marque un texte écrit hors d'un composant (liste, message d'erreur) et traduit plus
// tard par t(…). Ne change rien au texte : sert à vérifier qu'il a sa traduction.
export const aTraduire = <T extends string>(texte: T): T => texte;

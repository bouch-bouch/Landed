// =========================================================================
// Langue de la page demandée, côté serveur
// =========================================================================

import { cookies, headers } from "next/headers";
import {
  COOKIE_LANGUE,
  estLangue,
  langueDuNavigateur,
  type Langue,
} from "./langues";
import { traducteur, type Traduire } from "./traduire";

export async function lireLangue(): Promise<Langue> {
  const choisie = (await cookies()).get(COOKIE_LANGUE)?.value;
  return estLangue(choisie)
    ? choisie
    : langueDuNavigateur((await headers()).get("accept-language"));
}

export async function lireT(): Promise<Traduire> {
  return traducteur(await lireLangue());
}

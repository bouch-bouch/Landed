// =========================================================================
// Heure d'un entretien, dans le fuseau où elle a été donnée
// -------------------------------------------------------------------------
// « 10:00 », ou « 10:00 (heure de Paris), soit 06:00 pour vous » quand
// l'appareil est réglé sur un autre fuseau.
// =========================================================================

import {
  dansFuseau,
  fuseauLocal,
  memeHeure,
  villeFuseau,
} from "@/lib/entretiens/dates";
import type { Entretien } from "@/lib/entretiens/types";

export function HeureEntretien({
  entretien: { debut, fuseau },
}: {
  entretien: Pick<Entretien, "debut" | "fuseau">;
}) {
  const { date, heure } = dansFuseau(debut, fuseau);
  const local = fuseauLocal();
  if (memeHeure(debut, fuseau, local)) return heure;

  const chezVous = dansFuseau(debut, local);
  // Le décalage peut aussi changer le jour.
  const autreJour =
    chezVous.date !== date
      ? ` le ${chezVous.date.slice(8)}/${chezVous.date.slice(5, 7)}`
      : "";
  return (
    <>
      {heure} (heure de {villeFuseau(fuseau)}), soit {chezVous.heure}
      {autreJour} pour vous
    </>
  );
}

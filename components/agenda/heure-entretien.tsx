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
import { dateCourte } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/contexte";
import type { Entretien } from "@/lib/entretiens/types";

export function HeureEntretien({
  entretien: { debut, fuseau },
}: {
  entretien: Pick<Entretien, "debut" | "fuseau">;
}) {
  const t = useT();
  const { date, heure } = dansFuseau(debut, fuseau);
  const local = fuseauLocal();
  if (memeHeure(debut, fuseau, local)) return heure;

  const chezVous = dansFuseau(debut, local);
  // Le décalage peut aussi changer le jour.
  const autreJour =
    chezVous.date !== date
      ? t(" le {date}", { date: dateCourte(chezVous.date, t.langue) })
      : "";
  return t("{heure} (heure de {ville}), soit {heureLocale}{autreJour} pour vous", {
    heure,
    ville: villeFuseau(fuseau),
    heureLocale: chezVous.heure,
     autreJour,
  });
}

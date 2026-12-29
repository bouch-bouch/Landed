// =========================================================================
// Fenêtre d'ajout / de modification d'un entretien
// -------------------------------------------------------------------------
// Utilisée par la page Agenda et par le formulaire de candidature. Dans ce
// dernier cas, elle s'ouvre par-dessus : son enregistrement ne doit pas
// déclencher celui de la candidature (voir « stopPropagation »).
// =========================================================================

"use client";

import { useRef, useState } from "react";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCandidatures } from "@/lib/candidatures/store";
import {
  STATUTS_TERMINES,
  type Candidature,
  type Statut,
} from "@/lib/candidatures/types";
import {
  dansFuseau,
  fuseauLocal,
  momentExact,
  villeFuseau,
} from "@/lib/entretiens/dates";
import { useEntretiens } from "@/lib/entretiens/store";
import {
  DUREES_ENTRETIEN,
  FORMATS_ENTRETIEN,
  LONGUEUR_MAX,
  type Entretien,
  type EntretienSansId,
  type FormatEntretien,
} from "@/lib/entretiens/types";
import { aTraduire } from "@/lib/i18n/traduire";
import { useT } from "@/lib/i18n/contexte";

// Un entretien fait logiquement passer ces candidatures à « Entretien ».
const STATUTS_AVANT_ENTRETIEN: Statut[] = ["À postuler", "Postulé", "Relancé"];

const LIEU: Record<FormatEntretien, { libelle: string; exemple: string }> = {
  Visio: { libelle: aTraduire("Lien de la visio"), exemple: "https://…" },
  Téléphone: {
    libelle: aTraduire("Numéro de téléphone"),
    exemple: aTraduire("Ex : 01 23 45 67 89"),
  },
  "Sur place": {
    libelle: aTraduire("Adresse"),
    exemple: aTraduire("Ex : 12 rue de la Paix, Paris"),
  },
};

const FUSEAU_PARIS = "Europe/Paris";

function dureeLisible(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const reste = minutes % 60;
  return `${Math.floor(minutes / 60)} h${reste ? ` ${reste}` : ""}`;
}

// Champs réellement modifiés, plus ceux d'un essai précédent en échec. L'heure et
// son fuseau vont ensemble.
function champsModifies(
  avant: Entretien,
  apres: EntretienSansId,
  dejaEnvoyes: ReadonlySet<string>,
): Partial<EntretienSansId> {
  const memeMoment =
    Date.parse(avant.debut) === Date.parse(apres.debut) &&
    avant.fuseau === apres.fuseau &&
    !dejaEnvoyes.has("debut");
  return Object.fromEntries(
    Object.entries(apres).filter(([champ, valeur]) =>
      champ === "debut" || champ === "fuseau"
        ? !memeMoment
        : dejaEnvoyes.has(champ) || avant[champ as keyof Entretien] !== valeur,
    ),
  );
}

// Inutile de parler de connexion si l'élément a été supprimé ailleurs.
function messageEchec(erreur: unknown): string {
  const code = (erreur as { code?: string } | null)?.code;
  if (code === "PGRST116")
    return aTraduire(
      "Cet entretien n'existe plus : il a été supprimé ailleurs. Copiez vos notes si besoin, puis fermez cette fenêtre.",
    );
  if (code === "42501" || code === "23503")
    return aTraduire(
      "Cette candidature n'existe plus : elle a été supprimée ailleurs. Copiez vos notes si besoin, puis fermez cette fenêtre.",
    );
  return aTraduire(
    "L'entretien n'a pas été enregistré. Votre saisie est conservée : vérifiez votre connexion et réessayez.",
  );
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entretien: Entretien | null; // null = ajout
  // Candidature imposée, ou null pour la laisser choisir.
  candidature: Candidature | null;
  // Statut affiché dans le formulaire de la candidature, s'il est ouvert derrière
  // (il peut avoir été changé sans être encore enregistré).
  statutAffiche?: Statut;
  // Appelée si le statut de la candidature vient de passer à « Entretien ».
  onStatutChange?: (statut: Statut) => void;
};

export function EntretienDialog(props: Props) {
  // Pas de fermeture pendant un enregistrement : on attend le résultat.
  const [enCours, setEnCours] = useState(false);
  return (
    <Dialog
      open={props.open}
      onOpenChange={(ouvert) => {
        if (!enCours) props.onOpenChange(ouvert);
      }}
    >
      <DialogContent
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg ecran-bas:overflow-y-auto"
        // Mêmes règles que le formulaire de candidature : cliquer à côté ne fait
        // pas perdre la saisie, et le clavier du téléphone ne surgit pas seul.
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          if (!window.matchMedia("(pointer: coarse)").matches) return;
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        {/* Monté à chaque ouverture : la saisie repart toujours de zéro. */}
        <Formulaire {...props} enCours={enCours} setEnCours={setEnCours} />
      </DialogContent>
    </Dialog>
  );
}

function Formulaire({
  entretien,
  candidature: candidatureImposee,
  statutAffiche,
  onOpenChange,
  onStatutChange,
  enCours,
  setEnCours,
}: Props & { enCours: boolean; setEnCours: (enCours: boolean) => void }) {
  const t = useT();
  const { candidatures, modifier: modifierCandidature } = useCandidatures();
  const { ajouter, modifier, supprimer, recharger } = useEntretiens();

  // Le même à chaque essai : pas de doublon si une réponse se perd.
  const [nouvelId] = useState(() => crypto.randomUUID());
  // Champs d'un essai en échec, peut-être reçus malgré tout : renvoyés ensuite.
  const champsDejaEnvoyes = useRef(new Set<string>());

  // Fuseau : celui de l'appareil, ou Paris. Le choix n'apparaît que si les deux
  // diffèrent (ou si l'entretien a été saisi depuis un autre fuseau).
  const [fuseaux] = useState(() =>
    [entretien?.fuseau ?? fuseauLocal(), fuseauLocal(), FUSEAU_PARIS].filter(
      // Un même lieu peut porter deux noms : on compare les villes.
      (fuseau, i, liste) =>
        liste.findIndex((f) => villeFuseau(f) === villeFuseau(fuseau)) === i,
    ),
  );

  const [valeurs, setValeurs] = useState(() => {
    const depart = entretien
      ? dansFuseau(entretien.debut, entretien.fuseau)
      : { date: "", heure: "" };
    return {
      candidatureId: entretien?.candidatureId ?? candidatureImposee?.id ?? "",
      date: depart.date,
      heure: depart.heure,
      fuseau: fuseaux[0],
      dureeMinutes: entretien?.dureeMinutes ?? 60,
      format: entretien?.format ?? ("Visio" as FormatEntretien),
      lieu: entretien?.lieu ?? "",
      interlocuteurs: entretien?.interlocuteurs ?? "",
      notes: entretien?.notes ?? "",
    };
  });
  const [passerEnEntretien, setPasserEnEntretien] = useState(true);
  const [erreurs, setErreurs] = useState<{
    candidatureId?: string;
    date?: string;
    heure?: string;
  }>({});
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  // Entretien enregistré, mais pas le statut : il ne reste qu'à fermer.
  const [termine, setTermine] = useState(false);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);

  const candidature =
    candidatures.find((c) => c.id === valeurs.candidatureId) ??
    candidatureImposee;
  // Proposé à l'ajout seulement : corriger un vieil entretien ne doit rien changer.
  const statutAProposer =
    !entretien &&
    candidature !== null &&
    STATUTS_AVANT_ENTRETIEN.includes(statutAffiche ?? candidature.statut);

  function maj<K extends keyof typeof valeurs>(
    champ: K,
    valeur: (typeof valeurs)[K],
  ) {
    setValeurs((v) => ({ ...v, [champ]: valeur }));
  }

  async function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();
    // Sans cela, la candidature ouverte derrière serait enregistrée aussi.
    evenement.stopPropagation();
    if (enCours || termine) return;
    setErreurAction(null);

    const nouvelles: typeof erreurs = {};
    if (!valeurs.candidatureId)
      nouvelles.candidatureId = t("Choisissez une candidature.");
    if (!valeurs.date) nouvelles.date = t("La date est obligatoire.");
    // Année tapée sur deux chiffres (« 27 ») ou trop longue.
    else if (!/^20\d\d-/.test(valeurs.date))
      nouvelles.date = t("Vérifiez l'année (ex. : 2027).");
    if (!valeurs.heure) nouvelles.heure = t("L'heure est obligatoire.");
    setErreurs(nouvelles);
    if (Object.keys(nouvelles).length > 0) {
      const champ = document.getElementById(
        nouvelles.candidatureId
          ? "entretien-candidature"
          : nouvelles.date
            ? "entretien-date"
            : "entretien-heure",
      );
      champ?.focus();
      // Le message est sous le champ : on amène l'ensemble à l'écran.
      champ?.parentElement?.scrollIntoView({ block: "nearest" });
      return;
    }

    const { date, heure, ...reste } = valeurs;
    const donnees = {
      ...reste,
      debut: momentExact(date, heure, valeurs.fuseau),
      lieu: valeurs.lieu.trim(),
      interlocuteurs: valeurs.interlocuteurs.trim(),
      notes: valeurs.notes.trim(),
    };

    setEnCours(true);
    const champs = entretien
      ? champsModifies(entretien, donnees, champsDejaEnvoyes.current)
      : donnees;
    try {
      if (entretien) await modifier(entretien.id, champs);
      else await ajouter(nouvelId, donnees);
    } catch (e) {
      Object.keys(champs).forEach((c) => champsDejaEnvoyes.current.add(c));
      setErreurAction(t(messageEchec(e)));
      // Supprimé ailleurs : on retire aussi l'entretien de la liste affichée.
      if ((e as { code?: string })?.code === "PGRST116") void recharger();
      setEnCours(false);
      return;
    }
    if (candidature && statutAProposer && passerEnEntretien) {
      try {
        await modifierCandidature(candidature.id, { statut: "Entretien" });
        onStatutChange?.("Entretien");
      } catch (e) {
        console.error("Échec du changement de statut :", e);
        setErreurAction(
          t("L'entretien est bien enregistré, mais le statut de la candidature n'a pas changé. Vous pouvez le modifier dans la candidature."),
        );
        setTermine(true);
        setEnCours(false);
        return;
      }
    }
    setEnCours(false);
    onOpenChange(false);
  }

  async function executerSuppression() {
    if (!entretien) return;
    setErreurAction(null);
    setEnCours(true);
    try {
      await supprimer(entretien.id);
      setEnCours(false);
      onOpenChange(false);
    } catch {
      setErreurAction(
        t("L'entretien n'a pas été supprimé. Vérifiez votre connexion et réessayez."),
      );
      setEnCours(false);
    }
  }

  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4">
        <DialogTitle className="text-lg">
          {entretien ? t("Modifier l'entretien") : t("Ajouter un entretien")}
        </DialogTitle>
        <DialogDescription className="pr-6 wrap-anywhere">
          {candidatureImposee
            ? `${candidatureImposee.entreprise} — ${candidatureImposee.poste}`
            : t("Rattachez l'entretien à l'une de vos candidatures.")}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={soumettre}
        className="flex min-h-0 flex-col ecran-bas:shrink-0"
      >
        <div className="relative grid min-h-0 grid-cols-2 gap-4 overflow-y-auto px-6 py-2 sm:max-h-[60vh] ecran-bas:max-h-none ecran-bas:shrink-0 ecran-bas:overflow-visible">
          {!candidatureImposee && (
            <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="entretien-candidature">{t("Candidature *")}</Label>
              <Select
                value={valeurs.candidatureId}
                onValueChange={(v) => v && maj("candidatureId", v)}
              >
                <SelectTrigger
                  id="entretien-candidature"
                  className="w-full min-w-0"
                  aria-invalid={!!erreurs.candidatureId}
                >
                  <SelectValue placeholder={t("Choisir une candidature")} />
                </SelectTrigger>
                <SelectContent>
                  {candidatures
                    .filter(
                      (c) =>
                        c.id === valeurs.candidatureId ||
                        !(STATUTS_TERMINES as readonly Statut[]).includes(
                          c.statut,
                        ),
                    )
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.entreprise} — {c.poste}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {erreurs.candidatureId && (
                <p className="text-xs text-danger">{erreurs.candidatureId}</p>
              )}
            </div>
          )}

          <div className="flex min-w-0 flex-col gap-1.5 max-[359px]:col-span-2">
            <Label htmlFor="entretien-date">{t("Date *")}</Label>
            <Input
              id="entretien-date"
              type="date"
              value={valeurs.date}
              onChange={(e) => maj("date", e.target.value)}
              aria-invalid={!!erreurs.date}
            />
            {erreurs.date && (
              <p className="text-xs text-danger">{erreurs.date}</p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-1.5 max-[359px]:col-span-2">
            <Label htmlFor="entretien-heure">{t("Heure *")}</Label>
            <Input
              id="entretien-heure"
              type="time"
              value={valeurs.heure}
              onChange={(e) => maj("heure", e.target.value)}
              aria-invalid={!!erreurs.heure}
            />
            {erreurs.heure && (
              <p className="text-xs text-danger">{erreurs.heure}</p>
            )}
          </div>

          {fuseaux.length > 1 && (
            <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="entretien-fuseau">{t("Cette heure est celle de")}</Label>
              <Select
                value={valeurs.fuseau}
                onValueChange={(v) => v && maj("fuseau", v)}
              >
                <SelectTrigger id="entretien-fuseau" className="w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {fuseaux.map((f) => (
                    <SelectItem key={f} value={f}>
                      {villeFuseau(f)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-duree">{t("Durée")}</Label>
            <Select
              value={String(valeurs.dureeMinutes)}
              onValueChange={(v) => v && maj("dureeMinutes", Number(v))}
            >
              <SelectTrigger id="entretien-duree" className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...new Set([...DUREES_ENTRETIEN, valeurs.dureeMinutes])]
                  .sort((a, b) => a - b)
                  .map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {dureeLisible(d)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-format">{t("Format")}</Label>
            <Select
              value={valeurs.format}
              onValueChange={(v) => v && maj("format", v as FormatEntretien)}
            >
              <SelectTrigger id="entretien-format" className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FORMATS_ENTRETIEN.map((f) => (
                  <SelectItem key={f} value={f}>
                    {t(f)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-lieu">{t(LIEU[valeurs.format].libelle)}</Label>
            <Input
              id="entretien-lieu"
              value={valeurs.lieu}
              onChange={(e) => maj("lieu", e.target.value)}
              placeholder={t(LIEU[valeurs.format].exemple)}
              maxLength={LONGUEUR_MAX.lieu}
            />
          </div>

          <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-interlocuteurs">{t("Interlocuteurs")}</Label>
            <Input
              id="entretien-interlocuteurs"
              value={valeurs.interlocuteurs}
              onChange={(e) => maj("interlocuteurs", e.target.value)}
              placeholder={t("Ex : Camille Martin, directrice")}
              maxLength={LONGUEUR_MAX.interlocuteurs}
            />
          </div>

          <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-notes">{t("Notes de préparation")}</Label>
            <Textarea
              id="entretien-notes"
              value={valeurs.notes}
              onChange={(e) => maj("notes", e.target.value)}
              placeholder={t("Points à aborder, questions à poser…")}
              maxLength={LONGUEUR_MAX.notes}
              rows={4}
            />
          </div>

          {statutAProposer && (
            <Label className="col-span-2 flex items-center gap-2 py-1 leading-normal font-normal">
              <Checkbox
                checked={passerEnEntretien}
                onCheckedChange={(v) => setPasserEnEntretien(v === true)}
              />
              {t("Passer la candidature au statut « Entretien »")}
            </Label>
          )}
        </div>

        {erreurAction && (
          <p
            role="alert"
            className="mx-6 my-3 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {erreurAction}
          </p>
        )}

        <DialogFooter className="m-0 mt-2">
          {entretien && (
            <Button
              type="button"
              variant="ghost"
              className="text-danger hover:text-danger sm:mr-auto"
              onClick={() => setConfirmerSuppression(true)}
              disabled={enCours}
            >
              {t("Supprimer")}
            </Button>
          )}
          {termine ? (
            <Button type="button" onClick={() => onOpenChange(false)}>
              {t("Fermer")}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={enCours}
              >
                {t("Annuler")}
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours
                  ? t("Enregistrement…")
                  : entretien
                    ? t("Enregistrer")
                    : t("Ajouter")}
              </Button>
            </>
          )}
        </DialogFooter>
      </form>

      <AlertDialog
        open={confirmerSuppression}
        onOpenChange={setConfirmerSuppression}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Supprimer cet entretien ?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("L'entretien et ses notes de préparation seront définitivement supprimés. La candidature est conservée.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Annuler")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={executerSuppression}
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

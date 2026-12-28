// =========================================================================
// Fenêtre d'ajout / de modification d'un entretien
// -------------------------------------------------------------------------
// Utilisée par la page Agenda et par le formulaire de candidature. Dans ce
// dernier cas, elle s'ouvre par-dessus : son enregistrement ne doit pas
// déclencher celui de la candidature (voir « stopPropagation »).
// =========================================================================

"use client";

import { useState } from "react";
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
  type FormatEntretien,
} from "@/lib/entretiens/types";

// Un entretien fait logiquement passer ces candidatures à « Entretien ».
const STATUTS_AVANT_ENTRETIEN: Statut[] = ["À postuler", "Postulé", "Relancé"];

const LIEU: Record<FormatEntretien, { libelle: string; exemple: string }> = {
  Visio: { libelle: "Lien de la visio", exemple: "https://…" },
  Téléphone: { libelle: "Numéro de téléphone", exemple: "Ex : 01 23 45 67 89" },
  "Sur place": { libelle: "Adresse", exemple: "Ex : 12 rue de la Paix, Paris" },
};

const FUSEAU_PARIS = "Europe/Paris";

function dureeLisible(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const reste = minutes % 60;
  return `${Math.floor(minutes / 60)} h${reste ? ` ${reste}` : ""}`;
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entretien: Entretien | null; // null = ajout
  // Candidature imposée, ou null pour la laisser choisir.
  candidature: Candidature | null;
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
  onOpenChange,
  onStatutChange,
  enCours,
  setEnCours,
}: Props & { enCours: boolean; setEnCours: (enCours: boolean) => void }) {
  const { candidatures, modifier: modifierCandidature } = useCandidatures();
  const { ajouter, modifier, supprimer } = useEntretiens();

  // Fuseau : celui de l'appareil, ou Paris. Le choix n'apparaît que si les deux
  // diffèrent (ou si l'entretien a été saisi depuis un autre fuseau).
  const [fuseaux] = useState(() => [
    ...new Set([entretien?.fuseau ?? fuseauLocal(), fuseauLocal(), FUSEAU_PARIS]),
  ]);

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
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);

  const candidature =
    candidatures.find((c) => c.id === valeurs.candidatureId) ??
    candidatureImposee;
  const statutAProposer =
    candidature !== null &&
    STATUTS_AVANT_ENTRETIEN.includes(candidature.statut);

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
    if (enCours) return;
    setErreurAction(null);

    const nouvelles: typeof erreurs = {};
    if (!valeurs.candidatureId)
      nouvelles.candidatureId = "Choisissez une candidature.";
    if (!valeurs.date) nouvelles.date = "La date est obligatoire.";
    if (!valeurs.heure) nouvelles.heure = "L'heure est obligatoire.";
    setErreurs(nouvelles);
    if (Object.keys(nouvelles).length > 0) {
      if (!nouvelles.candidatureId)
        document
          .getElementById(nouvelles.date ? "entretien-date" : "entretien-heure")
          ?.focus();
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
    try {
      if (entretien) await modifier(entretien.id, donnees);
      else await ajouter(donnees);
    } catch {
      setErreurAction(
        "L'entretien n'a pas été enregistré. Votre saisie est conservée : vérifiez votre connexion et réessayez.",
      );
      setEnCours(false);
      return;
    }
    // L'entretien est enregistré. Un échec du statut ne doit pas faire croire le
    // contraire (et pousser à l'ajouter une seconde fois) : le statut affiché
    // reste simplement l'ancien, modifiable dans la candidature.
    if (candidature && statutAProposer && passerEnEntretien) {
      try {
        await modifierCandidature(candidature.id, { statut: "Entretien" });
        onStatutChange?.("Entretien");
      } catch (e) {
        console.error("Échec du changement de statut :", e);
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
        "L'entretien n'a pas été supprimé. Vérifiez votre connexion et réessayez.",
      );
      setEnCours(false);
    }
  }

  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4">
        <DialogTitle className="text-lg">
          {entretien ? "Modifier l'entretien" : "Ajouter un entretien"}
        </DialogTitle>
        <DialogDescription className="pr-6 wrap-anywhere">
          {candidatureImposee
            ? `${candidatureImposee.entreprise} — ${candidatureImposee.poste}`
            : "Rattachez l'entretien à l'une de vos candidatures."}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={soumettre}
        className="flex min-h-0 flex-col ecran-bas:shrink-0"
      >
        <div className="relative grid min-h-0 grid-cols-2 gap-4 overflow-y-auto px-6 py-2 sm:max-h-[60vh] ecran-bas:max-h-none ecran-bas:shrink-0 ecran-bas:overflow-visible">
          {!candidatureImposee && (
            <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="entretien-candidature">Candidature *</Label>
              <Select
                value={valeurs.candidatureId}
                onValueChange={(v) => v && maj("candidatureId", v)}
              >
                <SelectTrigger
                  id="entretien-candidature"
                  className="w-full min-w-0"
                  aria-invalid={!!erreurs.candidatureId}
                >
                  <SelectValue placeholder="Choisir une candidature" />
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
            <Label htmlFor="entretien-date">Date *</Label>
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
            <Label htmlFor="entretien-heure">Heure *</Label>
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
              <Label htmlFor="entretien-fuseau">Cette heure est celle de</Label>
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
            <Label htmlFor="entretien-duree">Durée</Label>
            <Select
              value={String(valeurs.dureeMinutes)}
              onValueChange={(v) => v && maj("dureeMinutes", Number(v))}
            >
              <SelectTrigger id="entretien-duree" className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DUREES_ENTRETIEN.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {dureeLisible(d)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-format">Format</Label>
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
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-lieu">{LIEU[valeurs.format].libelle}</Label>
            <Input
              id="entretien-lieu"
              value={valeurs.lieu}
              onChange={(e) => maj("lieu", e.target.value)}
              placeholder={LIEU[valeurs.format].exemple}
              maxLength={LONGUEUR_MAX.lieu}
            />
          </div>

          <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-interlocuteurs">Interlocuteurs</Label>
            <Input
              id="entretien-interlocuteurs"
              value={valeurs.interlocuteurs}
              onChange={(e) => maj("interlocuteurs", e.target.value)}
              placeholder="Ex : Camille Martin, directrice"
              maxLength={LONGUEUR_MAX.interlocuteurs}
            />
          </div>

          <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="entretien-notes">Notes de préparation</Label>
            <Textarea
              id="entretien-notes"
              value={valeurs.notes}
              onChange={(e) => maj("notes", e.target.value)}
              placeholder="Points à aborder, questions à poser…"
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
              Passer la candidature au statut « Entretien »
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
              Supprimer
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={enCours}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={enCours}>
            {enCours
              ? "Enregistrement…"
              : entretien
                ? "Enregistrer"
                : "Ajouter"}
          </Button>
        </DialogFooter>
      </form>

      <AlertDialog
        open={confirmerSuppression}
        onOpenChange={setConfirmerSuppression}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cet entretien ?</AlertDialogTitle>
            <AlertDialogDescription>
              L&apos;entretien et ses notes de préparation seront définitivement
              supprimés. La candidature est conservée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={executerSuppression}
              className="bg-danger text-white hover:bg-danger/90"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

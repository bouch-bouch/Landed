// =========================================================================
// Fenêtre « Écrire un message » : un modèle prérempli, à relire et à envoyer
// -------------------------------------------------------------------------
// S'ouvre PAR-DESSUS le formulaire d'une candidature et part de ce qui y est saisi.
// Landed n'envoie rien : on copie le message, ou on l'ouvre dans sa messagerie.
// =========================================================================

"use client";

import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import type { CandidatureSansId } from "@/lib/candidatures/types";
import { ajouterJours } from "@/lib/entretiens/dates";
import { useAujourdhui, useEntretiens } from "@/lib/entretiens/store";
import {
  CLES_MODELES,
  MODELES,
  dernierEntretienPasse,
  destinataires,
  lienMessagerie,
  modeleConseille,
  passagesACompleter,
  redigerMessage,
  type CleModele,
  type Destinataire,
  type Message,
} from "@/lib/messages/modeles";
import { lireSignature, retenirSignature } from "@/lib/messages/signature";

// Modèles après lesquels on attend une réponse : un rappel est proposé.
const AVEC_RAPPEL: Partial<Record<CleModele, string>> = {
  relance: "Relancer à nouveau, ou passer à autre chose",
  remerciement: "Relancer si pas de réponse après l'entretien",
  relanceEntretien: "Relancer à nouveau après l'entretien",
  contact: "Relancer le contact si pas de réponse",
};
const JOURS_RAPPEL = 7;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidatureId: string;
  // Valeurs affichées dans le formulaire, peut-être pas encore enregistrées.
  valeurs: CandidatureSansId;
  // Reporte un rappel (et le statut « Relancé ») dans le formulaire.
  onNoter: (champs: Partial<CandidatureSansId>) => void;
};

export function MessageDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl ecran-bas:overflow-y-auto"
        // Mêmes règles que le formulaire : cliquer à côté ne fait pas perdre la
        // saisie, et le clavier du téléphone ne surgit pas seul.
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        {/* Monté à chaque ouverture : on repart d'un message neuf. */}
        <Redaction {...props} />
      </DialogContent>
    </Dialog>
  );
}

function Redaction({ onOpenChange, candidatureId, valeurs, onNoter }: Props) {
  const { entretiens, maintenant } = useEntretiens();
  const aujourdhui = useAujourdhui();
  const dernierEntretien = dernierEntretienPasse(
    entretiens,
    candidatureId,
    maintenant,
  );

  const contacts = destinataires(valeurs);
  const [cle, setCle] = useState<CleModele>(() =>
    modeleConseille(valeurs.statut, dernierEntretien, maintenant),
  );
  const [rangContact, setRangContact] = useState(0);
  const contact = contacts[rangContact] ?? null;
  const [signature, setSignature] = useState(lireSignature);

  // Messages modifiés à la main, par modèle : changer de modèle puis revenir ne
  // fait rien perdre.
  const [brouillons, setBrouillons] = useState<
    Partial<Record<CleModele, Message>>
  >({});
  const [copie, setCopie] = useState<"objet" | "texte" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [utilise, setUtilise] = useState(false); // Copié ou ouvert
  const [note, setNote] = useState(false); // Rappel reporté

  const rediger = (c: CleModele, vers: Destinataire | null, nom: string) =>
    redigerMessage(c, valeurs, dernierEntretien, vers, nom, aujourdhui);
  const message = brouillons[cle] ?? rediger(cle, contact, signature);
  const aCompleter = passagesACompleter(message);
  const rappel = AVEC_RAPPEL[cle];

  function changerModele(nouveau: CleModele) {
    setCle(nouveau);
    setCopie(null);
    setUtilise(false);
    setNote(false);
  }

  function modifier(champs: Partial<Message>) {
    setBrouillons((b) => ({ ...b, [cle]: { ...message, ...champs } }));
    setCopie(null);
  }

  // Dans un message déjà modifié, seules la première ligne (« Bonjour … ») et la
  // dernière (la signature) suivent, et seulement si elles n'ont pas été réécrites.
  function reporter(vers: Destinataire | null, nom: string) {
    setBrouillons((anciens) =>
      Object.fromEntries(
        Object.entries(anciens).map(([c, brouillon]) => {
          const avant = rediger(c as CleModele, contact, signature).texte.split(
            "\n",
          );
          const apres = rediger(c as CleModele, vers, nom).texte.split("\n");
          const lignes = brouillon.texte.split("\n");
          if (lignes[0] === avant[0]) lignes[0] = apres[0];
          if (lignes.at(-1) === avant.at(-1))
            lignes[lignes.length - 1] = apres[apres.length - 1];
          return [c, { ...brouillon, texte: lignes.join("\n") }];
        }),
      ),
    );
    setCopie(null);
  }

  function changerContact(rang: number) {
    reporter(contacts[rang] ?? null, signature);
    setRangContact(rang);
  }

  function changerSignature(nom: string) {
    reporter(contact, nom);
    setSignature(nom);
    retenirSignature(nom.trim());
  }

  async function copier(quoi: "objet" | "texte") {
    setErreur(null);
    try {
      await navigator.clipboard.writeText(message[quoi]);
      setCopie(quoi);
      if (quoi === "texte") setUtilise(true);
    } catch {
      setErreur(
        "La copie a été bloquée par le navigateur. Sélectionnez le texte et copiez-le à la main.",
      );
    }
  }

  function noter() {
    onNoter({
      prochaineAction: rappel,
      dateProchaineAction: ajouterJours(aujourdhui, JOURS_RAPPEL),
      ...(cle === "relance" &&
        valeurs.statut === "Postulé" && { statut: "Relancé" }),
    });
    setNote(true);
  }

  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4">
        <DialogTitle className="text-lg">Écrire un message</DialogTitle>
        <DialogDescription className="pr-6 wrap-anywhere">
          Un point de départ à adapter. Landed n&apos;envoie rien à votre place.
        </DialogDescription>
      </DialogHeader>

      <div className="relative flex min-h-0 flex-col gap-4 overflow-y-auto px-6 py-2 ecran-bas:shrink-0 ecran-bas:overflow-visible">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="message-modele">Modèle</Label>
          <Select
            value={cle}
            onValueChange={(v) => v && changerModele(v as CleModele)}
          >
            <SelectTrigger id="message-modele" className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CLES_MODELES.map((c) => (
                <SelectItem key={c} value={c}>
                  {MODELES[c].titre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">{MODELES[cle].usage}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {contacts.length > 1 && (
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="message-contact">Destinataire</Label>
              <Select
                value={String(rangContact)}
                onValueChange={(v) => v && changerContact(Number(v))}
              >
                <SelectTrigger id="message-contact" className="w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {contacts.map((c, rang) => (
                    <SelectItem key={rang} value={String(rang)}>
                      {c.nom || c.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="message-signature">Votre prénom et nom</Label>
            <Input
              id="message-signature"
              value={signature}
              onChange={(e) => changerSignature(e.target.value)}
              autoComplete="name"
              maxLength={100}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="message-objet">Objet</Label>
          <div className="flex items-center gap-2">
            <Input
              id="message-objet"
              value={message.objet}
              onChange={(e) => modifier({ objet: e.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Copier l'objet"
              aria-label="Copier l'objet"
              onClick={() => copier("objet")}
            >
              {copie === "objet" ? (
                <Check className="size-4 text-success" />
              ) : (
                <Copy className="size-4 text-muted-foreground" />
              )}
            </Button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="message-texte">Message</Label>
          <Textarea
            id="message-texte"
            value={message.texte}
            onChange={(e) => modifier({ texte: e.target.value })}
            rows={13}
            className="leading-relaxed"
          />
          {aCompleter.length > 0 && (
            <p className="text-xs wrap-anywhere text-[#B45309]">
              À compléter avant l&apos;envoi : {aCompleter.join(", ")}
            </p>
          )}
        </div>

        {/* Une fois le message parti, on propose de noter la suite. */}
        {utilise && rappel && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-accent/50 px-4 py-3 text-sm">
            {note ? (
              <p role="status">
                Reporté dans la candidature. Pensez à l&apos;enregistrer.
              </p>
            ) : (
              <>
                <p>Me rappeler dans {JOURS_RAPPEL} jours sans réponse ?</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={noter}
                >
                  {cle === "relance" && valeurs.statut === "Postulé"
                    ? "Oui, et passer en « Relancé »"
                    : "Oui, noter le rappel"}
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {erreur && (
        <p
          role="alert"
          className="mx-6 my-3 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {erreur}
        </p>
      )}

      <DialogFooter className="m-0 mt-2">
        <Button
          type="button"
          variant="ghost"
          className="sm:mr-auto"
          onClick={() => onOpenChange(false)}
        >
          Fermer
        </Button>
        <Button asChild variant="outline">
          <a
            href={lienMessagerie(contact?.email ?? "", message)}
            onClick={() => setUtilise(true)}
          >
            <Mail className="size-4" />
            Ouvrir ma messagerie
          </a>
        </Button>
        <Button type="button" onClick={() => copier("texte")}>
          {copie === "texte" ? (
            <Check className="size-4" />
          ) : (
            <Copy className="size-4" />
          )}
          {copie === "texte" ? "Copié" : "Copier le message"}
        </Button>
      </DialogFooter>
    </>
  );
}

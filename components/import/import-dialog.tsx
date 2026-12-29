// =========================================================================
// Fenêtre « Importer un tableau » (Excel ou CSV)
// -------------------------------------------------------------------------
//   1. choisir le fichier (lu dans le navigateur, il n'est envoyé nulle part) ;
//   2. vérifier ce que Landed a compris : colonnes, statuts, aperçu ;
//   3. importer : tout est enregistré, ou rien.
//
// Les calculs sont dans lib/candidatures/import.ts.
// =========================================================================

"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, FileSpreadsheet } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatutBadge } from "@/components/candidatures/statut-badge";
import { normaliserTexte } from "@/lib/candidatures/filtres";
import {
  CHAMPS_IMPORT,
  LIBELLES_CHAMPS,
  NB_LIGNES_IMPORT_MAX,
  convertir,
  devinerCorrespondance,
  devinerStatut,
  preparerTableau,
  valeursDeStatut,
  type ChampImport,
  type Correspondance,
  type TableauLu,
} from "@/lib/candidatures/import";
import { useCandidatures } from "@/lib/candidatures/store";
import {
  STATUTS,
  type Candidature,
  type Statut,
} from "@/lib/candidatures/types";
import { useDossiers } from "@/lib/dossiers/store";
import { decoderTexte, lireCsv } from "@/lib/tableur/csv";
import type { Feuille } from "@/lib/tableur/xlsx";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/contexte";
import { dateComplete } from "@/lib/i18n/dates";
import { aTraduire } from "@/lib/i18n/traduire";

const TAILLE_MAX_OCTETS = 10 * 1024 * 1024;
// Au-delà, la colonne choisie n'est sans doute pas un statut.
const NB_STATUTS_MAX = 20;
const NB_APERCU = 3;

const AUCUNE_COLONNE = "__aucune__";
const SANS_DOSSIER = "__sans_dossier__";

// « message » : texte français, traduit à l'affichage avec « valeurs ».
class ErreurFichier extends Error {
  constructor(
    message: string,
    readonly valeurs: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function lireFichier(fichier: File): Promise<Feuille[]> {
  if (fichier.size > TAILLE_MAX_OCTETS)
    throw new ErreurFichier(aTraduire("Ce fichier dépasse 10 Mo."));
  const extension = fichier.name.split(".").pop()?.toLowerCase();
  if (extension === "xls" || extension === "numbers" || extension === "ods")
    throw new ErreurFichier(
      aTraduire(
        "Le format .{extension} n'est pas pris en charge. Enregistrez votre tableau au format .xlsx ou .csv, puis réessayez.",
      ),
      { extension },
    );
  if (extension !== "xlsx" && extension !== "csv" && extension !== "tsv")
    throw new ErreurFichier(
      aTraduire("Choisissez un fichier Excel (.xlsx) ou CSV."),
    );
  const octets = new Uint8Array(await fichier.arrayBuffer());
  if (extension !== "xlsx")
    return [{ nom: fichier.name, lignes: lireCsv(decoderTexte(octets)) }];
  // Chargé seulement quand il sert.
  const { lireXlsx } = await import("@/lib/tableur/xlsx");
  return lireXlsx(octets);
}

type Onglet = { nom: string; tableau: TableauLu };

type Props = { open: boolean; onOpenChange: (open: boolean) => void };

export function ImportDialog({ open, onOpenChange }: Props) {
  // Pas de fermeture pendant l'enregistrement : on attend le résultat.
  const [enCours, setEnCours] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(ouvert) => {
        if (!enCours) onOpenChange(ouvert);
      }}
    >
      <DialogContent
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl ecran-bas:overflow-y-auto"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {/* Monté à chaque ouverture : on repart de zéro. */}
        <Contenu
          fermer={() => onOpenChange(false)}
          enCours={enCours}
          setEnCours={setEnCours}
        />
      </DialogContent>
    </Dialog>
  );
}

function Contenu({
  fermer,
  enCours,
  setEnCours,
}: {
  fermer: () => void;
  enCours: boolean;
  setEnCours: (enCours: boolean) => void;
}) {
  const t = useT();
  const [onglets, setOnglets] = useState<Onglet[]>([]);
  const [choisi, setChoisi] = useState(0);
  const [lecture, setLecture] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [importees, setImportees] = useState<number | null>(null);
  const champFichier = useRef<HTMLInputElement>(null);

  async function choisirFichier(fichier: File | undefined) {
    if (!fichier || lecture) return;
    setErreur(null);
    setLecture(true);
    try {
      const lus = (await lireFichier(fichier)).flatMap(({ nom, lignes }) => {
        const tableau = preparerTableau(lignes, t.langue);
        return tableau ? [{ nom, tableau }] : [];
      });
      if (lus.length === 0)
        throw new ErreurFichier(
          aTraduire("Ce fichier ne contient pas de tableau : il faut une ligne de titres (Entreprise, Poste…), puis une ligne par candidature."),
        );
      // La feuille qui ressemble le plus à une liste de candidatures.
      const scores = lus.map(
        ({ tableau }) =>
          Object.keys(devinerCorrespondance(tableau.titres)).length,
      );
      setChoisi(scores.indexOf(Math.max(...scores)));
      setOnglets(lus);
    } catch (e) {
      setErreur(
        e instanceof ErreurFichier
          ? t(e.message, e.valeurs) : t("Ce fichier n'a pas pu être lu. Il est peut-être abîmé ou protégé par un mot de passe."),
      );
    } finally {
      setLecture(false);
    }
  }

  if (importees !== null)
    return (
      <div className="px-6 py-12 text-center" role="status">
        <CheckCircle2 className="mx-auto size-8 text-success" />
        <DialogTitle className="mt-4 text-lg">
          {t.nombre(
            importees,
            "{n} candidature importée",
            "{n} candidatures importées",
          )}
        </DialogTitle>
        <DialogDescription className="mt-2">
          {t("Elles sont en haut de votre liste. Pensez à noter une prochaine action sur celles qui sont en cours.")}
        </DialogDescription>
        <Button className="mt-6" onClick={fermer}>
          {t("Voir mes candidatures")}
        </Button>
      </div>
    );

  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4">
        <DialogTitle className="text-lg">{t("Importer un tableau")}</DialogTitle>
        <DialogDescription className="pr-6">
          {onglets.length === 0
            ? t("Reprenez vos candidatures depuis Excel ou Google Sheets.")
            : t("Vérifiez ce que Landed a compris, puis importez.")}
        </DialogDescription>
      </DialogHeader>

      {onglets.length === 0 ? (
        <div className="px-6 pb-6">
          <button
            type="button"
            onClick={() => champFichier.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setSurvol(true);
            }}
            onDragLeave={() => setSurvol(false)}
            onDrop={(e) => {
              e.preventDefault();
              setSurvol(false);
              void choisirFichier(e.dataTransfer.files[0]);
            }}
            disabled={lecture}
            className={cn(
              "flex w-full flex-col items-center rounded-lg border border-dashed px-6 py-10 text-center text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
              survol && "border-primary bg-accent/40",
            )}
          >
            <FileSpreadsheet className="size-7 text-muted-foreground" />
            <span className="mt-3 font-medium">
              {lecture
                ? t("Lecture du fichier…")
                : t("Choisir un fichier Excel ou CSV")}
            </span>
            <span className="mt-1 text-muted-foreground">
              {t("ou le déposer ici")}
            </span>
          </button>
          <input
            ref={champFichier}
            type="file"
            accept=".xlsx,.csv,.tsv,.xls,.ods,.numbers"
            className="hidden"
            aria-label={t("Fichier à importer")}
            onChange={(e) => {
              void choisirFichier(e.target.files?.[0]);
              e.target.value = ""; // Permet de rechoisir le même fichier
            }}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            {t("La première ligne doit contenir les titres des colonnes. Depuis Google Sheets : Fichier → Télécharger → Microsoft Excel. Le fichier est lu sur votre appareil ; seules les candidatures importées sont enregistrées.")}
          </p>
          {erreur && <MessageErreur className="mt-4">{erreur}</MessageErreur>}
        </div>
      ) : (
        <>
          {onglets.length > 1 && (
            <div className="flex flex-col gap-1.5 px-6 pb-3">
              <Label htmlFor="import-feuille">{t("Feuille")}</Label>
              <Select
                value={String(choisi)}
                onValueChange={(v) => v && setChoisi(Number(v))}
                disabled={enCours}
              >
                <SelectTrigger id="import-feuille" className="w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {onglets.map(({ nom, tableau }, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {nom} (
                      {t.nombre(tableau.lignes.length, "{n} ligne", "{n} lignes")})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <Verification
            key={choisi}
            tableau={onglets[choisi].tableau}
            enCours={enCours}
            setEnCours={setEnCours}
            onAutreFichier={() => setOnglets([])}
            onTermine={setImportees}
          />
        </>
      )}
    </>
  );
}

function MessageErreur({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      role="alert"
      className={cn(
        "rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger",
        className,
      )}
    >
      {children}
    </p>
  );
}

function Verification({
  tableau,
  enCours,
  setEnCours,
  onAutreFichier,
  onTermine,
}: {
  tableau: TableauLu;
  enCours: boolean;
  setEnCours: (enCours: boolean) => void;
  onAutreFichier: () => void;
  onTermine: (nombre: number) => void;
}) {
  const t = useT();
  const { candidatures: existantes, ajouterPlusieurs } = useCandidatures();
  const { dossiers, ajouter: ajouterDossier } = useDossiers();

  // Identifiants tirés une fois : réessayer ne crée pas de doublon.
  const [ids] = useState(() => tableau.lignes.map(() => crypto.randomUUID()));
  const [correspondance, setCorrespondance] = useState<Correspondance>(() =>
    devinerCorrespondance(tableau.titres),
  );
  const [statutsChoisis, setStatutsChoisis] = useState<Record<string, Statut>>(
    {},
  );
  const [autresEnNotes, setAutresEnNotes] = useState(true);
  const [ignorerPresentes, setIgnorerPresentes] = useState(true);
  const [dossier, setDossier] = useState(SANS_DOSSIER);
  const [erreur, setErreur] = useState<string | null>(null);

  const { titres, lignes } = tableau;
  const statutsDuFichier = valeursDeStatut(tableau, correspondance);
  const tropDeStatuts = statutsDuFichier.length > NB_STATUTS_MAX;
  const tropDeLignes = lignes.length > NB_LIGNES_IMPORT_MAX;

  const { candidatures, sansEntreprise, misesEnNotes } = useMemo(
    () =>
      convertir(tableau, correspondance, statutsChoisis, {
        ids,
        existantes,
        autresColonnesEnNotes: autresEnNotes,
        langue: t.langue,
      }),
    [
      tableau,
      correspondance,
      statutsChoisis,
      ids,
      existantes,
      autresEnNotes,
      t.langue,
    ],
  );
  const nbPresentes = candidatures.filter((c) => c.dejaPresente).length;
  const aImporter = candidatures.filter(
    (c) => !(ignorerPresentes && c.dejaPresente),
  );

  const prises = new Set(Object.values(correspondance));
  const autresColonnes = titres.filter(
    (_, i) => !prises.has(i) && lignes.some((l) => l[i]),
  );
  const colonneEntreprise = correspondance.entreprise !== undefined;

  function choisirColonne(champ: ChampImport, valeur: string) {
    setCorrespondance((c) => {
      const suivante = { ...c };
      if (valeur === AUCUNE_COLONNE) {
        delete suivante[champ];
        return suivante;
      }
      // Une colonne ne sert qu'une fois : l'ancien champ la perd.
      const colonne = Number(valeur);
      for (const autre of CHAMPS_IMPORT)
        if (suivante[autre] === colonne) delete suivante[autre];
      suivante[champ] = colonne;
      return suivante;
    });
  }

  async function importer() {
    setErreur(null);
    setEnCours(true);
    try {
      // Dossiers nommés dans le fichier : on réutilise ceux qui existent.
      const parNom = new Map(
        dossiers.map((d) => [normaliserTexte(d.nom.trim()), d.id]),
      );
      for (const { nomDossier } of aImporter) {
        const nom = normaliserTexte(nomDossier);
        if (nom && !parNom.has(nom))
          parNom.set(nom, (await ajouterDossier(nomDossier)).id);
      }
      await ajouterPlusieurs(
        aImporter.map(
          // eslint-disable-next-line @typescript-eslint/no-unused-vars -- « dejaPresente » n'est pas un champ à enregistrer
          ({ nomDossier, dejaPresente, ...candidature }): Candidature => ({
            ...candidature,
            dossierId:
              correspondance.dossier !== undefined
                ? (parNom.get(normaliserTexte(nomDossier)) ?? null)
                : dossier === SANS_DOSSIER
                  ? null
                  : dossier,
          }),
        ),
      );
      onTermine(aImporter.length);
    } catch (e) {
      console.error("Échec de l'import :", e);
      setErreur(
        t("L'import a échoué et aucune candidature n'a été confirmée. Vérifiez votre connexion et réessayez : il n'y aura pas de doublon."),
      );
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <div className="relative flex min-h-0 flex-col gap-6 overflow-y-auto border-t border-border px-6 py-5 ecran-bas:shrink-0 ecran-bas:overflow-visible">
        <section>
          <h3 className="text-sm font-medium">{t("Colonnes")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("À gauche, le champ de Landed ; à droite, la colonne de votre tableau.")}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {CHAMPS_IMPORT.map((champ) => {
              const colonne = correspondance[champ];
              return (
                <div
                  key={champ}
                  className="flex min-w-0 items-center justify-between gap-3"
                >
                  <Label
                    htmlFor={`import-${champ}`}
                    className={cn(
                      "min-w-0 flex-1 leading-snug font-normal",
                      colonne === undefined && "text-muted-foreground",
                    )}
                  >
                    {t(LIBELLES_CHAMPS[champ])}
                    {champ === "entreprise" && " *"}
                  </Label>
                  <Select
                    value={
                      colonne === undefined ? AUCUNE_COLONNE : String(colonne)
                    }
                    onValueChange={(v) => v && choisirColonne(champ, v)}
                    disabled={enCours}
                  >
                    <SelectTrigger
                      id={`import-${champ}`}
                      className="w-40 min-w-0 shrink-0"
                      aria-invalid={
                        champ === "entreprise" && !colonneEntreprise
                      }
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={AUCUNE_COLONNE}>{t("Aucune")}</SelectItem>
                      {titres.map((titre, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {titre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
        </section>

        {statutsDuFichier.length > 0 && (
          <section>
            <h3 className="text-sm font-medium">{t("Statuts")}</h3>
            {tropDeStatuts ? (
              <p className="mt-1 text-sm text-danger">
                {t(
                  "La colonne choisie contient {n} valeurs différentes : ce n'est sans doute pas un statut. Choisissez-en une autre, ou « Aucune ».",
                  { n: statutsDuFichier.length },
                )}
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {statutsDuFichier.map((valeur, i) => (
                  <div
                    key={valeur}
                    className="flex min-w-0 items-center justify-between gap-3"
                  >
                    <Label
                      htmlFor={`import-statut-${i}`}
                      className="min-w-0 flex-1 leading-snug font-normal wrap-anywhere"
                    >
                      {t("« {valeur} »", { valeur })}
                    </Label>
                    <Select
                      value={
                        statutsChoisis[valeur] ??
                        devinerStatut(valeur) ??
                        "Postulé"
                      }
                      onValueChange={(v) =>
                        v &&
                        setStatutsChoisis((s) => ({
                          ...s,
                          [valeur]: v as Statut,
                        }))
                      }
                      disabled={enCours}
                    >
                      <SelectTrigger
                        id={`import-statut-${i}`}
                        className="w-40 min-w-0 shrink-0"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUTS.map((statut) => (
                          <SelectItem key={statut} value={statut}>
                            {t(statut)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{t("Options")}</h3>
          {correspondance.dossier === undefined && dossiers.length > 0 && (
            <div className="flex min-w-0 items-center justify-between gap-3">
              <Label htmlFor="import-dossier" className="font-normal">
                {t("Ranger dans le dossier")}
              </Label>
              <Select
                value={dossier}
                onValueChange={(v) => v && setDossier(v)}
                disabled={enCours}
              >
                <SelectTrigger
                  id="import-dossier"
                  className="w-40 min-w-0 shrink-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SANS_DOSSIER}>{t("Non classé")}</SelectItem>
                  {dossiers.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {autresColonnes.length > 0 && (
            <Label className="flex items-start gap-2 leading-normal font-normal">
              <Checkbox
                checked={autresEnNotes}
                onCheckedChange={(v) => setAutresEnNotes(v === true)}
                disabled={enCours}
                className="mt-0.5"
              />
              <span className="min-w-0 wrap-anywhere">
                {t("Garder les autres colonnes dans les notes ({colonnes})", {
                  colonnes: autresColonnes.join(", "),
                })}
              </span>
            </Label>
          )}
          {nbPresentes > 0 && (
            <Label className="flex items-start gap-2 leading-normal font-normal">
              <Checkbox
                checked={ignorerPresentes}
                onCheckedChange={(v) => setIgnorerPresentes(v === true)}
                disabled={enCours}
                className="mt-0.5"
              />
              {t.nombre(
                nbPresentes,
                "Ignorer {n} candidature déjà dans Landed (même entreprise, même poste)",
                "Ignorer {n} candidatures déjà dans Landed (même entreprise, même poste)",
              )}
            </Label>
          )}
          {autresColonnes.length === 0 &&
            nbPresentes === 0 &&
            (correspondance.dossier !== undefined || dossiers.length === 0) && (
              <p className="text-sm text-muted-foreground">{t("Rien à régler.")}</p>
            )}
        </section>

        {aImporter.length > 0 && (
          <section>
            <h3 className="text-sm font-medium">{t("Aperçu")}</h3>
            <ul className="mt-2 divide-y divide-border rounded-lg border border-border text-sm">
              {aImporter.slice(0, NB_APERCU).map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 px-3 py-2"
                >
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{c.entreprise}</span>
                    <span className="text-muted-foreground">
                      {" · "}
                      {c.poste}
                      {c.dateCandidature &&
                        ` · ${dateComplete(c.dateCandidature, t.langue)}`}
                    </span>
                  </span>
                  <StatutBadge statut={c.statut} />
                </li>
              ))}
            </ul>
            {aImporter.length > NB_APERCU && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t("et {n} de plus", { n: aImporter.length - NB_APERCU })}
              </p>
            )}
          </section>
        )}

        {colonneEntreprise && (sansEntreprise > 0 || misesEnNotes > 0) && (
          <p className="text-xs text-muted-foreground">
            {sansEntreprise > 0 &&
              `${t.nombre(
                sansEntreprise,
                "{n} ligne sans entreprise sera ignorée.",
                "{n} lignes sans entreprise seront ignorées.",
              )} `}
            {misesEnNotes > 0 &&
              t.nombre(
                misesEnNotes,
                "Dans {n} candidature, une valeur n'a pas été reconnue (date, contrat, lien…) : elle est recopiée dans les notes.",
                "Dans {n} candidatures, une valeur n'a pas été reconnue (date, contrat, lien…) : elle est recopiée dans les notes.",
              )}
          </p>
        )}
      </div>

      {(erreur || tropDeLignes || !colonneEntreprise) && (
        <MessageErreur className="mx-6 my-3">
          {erreur ??
            (tropDeLignes
              ? t("Ce tableau contient {n} lignes. Importez-le en plusieurs fois, {max} lignes au maximum à chaque fois.",
                  { n: lignes.length, max: NB_LIGNES_IMPORT_MAX },
                )
              : t("Indiquez la colonne qui contient le nom des entreprises."))}
        </MessageErreur>
      )}

      <DialogFooter className="m-0">
        <Button
          type="button"
          variant="outline"
          onClick={onAutreFichier}
          disabled={enCours}
        >
          {t("Autre fichier")}
        </Button>
        <Button
          type="button"
          onClick={importer}
          disabled={
            enCours || tropDeLignes || tropDeStatuts || aImporter.length === 0
          }
        >
          {enCours
            ? t("Import en cours…")
            : t.nombre(
                aImporter.length,
                "Importer {n} candidature",
                "Importer {n} candidatures",
              )}
        </Button>
      </DialogFooter>
    </>
  );
}

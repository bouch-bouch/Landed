// =========================================================================
// Email quotidien : entretiens du jour et du lendemain, relances à faire
// -------------------------------------------------------------------------
// HTML volontairement simple (compatible boîtes mail), fidèle à la charte : fond
// crème, texte presque noir, accent orange. Tout texte saisi par l'utilisateur
// passe par « echapperHtml ».
// =========================================================================

import { villeFuseau } from "@/lib/entretiens/dates";
import { lienPourRejoindre, type Entretien } from "@/lib/entretiens/types";
import { dateComplete } from "@/lib/i18n/dates";
import type { Langue } from "@/lib/i18n/langues";
import { traducteur, type Traduire } from "@/lib/i18n/traduire";

export type Relance = {
  entreprise: string;
  poste: string | null;
  prochaine_action: string | null;
  date_prochaine_action: string | null;
};

export type EntretienRappel = Omit<Entretien, "id" | "candidatureId" | "debut"> & {
  entreprise: string;
  poste: string;
  quand: "aujourd'hui" | "demain";
  heure: string; // « 10:00 », dans le fuseau de l'entretien
};

// Échappe le texte saisi par l'utilisateur avant de l'insérer dans du HTML,
// pour éviter qu'un caractère comme « < » ne casse l'affichage de l'email.
function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}



// « Et 3 de plus dans Landed. », ou rien.
const suite = (reste: number, t: Traduire) =>
  reste > 0
    ? `<p style="font-size:14px;color:#444;margin:16px 0 0;">${t("Et {n} de plus dans Landed.", { n: reste })}</p>`
    : "";

const TITRE = `font-family:Georgia,'Times New Roman',serif;font-size:18px;font-weight:600;margin:28px 0 12px;`;

function blocEntretien(e: EntretienRappel, t: Traduire): string {
  const lien = lienPourRejoindre(e);
  const details = [
    `${echapperHtml(e.poste || "—")} · ${echapperHtml(t(e.format))} · ${e.dureeMinutes} min`,
    e.interlocuteurs && t("Avec {noms}", { noms: echapperHtml(e.interlocuteurs) }),
    e.lieu &&
      (lien
        ? `<a href="${echapperHtml(lien)}" style="color:#B45309;font-weight:600;word-break:break-all;">${echapperHtml(lien.startsWith("tel:") ? e.lieu : t("Rejoindre la visio"))}</a>`
        : echapperHtml(e.lieu)),
  ].filter(Boolean);
  const notes = e.notes
    ? `<div style="margin-top:12px;padding-top:12px;border-top:1px solid #EFEDE6;font-size:14px;line-height:1.6;color:#444;white-space:pre-line;">${echapperHtml(e.notes)}</div>`
    : "";
  return `
        <div style="background:#FFFFFF;border:1px solid #EFEDE6;border-left:3px solid #D97706;border-radius:8px;padding:16px;margin:0 0 12px;font-size:14px;line-height:1.6;">
          <div style="font-size:16px;font-weight:600;">${echapperHtml(e.entreprise)}</div>
          <div style="font-weight:600;color:#B45309;">${t("{jour} à {heure} (heure de {ville})", { jour: t(e.quand === "demain" ? "Demain" : "Aujourd'hui"), heure: e.heure, ville: echapperHtml(villeFuseau(e.fuseau)) })}</div>
          <div style="color:#444;">${details.join("<br />")}</div>
          ${notes}
        </div>`;
}

function tableauRelances(
  relances: Relance[],
  compte: number,
  t: Traduire,
): string {
  // Une ligne de tableau par relance : Entreprise — Poste — Date — Action.
  const lignes = relances
    .map((r) => {
      const entreprise = echapperHtml(r.entreprise || "—");
      const poste = echapperHtml(r.poste || "—");
      const date = r.date_prochaine_action
        ? dateComplete(r.date_prochaine_action, t.langue)
        : "—";
      const action = r.prochaine_action
        ? echapperHtml(r.prochaine_action)
        : '<span style="color:#999;">—</span>';
      return `
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;font-weight:600;">${entreprise}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;">${poste}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;white-space:nowrap;">${date}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #EFEDE6;color:#444;">${action}</td>
        </tr>`;
    })
    .join("");
  const entete = [t("Entreprise"), t("Poste"), t("Relance"), t("Action")]
    .map(
      (titre) =>
        `<th style="padding:12px 16px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#777;">${titre}</th>`,
    )
    .join("");
  return `
        <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #EFEDE6;border-radius:8px;overflow:hidden;font-size:14px;">
          <thead><tr style="background:#F4F2EC;text-align:left;">${entete}</tr></thead>
          <tbody>${lignes}</tbody>
        </table>
        ${suite(compte - relances.length, t)}`;
}



// Objet du message. L'entretien passe avant les relances.
export function objetEmail(
  entretiens: EntretienRappel[],
  langue: Langue,
): string {
  const t = traducteur(langue);
  if (entretiens.length === 0)
    return t("Tes relances à faire aujourd'hui — Landed");
  const [premier] = entretiens;
  const autres = entretiens.length - 1;
  // Pas de retour à la ligne dans un objet d'email.
  const entreprise = premier.entreprise.replace(/\s+/g, " ").slice(0, 80);
  const objet = t("Entretien {quand} à {heure} : {entreprise}", {
    quand: t(premier.quand),
    heure: premier.heure,
    entreprise,
  });
  return `${objet}${autres > 0 ? ` (+ ${autres})` : ""} — Landed`;
}

export function construireEmail({
  entretiens,
  nbEntretiens,
  relances,
  nbRelances,
  origine,
  langue,
}: {
  entretiens: EntretienRappel[];
  nbEntretiens: number; // Total, y compris les entretiens non listés
  relances: Relance[];
  nbRelances: number; // Total, y compris les relances non listées
  origine: string; // Adresse du site
  langue: Langue; // Celle de l'utilisateur
}): string {
  const t = traducteur(langue);
  const contenu = [
    entretiens.length > 0 && t.nombre(nbEntretiens, "{n} entretien", "{n} entretiens"),
    nbRelances > 0 && t.nombre(nbRelances, "{n} relance à faire", "{n} relances à faire"),
  ]
    .filter(Boolean)
    .join(t(" et "));
  const lien = `${origine}${entretiens.length > 0 ? "/agenda" : "/candidatures"}`;

  return `
  <!DOCTYPE html>
  <html lang="${langue}">
    <body style="margin:0;padding:0;background:#FAF9F5;">
      <div style="max-width:600px;margin:0 auto;padding:32px 20px;font-family:'Inter',Helvetica,Arial,sans-serif;color:#1A1A1A;">
        <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:600;margin:0 0 8px;">Landed</h1>
        <p style="font-size:15px;line-height:1.6;color:#444;margin:0;">
          ${t("Bonjour")} 👋<br />
          ${t("Tu as {contenu}. Voici le récapitulatif :", { contenu: `<strong>${contenu}</strong>` })}
        </p>
        ${entretiens.length > 0 ? `<h2 style="${TITRE}">${t("Entretiens")}</h2>${entretiens.map((e) => blocEntretien(e, t)).join("")}${suite(nbEntretiens - entretiens.length, t)}` : ""}
        ${nbRelances > 0 ? `<h2 style="${TITRE}">${t("Relances")}</h2>${tableauRelances(relances, nbRelances, t)}` : ""}

        <div style="margin:28px 0 8px;">
          <a href="${lien}" style="display:inline-block;background:#D97706;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:8px;">
            ${t("Ouvrir Landed")}
          </a>
        </div>

        <p style="font-size:12px;color:#999;margin:24px 0 0;line-height:1.5;">
          ${t("Tu reçois cet email car tu as des entretiens proches ou des relances en attente dans Landed.")}
        </p>
      </div>
    </body>
  </html>`;
}

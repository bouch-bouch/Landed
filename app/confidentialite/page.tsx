// =========================================================================
// Page « Confidentialité » (URL « /confidentialite »)
// -------------------------------------------------------------------------
// Page PUBLIQUE, lisible sans être connecté (exigée par Google pour la
// connexion Gmail). Elle décrit ce que fait RÉELLEMENT le code : toute
// évolution qui touche aux données (nouveau service, nouvelle information lue
// ou enregistrée…) doit être reportée ici, avec la date de mise à jour.
// =========================================================================

import type { Metadata } from "next";
import Link from "next/link";

const DATE_MISE_A_JOUR = "28 décembre 2026";
const EMAIL_CONTACT = "alexbct24@gmail.com";

export const metadata: Metadata = {
  title: "Confidentialité — Landed",
  description: "Les données que Landed enregistre, pourquoi, et vos choix.",
};

export default function ConfidentialitePage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12 sm:py-16">
      <Link
        href="/"
        className="font-heading text-xl font-semibold tracking-tight text-foreground"
      >
        Landed
      </Link>

      <h1 className="mt-10 font-heading text-3xl font-semibold tracking-tight text-foreground">
        Confidentialité
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Mise à jour le {DATE_MISE_A_JOUR}
      </p>
      <p className="mt-6 leading-relaxed text-foreground">
        Landed est une application personnelle de suivi de candidatures, éditée
        par Alexandre Bouchet. Cette page explique quelles données elle utilise,
        pourquoi, et comment les supprimer.
      </p>

      <Rubrique titre="Les données enregistrées">
        <Liste>
          <li>
            <strong>Votre compte</strong> : votre adresse email et votre mot de
            passe, géré par Supabase. Landed ne conserve pas votre mot de passe
            en clair.
          </li>
          <li>
            <strong>Vos candidatures et vos dossiers</strong> : ce que vous
            saisissez, par exemple l&apos;entreprise, le poste, le statut, les
            dates, la rémunération, le lien de l&apos;offre et vos notes.
          </li>
          <li>
            <strong>Vos entretiens</strong> : la date, le fuseau horaire, la durée,
            le format, le lien, le numéro ou l&apos;adresse, les interlocuteurs et
            vos notes de préparation. Et, si vous le créez, votre lien
            d&apos;agenda.
          </li>
          <li>
            <strong>Vos contacts</strong> : le nom et l&apos;adresse email des
            personnes que vous ajoutez à une candidature.
          </li>
          <li>
            <strong>Vos CV</strong> : les fichiers que vous envoyez, avec leur
            nom, leur taille et leur format.
          </li>
          <li>
            <strong>Votre connexion Gmail</strong>, si vous l&apos;activez : voir
            ci-dessous.
          </li>
          <li>
            <strong>Le lien de votre IA</strong>, si vous le créez : une empreinte
            qui ne permet pas de le retrouver, l&apos;accès que vous avez choisi, la
            date de dernière utilisation et, pendant 90 jours, l&apos;historique de
            ce que l&apos;IA a ajouté ou modifié.
          </li>
        </Liste>
        <p>
          Si vous importez un tableau, le fichier est lu dans votre navigateur :
          seules les candidatures que vous validez sont enregistrées. Le nom avec
          lequel vous signez vos messages reste dans votre navigateur, jusqu&apos;à
          votre déconnexion.
        </p>
        <p>
          Ces données servent uniquement à faire fonctionner Landed. Chaque
          utilisateur n&apos;accède qu&apos;aux siennes. Landed n&apos;utilise ni
          publicité ni outil de mesure d&apos;audience : ses cookies servent
          seulement à vous garder connecté et à sécuriser la connexion à Gmail.
        </p>
      </Rubrique>

      <Rubrique titre="Gmail">
        <p>
          Connecter Gmail est facultatif. L&apos;accès est en{" "}
          <strong>lecture seule</strong> : Landed ne peut ni envoyer, ni
          modifier, ni supprimer vos emails.
        </p>
        <Liste>
          <li>
            <strong>Pourquoi</strong> : afficher, dans chaque candidature, vos 10
            derniers emails échangés avec ses contacts, et signaler celles dont un
            contact vous a écrit depuis votre dernière consultation.
          </li>
          <li>
            <strong>Ce qui est lu</strong> : votre adresse Gmail et, pour les
            emails échangés avec ces contacts, l&apos;expéditeur, les
            destinataires, l&apos;objet, la date, les libellés (pour distinguer
            reçu et envoyé) et le court extrait fourni par Gmail. Landed ne
            demande ni le texte complet ni les pièces jointes. Pour signaler les
            nouvelles réponses, seuls l&apos;expéditeur et la date des emails sont
            lus.
          </li>
          <li>
            <strong>Quand</strong> : lorsque vous ouvrez une candidature ou
            actualisez ses échanges. Et, pour signaler les nouvelles réponses, à
            l&apos;ouverture de Landed ou quand vous y revenez, au plus une fois
            toutes les 5 minutes par navigateur (une vérification interrompue est
            relancée). Les adresses des contacts concernés sont alors transmises
            à Gmail pour faire la recherche.
          </li>
          <li>
            <strong>Ce qui est enregistré</strong> : votre adresse Gmail et le
            jeton d&apos;accès fourni par Google, chiffré, avec l&apos;état et les
            dates de la connexion, ainsi que la date de votre dernière
            consultation des échanges de chaque candidature. Votre navigateur
            garde aussi, jusqu&apos;à votre déconnexion de Landed, l&apos;heure
            de la dernière vérification et la liste des candidatures à signaler.
            Vos emails ne sont jamais enregistrés.
          </li>
        </Liste>
        <p>
          Les données issues de Gmail ne sont jamais vendues, ni utilisées pour
          de la publicité, ni pour entraîner des modèles d&apos;intelligence
          artificielle. Personne ne les lit, sauf avec votre accord explicite,
          pour des raisons de sécurité ou si la loi l&apos;exige.
        </p>
        <p>
          L&apos;utilisation par Landed des informations reçues des API Google
          respecte le{" "}
          <LienExterne href="https://developers.google.com/terms/api-services-user-data-policy">
            règlement sur les données utilisateur des services API Google
          </LienExterne>
          , y compris les exigences d&apos;utilisation limitée (« Limited Use »).
        </p>
      </Rubrique>

      <Rubrique titre="Les services utilisés">
        <p>Landed s&apos;appuie sur quatre services, et aucun autre :</p>
        <Liste>
          <li>
            <strong>Supabase</strong> : gère les comptes et stocke les données
            et les CV, sur des serveurs situés à Francfort, en Allemagne.
          </li>
          <li>
            <strong>Vercel</strong> : héberge l&apos;application, sur des
            serveurs situés aux États-Unis. Les échanges Gmail y transitent pour
            s&apos;afficher, sans y être enregistrés.
          </li>
          <li>
            <strong>Resend</strong> : envoie les emails de votre compte
            (confirmation, nouveau mot de passe) et les rappels. Il reçoit
            votre adresse email et, pour les rappels, l&apos;entreprise, le poste, la date et
            l&apos;action des relances à faire et, la veille et le jour d&apos;un
            entretien, ce que vous avez saisi à son sujet, notes comprises. Il ne
            reçoit aucune donnée issue de Gmail.
          </li>
          <li>
            <strong>Google</strong> : donne accès à Gmail, uniquement si vous le
            connectez.
          </li>
        </Liste>
      </Rubrique>

      <Rubrique titre="Votre agenda extérieur">
        <p>
          Dans la page Agenda, vous pouvez créer un lien pour afficher vos
          entretiens dans Google Agenda, Apple Calendrier ou Outlook. C&apos;est
          facultatif. L&apos;agenda que vous choisissez reçoit alors
          l&apos;entreprise, le poste, la date, la durée, le format, le lien, le
          numéro ou l&apos;adresse et les interlocuteurs de vos entretiens, mais jamais vos
          notes. Toute personne qui possède ce lien peut voir ces informations :
          gardez-le pour vous. Vous pouvez le désactiver à tout moment dans la même
          page ; il cesse aussitôt de fonctionner.
        </p>
      </Rubrique>

      <Rubrique titre="Votre IA (Claude, ChatGPT…)">
        <p>
          Dans votre Profil, vous pouvez créer un lien pour brancher votre propre
          IA à Landed. C&apos;est facultatif : sans ce lien, aucune IA n&apos;accède
          à vos données, et Landed n&apos;en utilise aucune.
        </p>
        <Liste>
          <li>
            <strong>Ce que l&apos;IA peut lire</strong> : vos candidatures en entier
            (contacts, rémunération et notes compris), vos dossiers et vos
            entretiens, notes de préparation comprises. Jamais vos CV, votre adresse
            email de compte ni votre connexion Gmail.
          </li>
          <li>
            <strong>Ce qu&apos;elle peut faire</strong> : si vous choisissez « Lire
            et compléter », ajouter et modifier des candidatures et des entretiens.
            Elle ne peut rien supprimer.
          </li>
          <li>
            <strong>Où vont ces données</strong> : ce que l&apos;IA lit dans Landed
            est transmis à l&apos;entreprise qui la fournit (par exemple Anthropic
            pour Claude ou OpenAI pour ChatGPT), selon les règles de votre compte
            chez elle.
          </li>
          <li>
            <strong>Vos emails et vos fichiers</strong> : si vous demandez à votre IA
            de les parcourir, elle le fait avec ses propres accès, sans passer par
            Landed. Landed reçoit seulement ce qu&apos;elle y enregistre.
          </li>
        </Liste>
        <p>
          Toute personne qui possède ce lien dispose du même accès : gardez-le pour
          vous. Vous pouvez le désactiver à tout moment dans{" "}
          <strong>Profil → Votre IA</strong> ; il cesse aussitôt de fonctionner.
        </p>
      </Rubrique>

      <Rubrique titre="Déconnecter Gmail">
        <p>
          Dans Landed, ouvrez <strong>Profil → Connexions</strong> et cliquez sur
          « Déconnecter ». L&apos;accès est révoqué chez Google, puis votre
          adresse Gmail et le jeton sont supprimés de Landed. Vous pouvez aussi
          retirer l&apos;accès depuis{" "}
          <LienExterne href="https://myaccount.google.com/permissions">
            votre compte Google
          </LienExterne>
          .
        </p>
      </Rubrique>

      <Rubrique titre="Supprimer vos données">
        <p>
          Vos données sont conservées tant que vous ne les supprimez pas. Vous
          pouvez supprimer vous-même vos candidatures, vos dossiers et vos CV
          dans l&apos;application.
        </p>
        <p>
          Pour tout supprimer, ouvrez{" "}
          <strong>Profil → Supprimer mon compte</strong>. L&apos;accès à Gmail est
          révoqué chez Google, puis vos fichiers CV, vos candidatures, vos
          dossiers, vos entretiens et votre compte sont effacés définitivement. Si Google ne
          répond pas à ce moment-là, la suppression se poursuit et Landed vous
          invite à retirer l&apos;accès depuis votre compte Google.
        </p>
        <p>
          Pour garder une copie de vos candidatures, ouvrez la page Candidatures,
          puis <strong>… → Exporter vers Excel</strong>. Pour obtenir une copie de
          vos autres données ou une correction, ou si la
          suppression ne fonctionne pas, écrivez à <LienEmail /> depuis
          l&apos;adresse de votre compte. Vous recevrez une réponse sous un mois au
          maximum.
        </p>
      </Rubrique>

      <Rubrique titre="Contact">
        <p>
          Pour toute question : <LienEmail />. Si cette page change, la date en
          haut est mise à jour. Si l&apos;utilisation de vos données Gmail
          change, votre accord vous sera d&apos;abord demandé.
        </p>
      </Rubrique>
    </main>
  );
}

// --- Petits éléments de mise en page ---------------------------------------

function Rubrique({
  titre,
  children,
}: {
  titre: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10 space-y-4 leading-relaxed text-foreground">
      <h2 className="font-heading text-xl font-semibold tracking-tight">
        {titre}
      </h2>
      {children}
    </section>
  );
}

function Liste({ children }: { children: React.ReactNode }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-primary">{children}</ul>
  );
}

function LienExterne({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-4"
    >
      {children}
    </a>
  );
}

function LienEmail() {
  return (
    <a
      href={`mailto:${EMAIL_CONTACT}`}
      className="text-primary underline underline-offset-4"
    >
      {EMAIL_CONTACT}
    </a>
  );
}

// =========================================================================
// Page de connexion (URL « /login »)
// -------------------------------------------------------------------------
// « ?compte=supprime » : on arrive ici après la suppression de son compte.
// « ?compte=supprime-gmail » : idem, mais Google n'a pas pu être prévenu.
// =========================================================================

import { AuthForm } from "@/components/auth/auth-form";
import { lireT } from "@/lib/i18n/serveur";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [cle: string]: string | string[] | undefined }>;
}) {
  const { compte } = await searchParams;
  const t = await lireT();

  return (
    <>
      {(compte === "supprime" || compte === "supprime-gmail") && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-success/10 px-4 py-3 text-sm text-success"
        >
          {t("Votre compte et toutes vos données ont été supprimés.")}
        </p>
      )}
      {compte === "supprime-gmail" && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {t(
            "L'accès à Gmail n'a pas pu être révoqué chez Google. Landed ne l'utilisera plus, mais retirez-le depuis",
          )}{" "}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4"
          >
            {t("votre compte Google")}
          </a>
          .
        </p>
      )}
      <AuthForm mode="connexion" />
    </>
  );
}

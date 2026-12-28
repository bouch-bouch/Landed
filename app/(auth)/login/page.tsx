// =========================================================================
// Page de connexion (URL « /login »)
// -------------------------------------------------------------------------
// « ?compte=supprime » : on arrive ici après la suppression de son compte.
// « ?compte=supprime-gmail » : idem, mais Google n'a pas pu être prévenu.
// =========================================================================

import { AuthForm } from "@/components/auth/auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [cle: string]: string | string[] | undefined }>;
}) {
  const { compte } = await searchParams;

  return (
    <>
      {(compte === "supprime" || compte === "supprime-gmail") && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-success/10 px-4 py-3 text-sm text-success"
        >
          Votre compte et toutes vos données ont été supprimés.
        </p>
      )}
      {compte === "supprime-gmail" && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          L&apos;accès à Gmail n&apos;a pas pu être révoqué chez Google. Landed ne
          l&apos;utilisera plus, mais retirez-le depuis{" "}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4"
          >
            votre compte Google
          </a>
          .
        </p>
      )}
      <AuthForm mode="connexion" />
    </>
  );
}

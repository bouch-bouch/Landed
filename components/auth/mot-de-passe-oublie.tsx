// =========================================================================
// Demande d'un lien pour choisir un nouveau mot de passe
// -------------------------------------------------------------------------
// La réponse est la même que le compte existe ou non : on ne révèle pas qui est
// inscrit sur Landed.
// =========================================================================

"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { traduireErreur } from "@/lib/auth/erreurs";
import { creerClientNavigateur } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n/contexte";

export function MotDePasseOublie() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);

  async function demander(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur(null);
    setEnCours(true);
    const { error } = await creerClientNavigateur().auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/nouveau-mot-de-passe` },
    );
    setEnCours(false);
    if (error) setErreur(t(traduireErreur(error.message)));
    else setEnvoye(true);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">
          {t("Mot de passe oublié")}
        </CardTitle>
        {!envoye && (
          <CardDescription>
            {t("Indiquez l'email de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.")}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {envoye ? (
          <div role="status" className="flex flex-col gap-3 text-sm">
            <p>
              {t("Si un compte existe avec l'adresse")}{" "}
              <strong className="font-medium wrap-anywhere">
                {email.trim()}
              </strong>
              {t(", un email vient de lui être envoyé. Ouvrez le lien qu'il contient.")}
            </p>
            <p className="text-muted-foreground">
              {t("Rien reçu après quelques minutes ? Regardez dans les courriers indésirables et vérifiez l'adresse.")}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-1"
              onClick={() => setEnvoye(false)}
            >
              {t("Essayer une autre adresse")}
            </Button>
          </div>
        ) : (
          <form onSubmit={demander} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">{t("Email")}</Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("vous@exemple.com")}
              />
            </div>
            {erreur && (
              <p role="alert" className="text-sm text-danger">
                {erreur}
              </p>
            )}
            <Button type="submit" disabled={enCours} className="mt-1">
              {enCours ? t("Veuillez patienter…") : t("Recevoir le lien")}
            </Button>
          </form>
        )}
        <p className="mt-4 text-center text-sm">
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            {t("Retour à la connexion")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

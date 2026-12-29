// =========================================================================
// Formulaire d'authentification (connexion OU inscription)
// -------------------------------------------------------------------------
// Le même composant gère les deux cas, selon la prop « mode » :
//   - "connexion"   : se connecter avec email + mot de passe.
//   - "inscription" : créer un compte.
//
// En cas de succès de connexion, on redirige vers l'accueil. À l'inscription,
// selon le réglage de Supabase, un email de confirmation peut être requis.
// =========================================================================

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { traduireErreur } from "@/lib/auth/erreurs";
import { creerClientNavigateur } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n/contexte";

type Mode = "connexion" | "inscription";

export function AuthForm({ mode }: { mode: Mode }) {
  const t = useT();
  const router = useRouter();
  const estInscription = mode === "inscription";

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Message d'information (ex : « vérifie ton email ») après une inscription.
  const [message, setMessage] = useState<string | null>(null);

  async function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur(null);
    setMessage(null);
    setChargement(true);

    const supabase = creerClientNavigateur();

    if (estInscription) {
      // --- Création de compte ---
      const { data, error } = await supabase.auth.signUp({
        email,
        password: motDePasse,
      });

      if (error) {
        setErreur(t(traduireErreur(error.message)));
        setChargement(false);
        return;
      }

      // Si une session est créée immédiatement, l'utilisateur est connecté.
      if (data.session) {
        router.push("/");
        router.refresh();
        return;
      }

      // Sinon, Supabase demande une confirmation par email.
      setMessage(
        t("Compte créé ! Vérifiez votre boîte mail pour confirmer votre adresse, puis connectez-vous."),
      );
      setChargement(false);
    } else {
      // --- Connexion ---
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: motDePasse,
      });

      if (error) {
        setErreur(t(traduireErreur(error.message)));
        setChargement(false);
        return;
      }

      router.push("/");
      router.refresh();
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">
          {estInscription ? t("Créer un compte") : t("Connexion")}
        </CardTitle>
        <CardDescription>
          {estInscription
            ? t("Renseignez un email et un mot de passe pour commencer.")
            : t("Connectez-vous pour accéder à vos candidatures.")}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={soumettre} className="flex flex-col gap-4">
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

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="motDePasse">{t("Mot de passe")}</Label>
              {!estInscription && (
                <Link
                  href="/mot-de-passe-oublie"
                  className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  {t("Mot de passe oublié ?")}
                </Link>
              )}
            </div>
            <Input
              id="motDePasse"
              type="password"
              required
              minLength={6}
              autoComplete={estInscription ? "new-password" : "current-password"}
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              placeholder={t("Au moins 6 caractères")}
            />
          </div>

          {/* Message d'erreur éventuel */}
          {erreur && <p className="text-sm text-danger">{erreur}</p>}

          {/* Message d'information éventuel (inscription) */}
          {message && <p className="text-sm text-success">{message}</p>}

          <Button type="submit" disabled={chargement} className="mt-1">
            {chargement
              ? t("Veuillez patienter…")
              : estInscription
                ? t("Créer mon compte")
                : t("Se connecter")}
          </Button>
        </form>

        {/* Lien vers l'autre page */}
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {estInscription ? (
            <>
              {t("Déjà un compte ?")}{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                {t("Se connecter")}
              </Link>
            </>
          ) : (
            <>
              {t("Pas encore de compte ?")}{" "}
              <Link href="/signup" className="font-medium text-primary hover:underline">
                {t("Créer un compte")}
              </Link>
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}

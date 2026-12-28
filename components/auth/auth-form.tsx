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
import { creerClientNavigateur } from "@/lib/supabase/client";

type Mode = "connexion" | "inscription";

export function AuthForm({ mode }: { mode: Mode }) {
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
        setErreur(traduireErreur(error.message));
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
        "Compte créé ! Vérifiez votre boîte mail pour confirmer votre adresse, puis connectez-vous.",
      );
      setChargement(false);
    } else {
      // --- Connexion ---
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: motDePasse,
      });

      if (error) {
        setErreur(traduireErreur(error.message));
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
          {estInscription ? "Créer un compte" : "Connexion"}
        </CardTitle>
        <CardDescription>
          {estInscription
            ? "Renseignez un email et un mot de passe pour commencer."
            : "Connectez-vous pour accéder à vos candidatures."}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={soumettre} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motDePasse">Mot de passe</Label>
            <Input
              id="motDePasse"
              type="password"
              required
              minLength={6}
              autoComplete={estInscription ? "new-password" : "current-password"}
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              placeholder="Au moins 6 caractères"
            />
          </div>

          {/* Message d'erreur éventuel */}
          {erreur && <p className="text-sm text-danger">{erreur}</p>}

          {/* Message d'information éventuel (inscription) */}
          {message && <p className="text-sm text-success">{message}</p>}

          <Button type="submit" disabled={chargement} className="mt-1">
            {chargement
              ? "Veuillez patienter…"
              : estInscription
                ? "Créer mon compte"
                : "Se connecter"}
          </Button>
        </form>

        {/* Lien vers l'autre page */}
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {estInscription ? (
            <>
              Déjà un compte ?{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Se connecter
              </Link>
            </>
          ) : (
            <>
              Pas encore de compte ?{" "}
              <Link href="/signup" className="font-medium text-primary hover:underline">
                Créer un compte
              </Link>
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}

// Traduit en français quelques messages d'erreur courants de Supabase.
function traduireErreur(messageAnglais: string): string {
  if (messageAnglais.includes("Invalid login credentials")) {
    return "Email ou mot de passe incorrect.";
  }
  if (messageAnglais.includes("User already registered")) {
    return "Un compte existe déjà avec cet email.";
  }
  if (messageAnglais.includes("Password should be at least")) {
    return "Le mot de passe doit contenir au moins 6 caractères.";
  }
  if (messageAnglais.includes("Email not confirmed")) {
    return "Votre email n'est pas encore confirmé. Vérifiez votre boîte mail.";
  }
  if (messageAnglais.includes("Signups not allowed")) {
    return "Les inscriptions sont fermées sur ce site.";
  }
  if (messageAnglais.includes("rate limit")) {
    return "Trop d'essais rapprochés. Réessayez dans une heure.";
  }
  if (/address .*not authorized/i.test(messageAnglais)) {
    return "L'email de confirmation ne peut pas être envoyé à cette adresse.";
  }
  // Par défaut, on renvoie le message d'origine.
  return messageAnglais;
}

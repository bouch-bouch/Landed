// =========================================================================
// Choix d'un nouveau mot de passe, après avoir ouvert le lien reçu par email
// -------------------------------------------------------------------------
// Le lien ne sert qu'une fois. Il est donc vérifié à l'envoi du formulaire et non à
// l'ouverture de la page : certaines messageries (écoles, entreprises) ouvrent les
// liens pour les contrôler, ce qui le rendrait inutilisable.
//
// Règle de sécurité : on ne change le mot de passe que si CE lien a été accepté.
// Être déjà connecté ne suffit pas, le compte ouvert pourrait être un autre.
// =========================================================================

"use client";

import { useEffect, useRef, useState } from "react";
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

type Props = {
  jeton: string | null; // Lien de Landed (« token_hash »)
  avecCode: boolean; // Lien de Supabase par défaut (« code »)
};

export function NouveauMotDePasse({ jeton, avecCode }: Props) {
  const t = useT();
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [lienRefuse, setLienRefuse] = useState(!jeton && !avecCode);
  // Lien accepté : un nouvel essai ne le revérifie pas, il ne sert qu'une fois.
  const lienAccepte = useRef(false);

  // Lien « code » : la bibliothèque de Supabase le vérifie elle-même au chargement,
  // puis annonce « PASSWORD_RECOVERY » s'il est bon.
  useEffect(() => {
    if (jeton || !avecCode) return;
    const { auth } = creerClientNavigateur();
    const {
      data: { subscription },
    } = auth.onAuthStateChange((evenement) => {
      if (evenement === "PASSWORD_RECOVERY") lienAccepte.current = true;
    });
    let attente: ReturnType<typeof setTimeout> | undefined;
    let quittee = false;
    void auth.initialize().then(() => {
      if (quittee) return;
      // L'annonce suit de peu la fin de la vérification.
      attente = setTimeout(() => {
        if (!lienAccepte.current) setLienRefuse(true);
      }, 500);
    });
    return () => {
      quittee = true;
      clearTimeout(attente);
      subscription.unsubscribe();
    };
  }, [jeton, avecCode]);

  async function enregistrer(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur(null);
    if (motDePasse !== confirmation) {
      setErreur(t("Les deux mots de passe sont différents."));
      return;
    }
    setEnCours(true);
    const { auth } = creerClientNavigateur();

    if (!lienAccepte.current && jeton) {
      const { error } = await auth.verifyOtp({
        type: "recovery",
        token_hash: jeton,
      });
      if (error) {
        setEnCours(false);
        // Une coupure du réseau ne veut pas dire que le lien est mauvais.
        if (error.status && error.status < 500 && error.status !== 429)
          setLienRefuse(true);
        else setErreur(t(traduireErreur(error.message)));
        return;
      }
      lienAccepte.current = true;
    }
    if (!lienAccepte.current) {
      setEnCours(false);
      setErreur(
        t("Le lien est en cours de vérification. Réessayez dans un instant."),
      );
      return;
    }

    const { error } = await auth.updateUser({ password: motDePasse });
    if (error) {
      setEnCours(false);
      setErreur(t(traduireErreur(error.message)));
      return;
    }
    // Déconnecte les autres appareils : quelqu'un d'autre a pu connaître l'ancien mot
    // de passe. En cas d'échec, le nouveau est tout de même en place.
    await auth.signOut({ scope: "others" });
    // Vrai changement de page : rien d'un autre compte ne reste en mémoire.
    window.location.replace("/");
  }

  if (lienRefuse)
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl">
            {t("Ce lien ne fonctionne plus")}
          </CardTitle>
          <CardDescription>
            {t("Il a expiré ou a déjà servi. Seul le lien du dernier email reçu est valable.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Button asChild>
            <Link href="/mot-de-passe-oublie">{t("Demander un nouveau lien")}</Link>
          </Button>
          <p className="text-center text-sm">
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">
          {t("Nouveau mot de passe")}
        </CardTitle>
        <CardDescription>
          {t("Une fois enregistré, vous serez connecté ici et déconnecté de vos autres appareils.")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enregistrer} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motDePasse">{t("Nouveau mot de passe")}</Label>
            <Input
              id="motDePasse"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              placeholder={t("Au moins 6 caractères")}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmation">{t("Le même, une seconde fois")}</Label>
            <Input
              id="confirmation"
              type="password"
              required
              autoComplete="new-password"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </div>
          {erreur && (
            <p role="alert" className="text-sm text-danger">
              {erreur}
            </p>
          )}
          <Button type="submit" disabled={enCours} className="mt-1">
            {enCours ? t("Veuillez patienter…") : t("Enregistrer")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

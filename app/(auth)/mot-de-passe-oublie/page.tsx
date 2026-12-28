// =========================================================================
// Page « Mot de passe oublié » (URL « /mot-de-passe-oublie »)
// =========================================================================

import type { Metadata } from "next";
import { MotDePasseOublie } from "@/components/auth/mot-de-passe-oublie";

export const metadata: Metadata = { title: "Mot de passe oublié — Landed" };

export default function MotDePasseOubliePage() {
  return <MotDePasseOublie />;
}

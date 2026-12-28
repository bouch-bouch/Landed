// =========================================================================
// Page Agenda (URL « /agenda ») : entretiens et relances à venir
// =========================================================================

import { redirect } from "next/navigation";
import { AgendaView } from "@/components/agenda/agenda-view";
import { creerClientServeur } from "@/lib/supabase/server";

export default async function AgendaPage() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <AgendaView userId={user.id} />;
}

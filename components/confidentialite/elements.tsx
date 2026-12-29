// =========================================================================
// Mise en page commune aux deux versions de la page « Confidentialité »
// =========================================================================

const EMAIL_CONTACT = "alexbct24@gmail.com";

export function Titre({ titre, date }: { titre: string; date: string }) {
  return (
    <>
      <h1 className="mt-10 font-heading text-3xl font-semibold tracking-tight text-foreground">
        {titre}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">{date}</p>
    </>
  );
}

export function Rubrique({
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

export function Liste({ children }: { children: React.ReactNode }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-primary">{children}</ul>
  );
}

export function LienExterne({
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

export function LienEmail() {
  return (
    <a
      href={`mailto:${EMAIL_CONTACT}`}
      className="text-primary underline underline-offset-4"
    >
      {EMAIL_CONTACT}
    </a>
  );
}

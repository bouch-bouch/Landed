// =========================================================================
// PageHeader — en-tête réutilisable en haut de chaque page
// -------------------------------------------------------------------------
// Affiche un titre (en serif) et, en option, une courte description et une
// zone d'actions à droite (par exemple un bouton).
// =========================================================================

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 wrap-anywhere">
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>

      {/* Zone d'actions (boutons, etc.), alignée à droite du titre */}
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

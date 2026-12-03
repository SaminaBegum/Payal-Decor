import { ManagerShell } from "@/components/erp/ManagerShell";

type ManagerPlaceholderProps = {
  title: string;
  description: string;
};

export function ManagerPlaceholder({
  title,
  description,
}: ManagerPlaceholderProps) {
  return (
    <ManagerShell title={title}>
      <div className="rounded-xl border border-border bg-card p-8">
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <p className="mt-5 text-sm font-medium text-muted-foreground">
          Module setup in progress.
        </p>
      </div>
    </ManagerShell>
  );
}

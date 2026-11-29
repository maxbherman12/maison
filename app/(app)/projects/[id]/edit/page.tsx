import { ProjectForm } from '@/components/features/projects/ProjectForm';
import { FlowPanel } from '@/components/layout/FlowPanel';
import { buildBillableItems, totalCents } from '@/lib/domain/billing';
import { isUuid } from '@/lib/domain/ids';
import { invoiceBalance } from '@/lib/domain/standing';
import { loadProject } from '../load-project';

export default async function EditProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  /** `invoice` returns there after saving, e.g. from "Add one" on an invoice. */
  searchParams: Promise<{ invoice?: string }>;
}) {
  const { project, services } = await loadProject(params);
  const [{ invoice }, invoices] = await Promise.all([
    searchParams,
    services.invoices.list(project.id),
  ]);
  // What archiving would leave behind, so the form can ask first.
  const balance = {
    outstandingCents: totalCents(buildBillableItems(project)),
    ...invoiceBalance(invoices),
  };

  // A typed id, not a free-form path, so the return stays inside this project.
  // An invoice id from another project just renders that page's not-found.
  const fromInvoice = typeof invoice === 'string' && isUuid(invoice);
  const closeHref = fromInvoice
    ? `/projects/${project.id}/invoices/${invoice}`
    : `/projects/${project.id}`;

  return (
    <FlowPanel title="Edit project" closeHref={closeHref}>
      <ProjectForm
        project={project}
        balance={balance}
        closeHref={closeHref}
        focusEmail={fromInvoice}
      />
    </FlowPanel>
  );
}

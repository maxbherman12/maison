import { csvDate, toCsv } from '@/lib/domain/csv';
import { formatInvoiceNumber } from '@/lib/domain/invoices';
import { centsToInput } from '@/lib/domain/money';
import { getServices } from '@/lib/services';

/** Every invoice as CSV, for the designer's accountant. */
export async function GET() {
  const { invoices } = await getServices();
  const rows = await invoices.exportRows();

  const csv = toCsv([
    ['Invoice', 'Client', 'Project', 'Issued', 'Sent', 'Due', 'Paid', 'Total', 'Fees', 'Product profit'],
    ...rows.map((row) => [
      formatInvoiceNumber(row.number),
      row.client,
      row.project,
      csvDate(row.createdAt),
      csvDate(row.sentAt),
      csvDate(row.dueAt),
      csvDate(row.paidAt),
      centsToInput(row.totalCents),
      centsToInput(row.feesCents),
      centsToInput(row.productProfitCents),
    ]),
  ]);

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="invoices-${csvDate(new Date())}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

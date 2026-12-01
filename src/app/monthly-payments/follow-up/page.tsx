import { requireUser } from '@/lib/auth/dal';
import { readMonthlyPaymentsDashboard, readPropertyUnitsTable } from '@/lib/monthly-payments';
import { RentCollectionsDashboard } from '@/components/monthly-payments/rent-collections-dashboard';
import { managementAlertConfig } from '@/lib/rent-management-alerts';

export default async function RentCollectionsPage({ searchParams }: { searchParams: Promise<{ period?: string; building?: string; filter?: string; unitId?: string; receiptId?: string }> }) {
  await requireUser();
  const params = await searchParams;
  // Start the selected building alongside the dashboard, rather than waiting
  // for hydration to begin a second authenticated data waterfall.
  const [dashboard, initialTable] = await Promise.all([
    readMonthlyPaymentsDashboard(),
    params.building && /^[0-9a-f-]{36}$/i.test(params.building)
      ? readPropertyUnitsTable(params.building, params.period, { receiptId: params.receiptId }) : Promise.resolve(null),
  ]);
  const manager = managementAlertConfig(process.env);
  return <RentCollectionsDashboard dashboard={dashboard} initialTable={initialTable} initialPeriod={params.period} initialBuilding={params.building} initialFilter={params.filter} initialUnitId={params.unitId} initialReceiptId={params.receiptId} managerRecipientSuffix={manager?.recipient.slice(-4)} />;
}

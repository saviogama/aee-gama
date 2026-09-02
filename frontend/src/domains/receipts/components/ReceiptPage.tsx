import { Link, useParams } from 'react-router';
import { useReceipt, useReceiptPdfDownload } from '../hooks/use-receipt';
import { ReceiptView } from './ReceiptView';

export function ReceiptPage() {
  const { receiptId = '' } = useParams();
  const receipt = useReceipt(receiptId);
  const download = useReceiptPdfDownload(
    receiptId,
    receipt.data?.receiptNumber ?? '',
  );

  if (receipt.isLoading) {
    return <p role="status">Carregando recibo…</p>;
  }

  if (receipt.isError || !receipt.data) {
    return (
      <div role="alert" className="space-y-3">
        <p>Não foi possível encontrar este recibo.</p>
        <Link className="underline" to="/admin/monthly-charges">
          Voltar para cobranças
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <Link
        className="receipt-back-link text-sm text-slate-500 underline"
        to="/admin/monthly-charges"
      >
        ← Voltar para cobranças
      </Link>
      <ReceiptView
        receipt={receipt.data}
        downloading={download.isPending}
        progress={download.progress}
        downloadError={Boolean(download.error)}
        onDownload={() => download.mutate()}
      />
    </div>
  );
}

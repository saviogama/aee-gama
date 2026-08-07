import { Link, useParams } from 'react-router';
import { formatDate, formatMoney, formatMonth } from '@/shared/utils/month';
import {
  isPublicUnavailable,
  usePublicReceipt,
} from '../hooks/use-public-history';
import { PublicReceiptDownloadButton } from './PublicReceiptDownloadButton';
import { PublicUnavailable } from './PublicChildHistoryPage';

export function PublicReceiptPage() {
  const { publicToken = '', receiptId = '' } = useParams();
  const receipt = usePublicReceipt(publicToken, receiptId);

  if (!publicToken || !receiptId) return <PublicUnavailable />;
  if (receipt.isPending) return <p role="status">Carregando recibo…</p>;
  if (receipt.isError) {
    if (isPublicUnavailable(receipt.error)) return <PublicUnavailable />;
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center space-y-4 px-4 py-8">
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
        >
          <p>Não foi possível carregar este recibo agora.</p>
          <button
            type="button"
            className="secondary-button mt-3"
            onClick={() => void receipt.refetch()}
          >
            Tentar novamente
          </button>
        </div>
      </main>
    );
  }
  if (!receipt.data) return <PublicUnavailable />;

  const data = receipt.data;
  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <Link
        className="receipt-back-link text-sm text-slate-600 underline"
        to={`/p/${encodeURIComponent(publicToken)}`}
      >
        ← Voltar para o histórico
      </Link>
      <article className="receipt-page mx-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="flex flex-col gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-500">
              Recibo
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-slate-950">
              {data.professional.name}
            </h1>
            {data.professional.registration && (
              <p className="mt-1 text-sm text-slate-600">
                Registro: {data.professional.registration}
              </p>
            )}
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Identificador do recibo
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-950">
              {data.receiptNumber}
            </p>
          </div>
        </header>

        <section
          className="mt-8 grid gap-4 sm:grid-cols-2"
          aria-label="Dados do recibo"
        >
          <ReceiptField label="Criança" value={data.childName} />
          <ReceiptField label="Responsável" value={data.guardianName} />
          <ReceiptField
            label="Mês de referência"
            value={formatMonth(data.referenceMonth)}
          />
          <ReceiptField
            label="Sessões efetivas"
            value={String(data.effectiveSessions)}
          />
          <ReceiptField label="Serviço" value={data.serviceDescription} />
          <ReceiptField label="Valor" value={formatMoney(data.amount)} />
          <ReceiptField
            label="Data do pagamento"
            value={formatDate(data.paidOn)}
          />
        </section>

        <section className="mt-8 border-t border-slate-200 pt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Assinatura
          </h2>
          <div className="mt-4 flex min-h-24 items-end border-b border-slate-300 pb-3">
            {data.signatureImageUrl ? (
              <img
                className="max-h-20 max-w-full object-contain"
                src={data.signatureImageUrl}
                alt={`Assinatura de ${data.professional.name}`}
              />
            ) : (
              <span className="font-serif text-2xl italic text-slate-800">
                {data.professional.name}
              </span>
            )}
          </div>
        </section>

        <div className="receipt-actions mt-8 border-t border-slate-200 pt-6">
          <PublicReceiptDownloadButton
            publicToken={publicToken}
            receiptId={receiptId}
            receiptNumber={data.receiptNumber}
          />
        </div>
      </article>
    </main>
  );
}

function ReceiptField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-950">{value}</p>
    </div>
  );
}

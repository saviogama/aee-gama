import { formatDate, formatMoney, formatMonth } from '@/shared/utils/month';
import type { Receipt } from '../types/receipt';

type Props = {
  receipt: Receipt;
  downloading: boolean;
  progress: number | null;
  downloadError: boolean;
  onDownload: () => void;
};

export function ReceiptView({
  receipt,
  downloading,
  progress,
  downloadError,
  onDownload,
}: Props) {
  return (
    <article className="receipt-page receipt-print-area mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
      <header className="flex flex-col gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-slate-500">
            Recibo
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">
            {receipt.professional.name}
          </h1>
          {receipt.professional.registration && (
            <p className="mt-1 text-sm text-slate-600">
              Registro: {receipt.professional.registration}
            </p>
          )}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Identificador do recibo
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-950">
            {receipt.receiptNumber}
          </p>
        </div>
      </header>

      <section
        className="mt-8 grid gap-4 sm:grid-cols-2"
        aria-label="Dados do recibo"
      >
        <ReceiptField label="Criança" value={receipt.childName} />
        <ReceiptField label="Responsável" value={receipt.guardianName} />
        <ReceiptField
          label="Mês de referência"
          value={formatMonth(receipt.referenceMonth)}
        />
        <ReceiptField
          label="Sessões efetivas"
          value={String(receipt.effectiveSessions)}
        />
        <ReceiptField label="Serviço" value={receipt.serviceDescription} />
        <ReceiptField label="Valor" value={formatMoney(receipt.amount)} />
        <ReceiptField
          label="Data do pagamento"
          value={formatDate(receipt.paidOn)}
        />
      </section>

      <section className="mt-8 border-t border-slate-200 pt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Assinatura
        </h2>
        <div className="mt-4 flex min-h-24 items-end border-b border-slate-300 pb-3">
          {receipt.signatureImageUrl ? (
            <img
              className="max-h-20 max-w-full object-contain"
              src={receipt.signatureImageUrl}
              alt={`Assinatura de ${receipt.professional.name}`}
            />
          ) : (
            <span className="font-serif text-2xl italic text-slate-800">
              {receipt.professional.name}
            </span>
          )}
        </div>
      </section>

      <div className="receipt-actions mt-8 border-t border-slate-200 pt-6">
        <button
          type="button"
          className="primary-button sm:w-auto"
          onClick={onDownload}
          disabled={downloading}
        >
          {downloading ? 'Baixando PDF…' : 'Baixar recibo em PDF'}
        </button>
        {downloading && (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 text-sm text-slate-600"
          >
            {progress === null
              ? 'Download em andamento…'
              : `Download em andamento: ${progress}%`}
          </p>
        )}
        {downloadError && (
          <p role="alert" className="status-error">
            Não foi possível baixar o PDF. Tente novamente.
          </p>
        )}
      </div>
    </article>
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

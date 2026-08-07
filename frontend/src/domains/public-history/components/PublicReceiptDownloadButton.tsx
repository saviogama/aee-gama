import { usePublicReceiptPdfDownload } from '../hooks/use-public-history';

type Props = {
  publicToken: string;
  receiptId: string;
  receiptNumber: string;
};

export function PublicReceiptDownloadButton({
  publicToken,
  receiptId,
  receiptNumber,
}: Props) {
  const download = usePublicReceiptPdfDownload(
    publicToken,
    receiptId,
    receiptNumber,
  );

  return (
    <div>
      <button
        type="button"
        className="secondary-button"
        onClick={() => download.mutate()}
        disabled={download.isPending}
      >
        {download.isPending ? 'Baixando PDF…' : 'Baixar PDF'}
      </button>
      {download.isPending && (
        <p
          role="status"
          aria-live="polite"
          className="mt-2 text-sm text-slate-600"
        >
          {download.progress === null
            ? 'Download em andamento…'
            : `Download em andamento: ${download.progress}%`}
        </p>
      )}
      {download.isError && (
        <p role="alert" className="status-error">
          Não foi possível acessar este recibo. Tente novamente.
        </p>
      )}
    </div>
  );
}

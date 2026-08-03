import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { downloadReceiptPdf, getReceipt } from '../services/receipt-api';

export const receiptKeys = {
  all: ['receipts'] as const,
  detail: (id: string) => ['receipts', 'detail', id] as const,
};

export function useReceipt(id: string) {
  return useQuery({
    queryKey: receiptKeys.detail(id),
    queryFn: () => getReceipt(id),
    enabled: Boolean(id),
    retry: false,
  });
}

function fileName(receiptNumber: string) {
  const safe = receiptNumber.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  return `recibo-${safe || 'comprovante'}.pdf`;
}

export function useReceiptPdfDownload(
  receiptId: string,
  receiptNumber: string,
) {
  const [progress, setProgress] = useState<number | null>(null);
  const mutation = useMutation({
    mutationFn: () =>
      downloadReceiptPdf(receiptId, ({ loaded, total }) => {
        if (total && total > 0) {
          setProgress(Math.min(100, Math.round((loaded / total) * 100)));
        }
      }),
    onMutate: () => setProgress(0),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName(receiptNumber);
      anchor.click();
      URL.revokeObjectURL(url);
      setProgress(100);
    },
    onError: () => setProgress(null),
  });

  return { ...mutation, progress };
}

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  downloadPublicReceiptPdf,
  getPublicChildHistory,
  getPublicReceipt,
} from '../services/public-history-api';

export const publicHistoryKeys = {
  all: ['public-history'] as const,
  history: (publicToken: string) =>
    ['public-history', 'history', publicToken] as const,
  receipt: (publicToken: string, receiptId: string) =>
    ['public-history', 'receipt', publicToken, receiptId] as const,
};

export function usePublicChildHistory(publicToken: string) {
  return useQuery({
    queryKey: publicHistoryKeys.history(publicToken),
    queryFn: () => getPublicChildHistory(publicToken),
    enabled: Boolean(publicToken),
    retry: false,
  });
}

export function usePublicReceipt(publicToken: string, receiptId: string) {
  return useQuery({
    queryKey: publicHistoryKeys.receipt(publicToken, receiptId),
    queryFn: () => getPublicReceipt(publicToken, receiptId),
    enabled: Boolean(publicToken && receiptId),
    retry: false,
  });
}

function fileName(receiptNumber: string) {
  const safe = receiptNumber.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  return `recibo-${safe || 'comprovante'}.pdf`;
}

export function usePublicReceiptPdfDownload(
  publicToken: string,
  receiptId: string,
  receiptNumber: string,
) {
  const [progress, setProgress] = useState<number | null>(null);
  const mutation = useMutation({
    mutationFn: () =>
      downloadPublicReceiptPdf(publicToken, receiptId, ({ loaded, total }) => {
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

export function isPublicUnavailable(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof error.response === 'object' &&
    error.response !== null &&
    'status' in error.response &&
    error.response.status === 404
  );
}

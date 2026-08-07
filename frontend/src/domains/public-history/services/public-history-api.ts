import type { AxiosProgressEvent } from 'axios';
import { http } from '@/shared/services/http';
import type { Receipt, PublicChildHistory } from '../types/public-history';

const publicRequestConfig = { withCredentials: false } as const;

export async function getPublicChildHistory(
  publicToken: string,
): Promise<PublicChildHistory> {
  return (
    await http.get<PublicChildHistory>(
      `/public/${encodeURIComponent(publicToken)}`,
      publicRequestConfig,
    )
  ).data;
}

export async function getPublicReceipt(
  publicToken: string,
  receiptId: string,
): Promise<Receipt> {
  return (
    await http.get<Receipt>(
      `/public/${encodeURIComponent(publicToken)}/receipts/${encodeURIComponent(receiptId)}`,
      publicRequestConfig,
    )
  ).data;
}

export async function downloadPublicReceiptPdf(
  publicToken: string,
  receiptId: string,
  onProgress?: (progress: { loaded: number; total?: number }) => void,
): Promise<Blob> {
  return (
    await http.get<Blob>(
      `/public/${encodeURIComponent(publicToken)}/receipts/${encodeURIComponent(receiptId)}/pdf`,
      {
        ...publicRequestConfig,
        responseType: 'blob',
        onDownloadProgress: (event: AxiosProgressEvent) => {
          onProgress?.({ loaded: event.loaded, total: event.total });
        },
      },
    )
  ).data;
}

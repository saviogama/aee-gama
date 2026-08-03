import type { AxiosProgressEvent } from 'axios';
import { http } from '@/shared/services/http';
import type { Receipt } from '../types/receipt';

export type DownloadProgress = {
  loaded: number;
  total?: number;
};

export async function getReceipt(id: string): Promise<Receipt> {
  return (await http.get<Receipt>(`/receipts/${encodeURIComponent(id)}`)).data;
}

export async function downloadReceiptPdf(
  id: string,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<Blob> {
  return (
    await http.get<Blob>(`/receipts/${encodeURIComponent(id)}/pdf`, {
      responseType: 'blob',
      onDownloadProgress: (event: AxiosProgressEvent) => {
        onProgress?.({ loaded: event.loaded, total: event.total });
      },
    })
  ).data;
}

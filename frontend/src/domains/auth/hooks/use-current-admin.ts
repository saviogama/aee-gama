import { useQuery } from '@tanstack/react-query';
import { getCurrentAdmin } from '../services/auth-api';
import { currentAdminQueryKey } from '../types/auth';

export function useCurrentAdmin() {
  return useQuery({
    queryKey: currentAdminQueryKey,
    queryFn: getCurrentAdmin,
    enabled: false,
    staleTime: Infinity,
  });
}

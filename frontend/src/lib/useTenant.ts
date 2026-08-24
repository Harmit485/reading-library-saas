import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { TenantSummary } from './types';

/**
 * The current tenant's own info (creation date, etc.), fetched fresh from the
 * server rather than read from the persisted login session — a session cached
 * before a field existed would otherwise keep serving a stale/missing value
 * until the user happens to log out and back in.
 */
export function useTenant({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['tenant'],
    queryFn: async () => (await api.get<TenantSummary>('/api/tenant')).data,
    staleTime: Infinity,
    enabled,
  });
}

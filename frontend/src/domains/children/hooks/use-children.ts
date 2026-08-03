import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import {
  archiveChild,
  createChild,
  deleteChild,
  getChild,
  getChildPublicLink,
  listChildren,
  regenerateChildPublicLink,
  revokeChildPublicLink,
  updateChild,
} from '../services/children-api';
import type { ChildInput } from '../types/children';

export const childrenKeys = {
  all: ['children'] as const,
  list: (params: { page: number; query: string; archived: boolean }) =>
    ['children', 'list', params.page, params.query, params.archived] as const,
  detail: (id: string) => ['children', 'detail', id] as const,
  publicLink: (id: string) => ['children', 'public-link', id] as const,
};

export function useChildrenFilters() {
  const [params, setParams] = useSearchParams();
  const rawPage = Number(params.get('page') ?? '0');
  const page = Number.isInteger(rawPage) && rawPage >= 0 ? rawPage : 0;
  const query = (params.get('query') ?? '').trim();
  const archived = params.get('archived') === 'true';

  useEffect(() => {
    const next = new URLSearchParams(params);
    let changed = false;
    const pageParam = params.get('page');
    if (
      (pageParam && pageParam !== String(page)) ||
      (!pageParam && page !== 0)
    ) {
      if (page === 0) next.delete('page');
      else next.set('page', String(page));
      changed = true;
    }
    if (params.get('query') !== (query || null)) {
      if (query) next.set('query', query);
      else next.delete('query');
      changed = true;
    }
    if (params.get('archived') !== (archived ? 'true' : null)) {
      if (archived) next.set('archived', 'true');
      else next.delete('archived');
      changed = true;
    }
    if (changed) setParams(next, { replace: true });
  }, [archived, page, params, query, setParams]);

  type Filters = { page: number; query: string; archived: boolean };
  function update(next: Partial<Filters>) {
    const filters = { page, query, archived, ...next };
    const nextParams = new URLSearchParams(params);
    if (filters.query) nextParams.set('query', filters.query.trim());
    else nextParams.delete('query');
    if (filters.archived) nextParams.set('archived', 'true');
    else nextParams.delete('archived');
    if (filters.page > 0) nextParams.set('page', String(filters.page));
    else nextParams.delete('page');
    setParams(nextParams);
  }

  const filters = { page, query, archived };
  return {
    ...filters,
    setQuery: (value: string) => update({ query: value, page: 0 }),
    setArchived: (value: boolean) => update({ archived: value, page: 0 }),
    setPage: (value: number) => update({ page: value }),
  };
}

export function useChildrenList(filters: {
  page: number;
  query: string;
  archived: boolean;
}) {
  return useQuery({
    queryKey: childrenKeys.list(filters),
    queryFn: () => listChildren(filters),
    retry: false,
  });
}

export function useChild(id: string) {
  return useQuery({
    queryKey: childrenKeys.detail(id),
    queryFn: () => getChild(id),
    enabled: Boolean(id),
    retry: false,
  });
}

function invalidateChildQueries(
  client: ReturnType<typeof useQueryClient>,
  id?: string,
) {
  void client.invalidateQueries({ queryKey: childrenKeys.all });
  void client.invalidateQueries({ queryKey: ['dashboard'] });
  void client.invalidateQueries({ queryKey: ['monthly-charges'] });
  if (id) {
    void client.invalidateQueries({ queryKey: childrenKeys.detail(id) });
    void client.invalidateQueries({ queryKey: childrenKeys.publicLink(id) });
  }
}

export function useCreateChild() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ChildInput) => createChild(input),
    onSuccess: (child) => {
      client.setQueryData(childrenKeys.detail(child.id), child);
      client.setQueryData(childrenKeys.publicLink(child.id), child.publicLink);
      invalidateChildQueries(client, child.id);
    },
  });
}

export function useUpdateChild(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ChildInput) => updateChild(id, input),
    onSuccess: (child) => {
      client.setQueryData(childrenKeys.detail(id), child);
      client.setQueryData(childrenKeys.publicLink(id), child.publicLink);
      invalidateChildQueries(client, id);
    },
  });
}

export function useChildPublicLink(id: string) {
  return useQuery({
    queryKey: childrenKeys.publicLink(id),
    queryFn: () => getChildPublicLink(id),
    enabled: Boolean(id),
    retry: false,
  });
}

function useLinkMutation(
  id: string,
  mutationFn: () => Promise<Awaited<ReturnType<typeof getChildPublicLink>>>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (link) => {
      client.setQueryData(childrenKeys.publicLink(id), link);
      client.setQueryData<Awaited<ReturnType<typeof getChild>> | undefined>(
        childrenKeys.detail(id),
        (child) => (child ? { ...child, publicLink: link } : child),
      );
      void client.invalidateQueries({ queryKey: ['children'] });
    },
  });
}

export function useRegenerateChildPublicLink(id: string) {
  return useLinkMutation(id, () => regenerateChildPublicLink(id));
}

export function useRevokeChildPublicLink(id: string) {
  return useLinkMutation(id, () => revokeChildPublicLink(id));
}

export function useDeleteChild(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => deleteChild(id),
    onSuccess: () => {
      client.removeQueries({ queryKey: childrenKeys.detail(id) });
      client.removeQueries({ queryKey: childrenKeys.publicLink(id) });
      invalidateChildQueries(client);
    },
  });
}

export function useArchiveChild(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => archiveChild(id),
    onSuccess: (child) => {
      client.setQueryData(childrenKeys.detail(id), child);
      client.setQueryData(childrenKeys.publicLink(id), child.publicLink);
      invalidateChildQueries(client, id);
    },
  });
}

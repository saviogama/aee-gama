import { http } from '@/shared/services/http';
import type { operations } from '@/shared/api/generated/schema';
import type {
  ChildDetails,
  ChildInput,
  ChildPage,
  PublicLink,
} from '../types/children';

type CreateResponse = NonNullable<
  operations['createChild']['responses'][201]['content']['application/json']
>;
type UpdateResponse = NonNullable<
  operations['updateChild']['responses'][200]['content']['application/json']
>;
type ArchiveResponse = NonNullable<
  operations['archiveChild']['responses'][200]['content']['application/json']
>;

export type ChildrenListParams = {
  page: number;
  size?: number;
  query?: string;
  archived: boolean;
};

export async function listChildren(
  params: ChildrenListParams,
): Promise<ChildPage> {
  return (
    await http.get<ChildPage>('/children', {
      params: {
        page: params.page,
        size: params.size ?? 20,
        ...(params.query ? { query: params.query } : {}),
        archived: params.archived,
      },
    })
  ).data;
}

export async function createChild(input: ChildInput): Promise<CreateResponse> {
  return (await http.post<CreateResponse>('/children', input)).data;
}

export async function getChild(id: string): Promise<ChildDetails> {
  return (await http.get<ChildDetails>(`/children/${id}`)).data;
}

export async function updateChild(
  id: string,
  input: ChildInput,
): Promise<UpdateResponse> {
  return (await http.put<UpdateResponse>(`/children/${id}`, input)).data;
}

export async function deleteChild(id: string): Promise<void> {
  await http.delete(`/children/${id}`);
}

export async function archiveChild(id: string): Promise<ArchiveResponse> {
  return (await http.post<ArchiveResponse>(`/children/${id}/archive`)).data;
}

export async function getChildPublicLink(id: string): Promise<PublicLink> {
  return (await http.get<PublicLink>(`/children/${id}/public-link`)).data;
}

export async function regenerateChildPublicLink(
  id: string,
): Promise<PublicLink> {
  return (await http.post<PublicLink>(`/children/${id}/public-link/regenerate`))
    .data;
}

export async function revokeChildPublicLink(id: string): Promise<PublicLink> {
  return (await http.post<PublicLink>(`/children/${id}/public-link/revoke`))
    .data;
}

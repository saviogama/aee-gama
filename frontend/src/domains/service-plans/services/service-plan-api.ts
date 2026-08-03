import { http } from '@/shared/services/http';
import type { operations } from '@/shared/api/generated/schema';
import type {
  ServicePlan,
  ServicePlanInput,
  ServicePlanPage,
  ServicePlanUpdateInput,
} from '../types/service-plan';

type CreateResponse = NonNullable<
  operations['createServicePlan']['responses'][201]['content']['application/json']
>;
type CurrentResponse = NonNullable<
  operations['getCurrentServicePlan']['responses'][200]['content']['application/json']
>;
type UpdateResponse = NonNullable<
  operations['updateServicePlan']['responses'][200]['content']['application/json']
>;
type CancelResponse = NonNullable<
  operations['cancelServicePlan']['responses'][200]['content']['application/json']
>;
type ArchiveResponse = NonNullable<
  operations['archiveServicePlan']['responses'][200]['content']['application/json']
>;

export async function listServicePlans(
  childId: string,
  params: { page?: number; size?: number; archived?: boolean } = {},
): Promise<ServicePlanPage> {
  return (
    await http.get<ServicePlanPage>(`/children/${childId}/service-plans`, {
      params: {
        page: params.page ?? 0,
        size: params.size ?? 20,
        archived: params.archived ?? false,
      },
    })
  ).data;
}

export async function createServicePlan(
  childId: string,
  input: ServicePlanInput,
): Promise<CreateResponse> {
  return (
    await http.post<CreateResponse>(`/children/${childId}/service-plans`, input)
  ).data;
}

export async function getCurrentServicePlan(
  childId: string,
): Promise<CurrentResponse> {
  return (
    await http.get<CurrentResponse>(
      `/children/${childId}/service-plans/current`,
    )
  ).data;
}

export async function getServicePlan(id: string): Promise<ServicePlan> {
  return (await http.get<ServicePlan>(`/service-plans/${id}`)).data;
}

export async function updateServicePlan(
  id: string,
  input: ServicePlanUpdateInput,
): Promise<UpdateResponse> {
  return (await http.put<UpdateResponse>(`/service-plans/${id}`, input)).data;
}

export async function cancelServicePlan(id: string): Promise<CancelResponse> {
  return (await http.post<CancelResponse>(`/service-plans/${id}/cancel`)).data;
}

export async function archiveServicePlan(id: string): Promise<ArchiveResponse> {
  return (await http.post<ArchiveResponse>(`/service-plans/${id}/archive`))
    .data;
}

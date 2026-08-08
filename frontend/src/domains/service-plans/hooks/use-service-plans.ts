import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  archiveServicePlan,
  cancelServicePlan,
  createServicePlan,
  getCurrentServicePlan,
  getServicePlan,
  listServicePlans,
  updateServicePlan,
} from '../services/service-plan-api';
import type {
  ServicePlanInput,
  ServicePlanUpdateInput,
} from '../types/service-plan';

export const servicePlanKeys = {
  all: ['service-plans'] as const,
  current: (childId: string) => ['service-plans', 'current', childId] as const,
  list: (childId: string, archived = false) =>
    ['service-plans', 'list', childId, archived] as const,
  detail: (id: string) => ['service-plans', 'detail', id] as const,
};

export function useCurrentServicePlan(childId: string) {
  return useQuery({
    queryKey: servicePlanKeys.current(childId),
    queryFn: () => getCurrentServicePlan(childId),
    enabled: Boolean(childId),
    retry: false,
  });
}

export function useServicePlanHistory(childId: string, archived = false) {
  return useQuery({
    queryKey: servicePlanKeys.list(childId, archived),
    queryFn: () => listServicePlans(childId, { archived }),
    enabled: Boolean(childId),
    retry: false,
  });
}

export function useServicePlan(id: string) {
  return useQuery({
    queryKey: servicePlanKeys.detail(id),
    queryFn: () => getServicePlan(id),
    enabled: Boolean(id),
    retry: false,
  });
}

function invalidatePlanQueries(
  client: ReturnType<typeof useQueryClient>,
  plan?: { id: string; childId: string },
) {
  void client.invalidateQueries({ queryKey: servicePlanKeys.all });
  void client.invalidateQueries({ queryKey: ['children'] });
  void client.invalidateQueries({ queryKey: ['dashboard'] });
  void client.invalidateQueries({ queryKey: ['monthly-charges'] });
  if (plan) {
    void client.invalidateQueries({
      queryKey: servicePlanKeys.detail(plan.id),
    });
    void client.invalidateQueries({
      queryKey: servicePlanKeys.current(plan.childId),
    });
    void client.invalidateQueries({
      queryKey: servicePlanKeys.list(plan.childId),
    });
    void client.invalidateQueries({
      queryKey: servicePlanKeys.list(plan.childId, true),
    });
  }
}

export function useCreateServicePlan(childId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ServicePlanInput) => createServicePlan(childId, input),
    onSuccess: (plan) => {
      client.setQueryData(servicePlanKeys.detail(plan.id), plan);
      client.setQueryData(servicePlanKeys.current(childId), plan);
      invalidatePlanQueries(client, plan);
    },
  });
}

export function useUpdateServicePlan(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ServicePlanUpdateInput) => updateServicePlan(id, input),
    onSuccess: (plan) => {
      client.setQueryData(servicePlanKeys.detail(id), plan);
      if (plan.status === 'ACTIVE')
        client.setQueryData(servicePlanKeys.current(plan.childId), plan);
      invalidatePlanQueries(client, plan);
    },
  });
}

export function useCancelServicePlan(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => cancelServicePlan(id),
    onSuccess: (plan) => {
      client.setQueryData(servicePlanKeys.detail(id), plan);
      client.setQueryData(servicePlanKeys.current(plan.childId), null);
      invalidatePlanQueries(client, plan);
    },
  });
}

export function useArchiveServicePlan(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => archiveServicePlan(id),
    onSuccess: (plan) => {
      client.setQueryData(servicePlanKeys.detail(id), plan);
      invalidatePlanQueries(client, plan);
    },
  });
}

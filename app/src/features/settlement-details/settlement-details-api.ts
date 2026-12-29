import { useQuery, useMutation, useQueryClient, UseQueryOptions } from "@tanstack/react-query";
import { GetSettlementResponse } from "./settlement-details-models";
import { apiCall } from "~/lib/api";

export async function getSettlement(settlementId: string): Promise<GetSettlementResponse> {
  const response = await apiCall(`/api/v1/Settlements/${settlementId}`);
  return { ...await response.json(), etag: response.headers.get('ETag') };
}

async function deleteSettlement(settlementId: string): Promise<void> {
  await apiCall(`/api/v1/Settlements/${settlementId}`, {
    method: 'DELETE',
  });
}

async function leaveSettlement(settlementId: string): Promise<void> {
  await apiCall(`/api/v1/Settlements/${settlementId}/leave`, {
    method: 'POST',
  });
}

export function useGetSettlementQuery(
  settlementId: string, 
  options?: Partial<UseQueryOptions<GetSettlementResponse>>
) {
  return useQuery({
    queryKey: ['settlement', settlementId, 'details'],
    queryFn: async () => {
      return await getSettlement(settlementId);
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!settlementId,
    ...options,
  });
}

export function useDeleteSettlementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSettlement,
    onSuccess: (_, settlementId) => {
      queryClient.removeQueries({ queryKey: ['settlement', settlementId] });
      queryClient.removeQueries({ queryKey: ['expenses', settlementId] });
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
    },
  });
}

export function useLeaveSettlementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leaveSettlement,
    onSuccess: (_, settlementId) => {
      queryClient.removeQueries({ queryKey: ['settlement', settlementId] });
      queryClient.removeQueries({ queryKey: ['expenses', settlementId] });
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
    },
  });
} 
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { JoinSettlementRequest } from './join-settlement-models';
import { apiCall } from '~/lib/api';

async function joinSettlement(data: JoinSettlementRequest): Promise<string> {
  const response = await apiCall('/api/v1/Settlements/join', {
    method: 'POST',
    body: JSON.stringify(data.body),
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return await response.json();
}

export function useJoinSettlementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: joinSettlement,
    onSuccess: (settlementId) => {
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      queryClient.invalidateQueries({ queryKey: ['settlement', settlementId] });
    },
  });
} 
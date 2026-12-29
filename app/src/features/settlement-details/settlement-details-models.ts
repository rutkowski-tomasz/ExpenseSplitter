export interface GetSettlementRequest {
  settlementId: string;
}

export interface GetSettlementResponse {
  id: string;
  name: string;
  inviteCode: string;
  totalCost: number;
  yourCost?: number | null;
  claimedParticipantId?: string;
  creatorUserId: string;
  participants: GetSettlementResponseParticipant[];
  etag: string | null;
}

export interface GetSettlementResponseParticipant {
  id: string;
  nickname: string;
  hasAnyExpenses: boolean;
} 
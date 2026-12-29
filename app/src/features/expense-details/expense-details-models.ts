export interface ExpenseDetailsResponse {
  id: string;
  title: string;
  payingParticipantId: string;
  paymentDate: string;
  amount: number;
  settlementId: string;
  allocations: ExpenseAllocation[];
}

export interface ExpenseAllocation {
  id: string;
  participantId: string;
  amount: number;
}

export interface ExpenseDetailsWithNamesResponse {
  id: string;
  title: string;
  payingParticipantId: string;
  payingParticipantName: string;
  claimedParticipantId?: string;
  paymentDate: string;
  amount: number;
  settlementId: string;
  settlementName: string;
  allocations: ExpenseAllocationWithName[];
}

export interface ExpenseAllocationWithName extends ExpenseAllocation {
  participantName: string;
}

export interface DeleteExpenseRequest {
  expenseId: string;
}

export function getEqualShare(allocations: Pick<ExpenseAllocation, 'amount'>[]): number | undefined {
  const cents = allocations.map(({ amount }) => Math.round(amount * 100));
  const isEqual = cents.length > 0 && Math.max(...cents) - Math.min(...cents) <= 1;
  return isEqual ? allocations.reduce((sum, { amount }) => sum + amount, 0) / allocations.length : undefined;
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider, type UseMutationResult } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useClaimParticipantMutation } from '~/features/claim-participant/claim-participant-api';
import { useDeleteExpenseMutation } from '~/features/expense-details/expense-details-api';
import { useCreateExpenseMutation, useUpdateExpenseMutation } from '~/features/expense-form/expense-form-api';
import { useJoinSettlementMutation } from '~/features/join-settlement/join-settlement-api';
import { useDeleteSettlementMutation, useLeaveSettlementMutation } from '~/features/settlement-details/settlement-details-api';
import { useCreateSettlementMutation, useUpdateSettlementMutation } from '~/features/settlement-form/settlement-form-api';

const settlementId = 'settlement-1';
const expenseId = 'expense-1';
const expenseBody = { paymentDate: '2024-01-05', payingParticipantId: 'participant-1', allocations: [] };

const queryKeys = {
  dashboard: ['settlements', 1, 50],
  details: ['settlement', settlementId, 'details'],
  claimDetails: ['settlement', settlementId, 'claim-details'],
  reimbursements: ['settlement', settlementId, 'reimbursements'],
  expenses: ['expenses', settlementId],
  expense: ['expense', expenseId, 'details'],
};

const allFresh = {
  dashboard: 'fresh',
  details: 'fresh',
  claimDetails: 'fresh',
  reimbursements: 'fresh',
  expenses: 'fresh',
  expense: 'fresh',
};

let queryClient: QueryClient;

function runMutation<TData, TVariables>(
  useMutationHook: () => UseMutationResult<TData, Error, TVariables>,
  variables: TVariables
): Promise<TData> {
  let run: Promise<TData> | undefined;

  function Probe() {
    const { mutateAsync } = useMutationHook();
    run = mutateAsync(variables);
    return null;
  }

  renderToString(createElement(QueryClientProvider, { client: queryClient }, createElement(Probe)));
  return run!;
}

function getCacheState() {
  return Object.fromEntries(Object.entries(queryKeys).map(([name, queryKey]) => {
    const state = queryClient.getQueryState(queryKey);
    return [name, !state ? 'removed' : state.isInvalidated ? 'stale' : 'fresh'];
  }));
}

const mutations = {
  createExpense: () => runMutation(useCreateExpenseMutation, { body: { ...expenseBody, name: 'Dinner', settlementId } }),
  updateExpense: () => runMutation(useUpdateExpenseMutation, { expenseId, settlementId, body: { ...expenseBody, title: 'Dinner' } }),
  deleteExpense: () => runMutation(useDeleteExpenseMutation, { expenseId }),
  claimParticipant: () => runMutation(useClaimParticipantMutation, { settlementId, participantId: 'participant-1' }),
  joinSettlement: () => runMutation(useJoinSettlementMutation, { body: { inviteCode: 'abc23XYZ' } }),
  createSettlement: () => runMutation(useCreateSettlementMutation, { name: 'Trip', participantNames: ['Ada'] }),
  updateSettlement: () => runMutation(useUpdateSettlementMutation, { settlementId, etag: null, body: { name: 'Trip', participants: [] } }),
  deleteSettlement: () => runMutation(useDeleteSettlementMutation, settlementId),
  leaveSettlement: () => runMutation(useLeaveSettlementMutation, settlementId),
};

beforeEach(() => {
  queryClient = new QueryClient();
  Object.values(queryKeys).forEach(queryKey => queryClient.setQueryData(queryKey, {}));
});

afterEach(() => {
  vi.unstubAllGlobals();
  queryClient.clear();
});

describe('successful mutations', () => {
  const settlementStale = { dashboard: 'stale', details: 'stale', claimDetails: 'stale', reimbursements: 'stale' };
  const settlementRemoved = { details: 'removed', claimDetails: 'removed', reimbursements: 'removed', expenses: 'removed' };

  it.each([
    ['createExpense', { ...settlementStale, expenses: 'stale' }],
    ['updateExpense', { ...settlementStale, expenses: 'stale', expense: 'stale' }],
    ['deleteExpense', { ...settlementStale, expenses: 'stale', expense: 'removed' }],
    ['claimParticipant', { ...settlementStale, details: 'removed' }],
    ['joinSettlement', settlementStale],
    ['createSettlement', { dashboard: 'stale' }],
    ['updateSettlement', settlementStale],
    ['deleteSettlement', { ...settlementRemoved, dashboard: 'stale' }],
    ['leaveSettlement', { ...settlementRemoved, dashboard: 'stale' }],
  ] as const)('%s refreshes everything it changed', async (name, expected) => {
    vi.stubGlobal('fetch', async () => Response.json(settlementId));

    await mutations[name]();

    expect(getCacheState()).toEqual({ ...allFresh, ...expected });
  });
});

describe('rejected mutations', () => {
  it.each(Object.keys(mutations) as (keyof typeof mutations)[])('%s fails and leaves the cache alone', async (name) => {
    vi.stubGlobal('fetch', async () => Response.json('Rejected', { status: 400 }));

    await expect(mutations[name]()).rejects.toMatchObject({ status: 400, message: 'Rejected' });

    expect(getCacheState()).toEqual(allFresh);
  });
});

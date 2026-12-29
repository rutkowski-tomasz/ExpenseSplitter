import { todayIsoDate } from '~/lib/format';
import { type ExpenseDetailsResponse } from '~/features/expense-details/expense-details-models';
import { type GetSettlementResponse } from '~/features/settlement-details/settlement-details-models';
import { type CreateExpenseRequestAllocation, type ExpenseFormAllocation, type ExpenseFormData } from './expense-form-models';
import { type ExpensePrefill } from './expense-prefill';

type Participants = GetSettlementResponse['participants'];

const AMOUNT_PATTERN = /^(\d+(\.\d{0,2})?|\.\d{1,2})?$/;

export function isValidAmount(value: string): boolean {
  return AMOUNT_PATTERN.test(value);
}

function toAmount(value: string): number {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function getTotalCents(allocations: ExpenseFormAllocation[]): number {
  return Math.round(allocations.reduce((sum, allocation) => sum + toAmount(allocation.value), 0) * 100);
}

export function getTotalAmount(allocations: ExpenseFormAllocation[]): number {
  return getTotalCents(allocations) / 100;
}

export function splitEqually(allocations: ExpenseFormAllocation[]): ExpenseFormAllocation[] {
  const totalCents = getTotalCents(allocations);
  const share = Math.floor(totalCents / allocations.length);
  const remainder = totalCents % allocations.length;

  return allocations.map(({ participantId }, index) => ({
    participantId,
    value: ((share + (index < remainder ? 1 : 0)) / 100).toFixed(2),
  }));
}

export function toRequestAllocations(allocations: ExpenseFormAllocation[]): CreateExpenseRequestAllocation[] {
  return allocations
    .map(({ participantId, value }) => ({ participantId, value: toAmount(value) }))
    .filter(({ value }) => value > 0);
}

function createAllocations(
  participants: Participants,
  amounts: CreateExpenseRequestAllocation[]
): ExpenseFormAllocation[] {
  return participants.map(({ id }) => {
    const amount = amounts.find(({ participantId }) => participantId === id)?.value;
    return { participantId: id, value: amount ? String(amount) : '' };
  });
}

export function getNewExpenseValues(
  { participants, claimedParticipantId }: GetSettlementResponse,
  prefill: ExpensePrefill = {}
): ExpenseFormData {
  const payer = [prefill.payingParticipantId, claimedParticipantId]
    .find(id => participants.some(participant => participant.id === id));

  return {
    name: prefill.name ?? '',
    paymentDate: prefill.paymentDate ?? todayIsoDate(),
    payingParticipantId: payer ?? participants[0]?.id ?? '',
    allocations: createAllocations(participants, prefill.allocations ?? []),
  };
}

export function getExistingExpenseValues(
  { participants }: GetSettlementResponse,
  expense: ExpenseDetailsResponse
): ExpenseFormData {
  return {
    name: expense.title,
    paymentDate: expense.paymentDate,
    payingParticipantId: expense.payingParticipantId,
    allocations: createAllocations(
      participants,
      expense.allocations.map(({ participantId, amount }) => ({ participantId, value: amount }))
    ),
  };
}

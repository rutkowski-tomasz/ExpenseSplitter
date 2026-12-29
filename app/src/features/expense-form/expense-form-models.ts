import { z } from 'zod';
import { getTotalAmount, isValidAmount } from './expense-form-values';

const allocationSchema = z.object({
  participantId: z.string(),
  value: z.string().refine(isValidAmount, 'Please enter a valid amount'),
});

export const expenseFormSchema = z.object({
  name: z.string().trim().min(1, 'Please enter an expense name'),
  paymentDate: z.string().min(1, 'Please select a payment date'),
  payingParticipantId: z.string().min(1, 'Please select who paid'),
  allocations: z.array(allocationSchema).refine(
    (allocations) => getTotalAmount(allocations) > 0,
    'Please enter an amount for at least one person'
  ),
});

export type ExpenseFormAllocation = z.infer<typeof allocationSchema>;
export type ExpenseFormData = z.infer<typeof expenseFormSchema>;

export type CreateExpenseRequestAllocation = {
  participantId: string;
  value: number;
};

export type CreateExpenseRequestBody = {
  name: string;
  paymentDate: string;
  settlementId: string;
  payingParticipantId: string;
  allocations: CreateExpenseRequestAllocation[];
};

export type CreateExpenseRequest = {
  body: CreateExpenseRequestBody;
};

export type UpdateExpenseRequestAllocation = {
  id?: string;
  participantId: string;
  value: number;
};

export type UpdateExpenseRequestBody = {
  title: string;
  paymentDate: string;
  payingParticipantId: string;
  allocations: UpdateExpenseRequestAllocation[];
};

export type UpdateExpenseRequest = {
  expenseId: string;
  settlementId: string;
  body: UpdateExpenseRequestBody;
};

export type CreateExpenseResponse = string;
export type UpdateExpenseResponse = void; 
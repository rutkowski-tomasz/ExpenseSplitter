import { z } from 'zod';

const PREFILL_PARAM = 'prefill';

const expensePrefillSchema = z.object({
  name: z.string().optional(),
  paymentDate: z.string().date().optional(),
  payingParticipantId: z.string().optional(),
  allocations: z.array(z.object({
    participantId: z.string(),
    value: z.number().finite().nonnegative(),
  })).optional(),
});

export type ExpensePrefill = z.infer<typeof expensePrefillSchema>;

export function getPrefilledExpensePath(settlementId: string, prefill: ExpensePrefill): string {
  const params = new URLSearchParams({ [PREFILL_PARAM]: JSON.stringify(prefill) });
  return `/settlements/${settlementId}/expenses/create?${params}`;
}

export function parseExpensePrefill(search: string): ExpensePrefill | undefined {
  try {
    const prefill = new URLSearchParams(search).get(PREFILL_PARAM);
    return prefill ? expensePrefillSchema.parse(JSON.parse(prefill)) : undefined;
  } catch {
    return undefined;
  }
}

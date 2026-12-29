import { z } from 'zod';

export function parseInviteCode(value: string): string {
  const input = value.trim();
  const [query] = input.slice(input.indexOf('?') + 1).split('#');
  return (new URLSearchParams(query).get('inviteCode') ?? input).trim();
}

export const joinSettlementFormSchema = z.object({
  inviteCode: z.string()
    .transform(parseInviteCode)
    .pipe(z.string().min(1, 'Please enter an invite code')),
});

export type JoinSettlementFormData = z.infer<typeof joinSettlementFormSchema>;

export type JoinSettlementRequestBody = {
  inviteCode: string;
};

export type JoinSettlementRequest = {
  body: JoinSettlementRequestBody;
}; 
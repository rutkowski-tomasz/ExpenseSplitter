import { z } from 'zod';

const participantSchema = z.object({
  id: z.string().nullable(),
  nickname: z.string().trim(),
});

export const settlementFormSchema = z.object({
  name: z.string().trim().min(1, 'Please enter a settlement name'),
  participants: z.array(participantSchema).superRefine((participants, context) => {
    participants.forEach(({ id, nickname }, index) => {
      if (!nickname && (id || index === 0)) {
        context.addIssue({ code: 'custom', path: [index, 'nickname'], message: 'Please enter a name' });
      }
    });
  }),
});

export type SettlementFormData = z.infer<typeof settlementFormSchema>;

export type CreateSettlementRequest = {
  name: string;
  participantNames: string[];
};

export type UpdateSettlementRequestParticipant = {
  id: string | null;
  nickname: string;
};

export type UpdateSettlementRequestBody = {
  name: string;
  participants: UpdateSettlementRequestParticipant[];
};

export type UpdateSettlementRequest = {
  settlementId: string;
  etag: string | null;
  body: UpdateSettlementRequestBody;
};

export type CreateSettlementResponse = string;
export type UpdateSettlementResponse = void;

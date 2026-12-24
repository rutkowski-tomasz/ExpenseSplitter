import { type GetSettlementResponse } from '~/features/settlement-details/settlement-details-models';
import { type CreateSettlementRequest, type SettlementFormData, type UpdateSettlementRequestBody } from './settlement-form-models';

export function getNewSettlementValues(username: string | null): SettlementFormData {
  return {
    name: '',
    participants: [{ id: null, nickname: username ?? '' }],
  };
}

export function getExistingSettlementValues({ name, participants }: GetSettlementResponse): SettlementFormData {
  return {
    name,
    participants: participants.map(({ id, nickname }) => ({ id, nickname })),
  };
}

export function toCreateSettlementRequest({ name, participants }: SettlementFormData): CreateSettlementRequest {
  return {
    name,
    participantNames: participants.map(({ nickname }) => nickname).filter(Boolean),
  };
}

export function toUpdateSettlementBody({ name, participants }: SettlementFormData): UpdateSettlementRequestBody {
  return {
    name,
    participants: participants.filter(({ nickname }) => nickname),
  };
}

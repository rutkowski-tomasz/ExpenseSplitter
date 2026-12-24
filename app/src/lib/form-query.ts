import { type Query } from '@tanstack/react-query';

const refetchFailedOnly = (query: Pick<Query, 'state'>) => query.state.status === 'error' && 'always';

export const formQueryOptions = {
  refetchOnMount: 'always',
  refetchOnWindowFocus: refetchFailedOnly,
  refetchOnReconnect: refetchFailedOnly,
} as const;

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusManager, onlineManager, QueryClient, QueryClientProvider, QueryObserver, type QueryObserverOptions } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ExpenseForm } from '~/features/expense-form/ExpenseForm';
import { SettlementForm } from '~/features/settlement-form/SettlementForm';

const settlement = {
  id: 's1',
  name: 'Trip',
  inviteCode: 'abc23XYZ',
  etag: 'version-1',
  creatorUserId: 'u1',
  totalCost: 30,
  yourCost: 30,
  claimedParticipantId: 'p1',
  participants: [{ id: 'p1', nickname: 'Ann', hasAnyExpenses: true }],
};

const expense = {
  id: 'e1',
  title: 'Dinner',
  amount: 30,
  paymentDate: '2024-01-05',
  payingParticipantId: 'p1',
  allocations: [{ id: 'a1', participantId: 'p1', amount: 30 }],
};

const settlementPath = '/api/v1/Settlements/s1';
const expensePath = '/api/v1/Expenses/e1';

const forms = {
  editSettlement: { component: SettlementForm, route: '/settlements/:settlementId/edit', url: '/settlements/s1/edit', title: 'Edit Settlement' },
  createExpense: { component: ExpenseForm, route: '/settlements/:settlementId/expenses/create', url: '/settlements/s1/expenses/create', title: 'Add Expense' },
  editExpense: { component: ExpenseForm, route: '/settlements/:settlementId/expenses/:expenseId/edit', url: '/settlements/s1/expenses/e1/edit', title: 'Edit Expense' },
};

type FormName = keyof typeof forms;

let queryClient: QueryClient;
let observers: Map<string, QueryObserver>;
let responses: Record<string, () => Response>;

function observe(options: QueryObserverOptions) {
  const key = JSON.stringify(options.queryKey);
  const observer = observers.get(key) ?? new QueryObserver(queryClient, options);
  if (!observers.has(key)) {
    observers.set(key, observer);
    observer.subscribe(() => undefined);
  }
  return observer.getCurrentResult();
}

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tanstack/react-query')>(),
  useQuery: (options: QueryObserverOptions) => observe(options),
}));

function render(name: FormName): 'loading' | 'error' | 'form' {
  const { component, route, url, title } = forms[name];
  const html = renderToString(
    createElement(QueryClientProvider, { client: queryClient },
      createElement(MemoryRouter, { initialEntries: [url] },
        createElement(Routes, null, createElement(Route, { path: route, element: createElement(component) }))))
  );
  return html.includes('Failed to load') ? 'error' : html.includes(title) ? 'form' : 'loading';
}

async function settle() {
  await new Promise(resolve => setTimeout(resolve));
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
}

async function open(name: FormName) {
  expect(render(name)).toBe('loading');
  await settle();
  return render(name);
}

const returnToApp = {
  'window focus': () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  },
  reconnect: () => {
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
  },
};

const formLoads: [FormName, string][] = [
  ['editSettlement', settlementPath],
  ['createExpense', settlementPath],
  ['editExpense', settlementPath],
  ['editExpense', expensePath],
];

const formReturns = Object.keys(forms).flatMap(name =>
  Object.keys(returnToApp).map(event => [name, event] as [FormName, keyof typeof returnToApp]));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  observers = new Map();
  responses = {
    [settlementPath]: () => Response.json(settlement),
    [expensePath]: () => Response.json(expense),
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string) => responses[new URL(url).pathname]()));
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.mount();
  queryClient.setQueryData(['settlement', 's1', 'details'], settlement);
  queryClient.setQueryData(['expense', 'e1', 'details'], expense);
});

afterEach(() => {
  observers.forEach(observer => observer.destroy());
  queryClient.unmount();
  queryClient.clear();
  focusManager.setFocused(undefined);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('forms with cached data', () => {
  it.each(Object.keys(forms) as FormName[])('%s opens once fresh data has loaded', async (name) => {
    expect(await open(name)).toBe('form');
  });

  it.each(formLoads.flatMap(load => [403, 404, 500].map(status => [...load, status] as const)))(
    '%s shows the error page when %s returns %i',
    async (name, path, status) => {
      responses[path] = () => new Response(null, { status });

      expect(await open(name)).toBe('error');
    }
  );

  it.each(formReturns)('%s stays open without refetching on %s', async (name, event) => {
    await open(name);
    vi.mocked(fetch).mockClear();
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    responses = { [settlementPath]: () => new Response(null, { status: 500 }), [expensePath]: () => new Response(null, { status: 500 }) };

    returnToApp[event]();
    await settle();

    expect(fetch).not.toHaveBeenCalled();
    expect(render(name)).toBe('form');
  });

  it.each(formReturns)('%s recovers from a failed load on %s', async (name, event) => {
    const loaded = responses;
    responses = { [settlementPath]: () => new Response(null, { status: 500 }), [expensePath]: () => new Response(null, { status: 500 }) };
    expect(await open(name)).toBe('error');
    responses = loaded;

    returnToApp[event]();
    await settle();

    expect(render(name)).toBe('form');
  });
});

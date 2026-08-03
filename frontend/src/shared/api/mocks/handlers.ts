import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api/generated/schema';
import type {
  Admin,
  AuthSession,
  LoginRequest,
  Problem,
} from '@/domains/auth/types/auth';

type Charge = components['schemas']['MonthlyCharge'];
type Pending = components['schemas']['PendingMonthlyConfirmation'];
type Summary = components['schemas']['DashboardSummary'];
type Page = components['schemas']['MonthlyChargePage'];
type Child = components['schemas']['ChildDetails'];
type ChildInput = components['schemas']['ChildInput'];
type ServicePlan = components['schemas']['ServicePlan'];
type ServicePlanInput = components['schemas']['ServicePlanInput'];
type ServicePlanUpdateInput = components['schemas']['ServicePlanUpdateInput'];
type ServicePlanPage = components['schemas']['ServicePlanPage'];

const admin: Admin = { username: 'admin' };
let refreshSessionValid = false;
let accessTokenVersion = 0;
let disabledPending = new Set<string>();
let charges: Charge[] = [];
let children: Child[] = [];
let servicePlans: ServicePlan[] = [];
let publicLinkVersion = 0;

export const unexpectedServerError: Problem = {
  title: 'Unexpected server error',
  status: 500,
  code: 'INTERNAL_SERVER_ERROR',
};

const unauthorized: Problem = {
  title: 'Authentication is required or invalid',
  status: 401,
  code: 'UNAUTHORIZED',
};

function createSession(): AuthSession {
  accessTokenVersion += 1;
  return {
    accessToken: `mock-access-token-${accessTokenVersion}`,
    tokenType: 'Bearer',
    expiresIn: 900,
    admin,
  };
}

function problemResponse(problem: Problem) {
  return HttpResponse.json(problem, {
    status: problem.status,
    headers: { 'content-type': 'application/problem+json' },
  });
}

function money(amount: string) {
  return { amount, currency: 'BRL' as const };
}

function childLink(id: string, active = true) {
  publicLinkVersion += 1;
  return {
    active,
    shortUrl: active
      ? `https://aee.example/p/${id.slice(-4)}-${publicLinkVersion}`
      : null,
    createdAt: '2026-08-03T12:00:00Z',
  };
}

function childFixture(input: {
  id: string;
  name: string;
  birthDate: string;
  guardian: { name: string; phone: string };
  archived: boolean;
  canDelete: boolean;
  currentServicePlan: Child['currentServicePlan'];
}): Child {
  return {
    id: input.id,
    name: input.name,
    birthDate: input.birthDate,
    guardianName: input.guardian.name,
    archived: input.archived,
    currentServicePlan: input.currentServicePlan,
    guardian: input.guardian,
    publicLink: childLink(input.id),
    canDelete: input.canDelete,
  };
}

function seedChildren() {
  publicLinkVersion = 0;
  children = [
    childFixture({
      id: '00000000-0000-0000-0000-000000000011',
      name: 'Ana Souza',
      birthDate: '2018-04-12',
      guardian: { name: 'Mariana Souza', phone: '11999990000' },
      archived: false,
      canDelete: true,
      currentServicePlan: {
        id: '00000000-0000-0000-0000-000000000021',
        description: 'Atendimento pedagógico',
        status: 'ACTIVE',
      },
    }),
    childFixture({
      id: '00000000-0000-0000-0000-000000000012',
      name: 'Bruno Lima',
      birthDate: '2016-09-20',
      guardian: { name: 'Rafael Lima', phone: '11988887777' },
      archived: false,
      canDelete: false,
      currentServicePlan: null,
    }),
    childFixture({
      id: '00000000-0000-0000-0000-000000000013',
      name: 'Carla Alves',
      birthDate: '2017-01-31',
      guardian: { name: 'Paula Alves', phone: '11977776666' },
      archived: true,
      canDelete: false,
      currentServicePlan: null,
    }),
  ];
}

function childPage(items: Child[], pageNumber: number, size: number) {
  const totalItems = items.length;
  const totalPages = totalItems ? Math.ceil(totalItems / size) : 0;
  const start = pageNumber * size;
  return {
    page: pageNumber,
    size,
    totalItems,
    totalPages,
    items: items.slice(start, start + size).map((child) => ({
      id: child.id,
      name: child.name,
      birthDate: child.birthDate,
      guardianName: child.guardian.name,
      archived: child.archived,
      currentServicePlan: child.currentServicePlan,
    })),
  };
}

function monthEndDate(startDate: string, endMonth: string | null | undefined) {
  if (!endMonth) return null;
  const day = Number(startDate.slice(-2));
  const [year, month] = endMonth.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${endMonth}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

function dueDate(startDate: string, referenceMonth: string) {
  const day = Number(startDate.slice(-2));
  const [year, month] = referenceMonth.split('-').map(Number);
  const next = new Date(Date.UTC(year, month, 0));
  const lastDay = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

function planFixture(input: {
  id: string;
  childId: string;
  description: string;
  status: ServicePlan['status'];
  startDate: string;
  endMonth: string | null;
  plannedSessions: number;
  amount: string;
}): ServicePlan {
  return {
    id: input.id,
    childId: input.childId,
    description: input.description,
    status: input.status,
    startDate: input.startDate,
    endDate: monthEndDate(input.startDate, input.endMonth),
    plannedSessions: input.plannedSessions,
    defaultMonthlyAmount: money(input.amount),
    dueDay: Number(input.startDate.slice(-2)),
  };
}

function seedServicePlans() {
  servicePlans = [
    planFixture({
      id: '00000000-0000-0000-0000-000000000021',
      childId: '00000000-0000-0000-0000-000000000011',
      description: 'Atendimento pedagógico',
      status: 'ACTIVE',
      startDate: '2026-01-31',
      endMonth: '2026-12',
      plannedSessions: 4,
      amount: '850.00',
    }),
    planFixture({
      id: '00000000-0000-0000-0000-000000000022',
      childId: '00000000-0000-0000-0000-000000000012',
      description: 'Acompanhamento escolar',
      status: 'ENDED',
      startDate: '2025-01-31',
      endMonth: '2025-12',
      plannedSessions: 4,
      amount: '700.00',
    }),
    planFixture({
      id: '00000000-0000-0000-0000-000000000023',
      childId: '00000000-0000-0000-0000-000000000013',
      description: 'Atendimento clínico',
      status: 'CANCELED',
      startDate: '2026-01-31',
      endMonth: null,
      plannedSessions: 4,
      amount: '900.00',
    }),
    planFixture({
      id: '00000000-0000-0000-0000-000000000024',
      childId: '00000000-0000-0000-0000-000000000014',
      description: 'Atendimento psicopedagógico',
      status: 'ACTIVE',
      startDate: '2026-07-12',
      endMonth: null,
      plannedSessions: 4,
      amount: '780.00',
    }),
    planFixture({
      id: '00000000-0000-0000-0000-000000000025',
      childId: '00000000-0000-0000-0000-000000000013',
      description: 'Plano arquivado',
      status: 'ARCHIVED',
      startDate: '2025-01-31',
      endMonth: '2025-06',
      plannedSessions: 3,
      amount: '600.00',
    }),
  ];
}

function servicePlanPage(
  items: ServicePlan[],
  pageNumber: number,
  size: number,
): ServicePlanPage {
  const totalItems = items.length;
  const totalPages = totalItems ? Math.ceil(totalItems / size) : 0;
  const start = pageNumber * size;
  return {
    page: pageNumber,
    size,
    totalItems,
    totalPages,
    items: items.slice(start, start + size),
  };
}

function invalidServicePlanResponse(
  body: Partial<ServicePlanInput | ServicePlanUpdateInput>,
) {
  const fieldErrors = [
    !body.description?.trim() && {
      field: 'description',
      message: 'Informe a descrição do plano.',
    },
    'startDate' in body &&
      !body.startDate?.trim() && {
        field: 'startDate',
        message: 'Informe a data de início.',
      },
    !body.plannedSessions || body.plannedSessions < 1
      ? {
          field: 'plannedSessions',
          message: 'Planeje pelo menos uma sessão.',
        }
      : false,
    !body.defaultMonthlyAmount?.amount && {
      field: 'defaultMonthlyAmount',
      message: 'Informe um valor mensal positivo.',
    },
    body.defaultMonthlyAmount?.amount === '0.00' && {
      field: 'defaultMonthlyAmount',
      message: 'Informe um valor mensal positivo.',
    },
  ].filter((item): item is { field: string; message: string } => Boolean(item));
  return problemResponse({
    title: 'Validation failed',
    status: 422,
    code: 'VALIDATION_ERROR',
    fieldErrors,
  });
}

function invalidChildResponse(body: Partial<ChildInput>) {
  const fieldErrors = [
    !body.name?.trim() && {
      field: 'name',
      message: 'Informe o nome da criança.',
    },
    !body.birthDate?.trim() && {
      field: 'birthDate',
      message: 'Informe a data de nascimento.',
    },
    !body.guardian?.name?.trim() && {
      field: 'guardian.name',
      message: 'Informe o nome do responsável.',
    },
    (!body.guardian?.phone || body.guardian.phone.trim().length < 8) && {
      field: 'guardian.phone',
      message: 'Informe um telefone válido.',
    },
  ].filter((item): item is { field: string; message: string } => Boolean(item));
  return problemResponse({
    title: 'Validation failed',
    status: 422,
    code: 'VALIDATION_ERROR',
    fieldErrors,
  });
}

function seedCharges() {
  charges = [
    {
      id: '00000000-0000-0000-0000-000000000001',
      childId: '00000000-0000-0000-0000-000000000011',
      childName: 'Ana Souza',
      referenceMonth: '2026-08',
      totalAmount: money('850.00'),
      dueDate: '2026-07-28',
      status: 'OPEN',
      overdue: true,
      servicePlanId: '00000000-0000-0000-0000-000000000021',
      serviceDescription: 'Atendimento pedagógico',
      plannedSessions: 4,
      effectiveSessions: 4,
      payment: null,
      receipt: null,
    },
    {
      id: '00000000-0000-0000-0000-000000000002',
      childId: '00000000-0000-0000-0000-000000000012',
      childName: 'Bruno Lima',
      referenceMonth: '2026-08',
      totalAmount: money('700.00'),
      dueDate: '2026-08-10',
      status: 'OPEN',
      overdue: false,
      servicePlanId: '00000000-0000-0000-0000-000000000022',
      serviceDescription: 'Acompanhamento escolar',
      plannedSessions: 4,
      effectiveSessions: 4,
      payment: null,
      receipt: null,
    },
    {
      id: '00000000-0000-0000-0000-000000000003',
      childId: '00000000-0000-0000-0000-000000000013',
      childName: 'Carla Alves',
      referenceMonth: '2026-08',
      totalAmount: money('900.00'),
      dueDate: '2026-08-01',
      status: 'PAID',
      overdue: false,
      paidOn: '2026-08-02',
      servicePlanId: '00000000-0000-0000-0000-000000000023',
      serviceDescription: 'Atendimento clínico',
      plannedSessions: 4,
      effectiveSessions: 4,
      payment: {
        id: '00000000-0000-0000-0000-000000000031',
        paidOn: '2026-08-02',
        amount: money('900.00'),
        createdAt: '2026-08-02T12:00:00Z',
      },
      receipt: { id: 'receipt-003', receiptNumber: 'REC-003' },
    },
  ];
}

function pendingFor(month: string): Pending[] {
  if (month === '2026-01') return [];
  const servicePlanId = '00000000-0000-0000-0000-000000000024';
  if (disabledPending.has(servicePlanId)) return [];
  return [
    {
      servicePlanId,
      childId: '00000000-0000-0000-0000-000000000014',
      childName: 'Davi Costa',
      serviceDescription: 'Atendimento psicopedagógico',
      referenceMonth: month,
      suggestedSessions: 4,
      suggestedAmount: money('780.00'),
      previousServicedMonth: '2026-07',
    },
  ];
}

function summaryFor(month: string): Summary {
  if (month === '2026-01')
    return {
      month,
      activeServicePlans: 0,
      expectedRevenue: money('0.00'),
      receivedRevenue: money('0.00'),
      openCharges: 0,
      overdueCharges: 0,
      paidChargesForMonth: 0,
      pendingMonthlyConfirmations: 0,
    };
  return {
    month,
    activeServicePlans: 4,
    expectedRevenue: money('2450.00'),
    receivedRevenue: money('900.00'),
    openCharges: 2,
    overdueCharges: 1,
    paidChargesForMonth: 1,
    pendingMonthlyConfirmations: pendingFor(month).length,
  };
}

function page(items: Charge[]): Page {
  return {
    page: 0,
    size: items.length || 5,
    totalItems: items.length,
    totalPages: items.length ? 1 : 0,
    items: items.map((item) => ({
      id: item.id,
      childId: item.childId,
      childName: item.childName,
      referenceMonth: item.referenceMonth,
      totalAmount: item.totalAmount,
      dueDate: item.dueDate,
      status: item.status,
      overdue: item.overdue,
      paidOn: item.paidOn,
    })),
  };
}

export function resetAuthMockState() {
  refreshSessionValid = false;
  accessTokenVersion = 0;
}
export function setRefreshSessionValid(value: boolean) {
  refreshSessionValid = value;
}
export function resetDashboardMockState() {
  disabledPending = new Set();
  seedCharges();
}

export function resetChildrenMockState() {
  seedChildren();
}

export function resetServicePlanMockState() {
  seedServicePlans();
}

seedCharges();
seedChildren();
seedServicePlans();

export const handlers = [
  http.get('*/api/health', () => HttpResponse.json({ status: 'ok' })),
  http.post('*/api/auth/login', async ({ request }) => {
    const body = (await request.json()) as LoginRequest;
    if (body.username !== 'admin' || body.password !== 'admin')
      return problemResponse(unauthorized);
    refreshSessionValid = true;
    return HttpResponse.json(createSession(), {
      headers: {
        'set-cookie':
          'refresh_token=mock-refresh; HttpOnly; Path=/; SameSite=Lax',
      },
    });
  }),
  http.post('*/api/auth/refresh', () =>
    refreshSessionValid
      ? HttpResponse.json(createSession())
      : problemResponse(unauthorized),
  ),
  http.post('*/api/auth/logout', () => {
    refreshSessionValid = false;
    return new HttpResponse(null, { status: 204 });
  }),
  http.get('*/api/auth/me', ({ request }) =>
    !refreshSessionValid || !request.headers.get('authorization')
      ? problemResponse(unauthorized)
      : HttpResponse.json(admin),
  ),
  http.get('*/api/children/:childId/service-plans', ({ params, request }) => {
    const child = children.find((item) => item.id === params.childId);
    if (!child)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    const query = new URL(request.url).searchParams;
    const archived = query.get('archived') === 'true';
    const pageNumber = Number(query.get('page') ?? 0);
    const size = Number(query.get('size') ?? 20);
    const result = servicePlans.filter(
      (plan) =>
        plan.childId === child.id &&
        (archived ? plan.status === 'ARCHIVED' : plan.status !== 'ARCHIVED'),
    );
    return HttpResponse.json(servicePlanPage(result, pageNumber, size));
  }),
  http.post(
    '*/api/children/:childId/service-plans',
    async ({ params, request }) => {
      const child = children.find((item) => item.id === params.childId);
      if (!child)
        return problemResponse({
          title: 'Resource not found',
          status: 404,
          code: 'NOT_FOUND',
        });
      const body = (await request.json()) as ServicePlanInput;
      if (
        !body.description?.trim() ||
        !body.startDate?.trim() ||
        !body.plannedSessions ||
        body.plannedSessions < 1 ||
        !/^(?:[1-9]\d*\.\d{2}|0\.(?:\d[1-9]|[1-9]\d))$/.test(
          body.defaultMonthlyAmount?.amount ?? '',
        ) ||
        (body.endMonth && body.endMonth < body.startDate.slice(0, 7))
      )
        return invalidServicePlanResponse(body);
      if (
        servicePlans.some(
          (plan) => plan.childId === child.id && plan.status === 'ACTIVE',
        )
      )
        return problemResponse({
          title: 'Conflict',
          status: 409,
          code: 'ACTIVE_SERVICE_PLAN_CONFLICT',
        });
      const id = `00000000-0000-0000-0000-${String(servicePlans.length + 100).padStart(12, '0')}`;
      const plan = planFixture({
        id,
        childId: child.id,
        description: body.description.trim(),
        status: 'ACTIVE',
        startDate: body.startDate.trim(),
        endMonth: body.endMonth ?? null,
        plannedSessions: body.plannedSessions,
        amount: body.defaultMonthlyAmount.amount,
      });
      servicePlans.push(plan);
      child.currentServicePlan = {
        id: plan.id,
        description: plan.description,
        status: plan.status,
      };
      const referenceMonth = plan.startDate.slice(0, 7);
      charges.push({
        id: `00000000-0000-0000-0000-${String(charges.length + 100).padStart(12, '0')}`,
        childId: child.id,
        childName: child.name,
        referenceMonth,
        totalAmount: plan.defaultMonthlyAmount,
        dueDate: dueDate(plan.startDate, referenceMonth),
        status: 'OPEN',
        overdue: false,
        servicePlanId: plan.id,
        serviceDescription: plan.description,
        plannedSessions: plan.plannedSessions,
        effectiveSessions: plan.plannedSessions,
        payment: null,
        receipt: null,
      });
      return HttpResponse.json(plan, { status: 201 });
    },
  ),
  http.get('*/api/children/:childId/service-plans/current', ({ params }) => {
    const plan = servicePlans.find(
      (item) => item.childId === params.childId && item.status === 'ACTIVE',
    );
    return plan
      ? HttpResponse.json(plan)
      : problemResponse({
          title: 'Resource not found',
          status: 404,
          code: 'NOT_FOUND',
        });
  }),
  http.get('*/api/service-plans/:servicePlanId', ({ params }) => {
    const plan = servicePlans.find((item) => item.id === params.servicePlanId);
    return plan
      ? HttpResponse.json(plan)
      : problemResponse({
          title: 'Resource not found',
          status: 404,
          code: 'NOT_FOUND',
        });
  }),
  http.put(
    '*/api/service-plans/:servicePlanId',
    async ({ params, request }) => {
      const plan = servicePlans.find(
        (item) => item.id === params.servicePlanId,
      );
      if (!plan)
        return problemResponse({
          title: 'Resource not found',
          status: 404,
          code: 'NOT_FOUND',
        });
      const body = (await request.json()) as ServicePlanUpdateInput;
      if (
        !body.description?.trim() ||
        !body.plannedSessions ||
        body.plannedSessions < 1 ||
        !/^(?:[1-9]\d*\.\d{2}|0\.(?:\d[1-9]|[1-9]\d))$/.test(
          body.defaultMonthlyAmount?.amount ?? '',
        ) ||
        (body.endMonth && body.endMonth < plan.startDate.slice(0, 7))
      )
        return invalidServicePlanResponse(body);
      if (plan.status !== 'ACTIVE')
        return problemResponse({
          title: 'Conflict',
          status: 409,
          code: 'STATE_CONFLICT',
        });
      plan.description = body.description.trim();
      plan.endDate = monthEndDate(plan.startDate, body.endMonth ?? null);
      plan.plannedSessions = body.plannedSessions;
      plan.defaultMonthlyAmount = body.defaultMonthlyAmount;
      const child = children.find((item) => item.id === plan.childId);
      if (child?.currentServicePlan) {
        child.currentServicePlan = {
          ...child.currentServicePlan,
          description: plan.description,
        };
      }
      return HttpResponse.json(plan);
    },
  ),
  http.post('*/api/service-plans/:servicePlanId/cancel', ({ params }) => {
    const plan = servicePlans.find((item) => item.id === params.servicePlanId);
    if (!plan)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    if (plan.status !== 'ACTIVE')
      return problemResponse({
        title: 'Conflict',
        status: 409,
        code: 'STATE_CONFLICT',
      });
    plan.status = 'CANCELED';
    const child = children.find((item) => item.id === plan.childId);
    if (child) child.currentServicePlan = null;
    return HttpResponse.json(plan);
  }),
  http.post('*/api/service-plans/:servicePlanId/archive', ({ params }) => {
    const plan = servicePlans.find((item) => item.id === params.servicePlanId);
    if (!plan)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    if (plan.status !== 'ENDED' && plan.status !== 'CANCELED')
      return problemResponse({
        title: 'Conflict',
        status: 409,
        code: 'STATE_CONFLICT',
      });
    plan.status = 'ARCHIVED';
    return HttpResponse.json(plan);
  }),
  http.get('*/api/children', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const pageNumber = Number(params.get('page') ?? 0);
    const size = Number(params.get('size') ?? 20);
    const query = (params.get('query') ?? '').trim().toLocaleLowerCase();
    const archived = params.get('archived') === 'true';
    const result = children.filter(
      (child) =>
        child.archived === archived &&
        (!query || child.name.toLocaleLowerCase().includes(query)),
    );
    return HttpResponse.json(childPage(result, pageNumber, size));
  }),
  http.post('*/api/children', async ({ request }) => {
    const body = (await request.json()) as Partial<ChildInput>;
    if (
      !body.name?.trim() ||
      !body.birthDate?.trim() ||
      !body.guardian?.name?.trim() ||
      !body.guardian?.phone ||
      body.guardian.phone.trim().length < 8
    )
      return invalidChildResponse(body);
    const id = `00000000-0000-0000-0000-${String(children.length + 100).padStart(12, '0')}`;
    const child = childFixture({
      id,
      name: body.name.trim(),
      birthDate: body.birthDate.trim(),
      guardian: {
        name: body.guardian.name.trim(),
        phone: body.guardian.phone.trim(),
      },
      archived: false,
      canDelete: true,
      currentServicePlan: null,
    });
    children.push(child);
    return HttpResponse.json(child, { status: 201 });
  }),
  http.get('*/api/children/:childId', ({ params }) => {
    const child = children.find((item) => item.id === params.childId);
    return child
      ? HttpResponse.json(child)
      : problemResponse({
          title: 'Resource not found',
          status: 404,
          code: 'NOT_FOUND',
        });
  }),
  http.put('*/api/children/:childId', async ({ params, request }) => {
    const child = children.find((item) => item.id === params.childId);
    if (!child)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    const body = (await request.json()) as Partial<ChildInput>;
    if (
      !body.name?.trim() ||
      !body.birthDate?.trim() ||
      !body.guardian?.name?.trim() ||
      !body.guardian?.phone ||
      body.guardian.phone.trim().length < 8
    )
      return invalidChildResponse(body);
    child.name = body.name.trim();
    child.birthDate = body.birthDate.trim();
    child.guardian = {
      name: body.guardian.name.trim(),
      phone: body.guardian.phone.trim(),
    };
    child.guardianName = child.guardian.name;
    return HttpResponse.json(child);
  }),
  http.delete('*/api/children/:childId', ({ params }) => {
    const index = children.findIndex((item) => item.id === params.childId);
    if (index < 0)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    if (!children[index].canDelete)
      return problemResponse({
        title: 'Conflict',
        status: 409,
        code: 'FINANCIAL_HISTORY_CONFLICT',
      });
    children.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('*/api/children/:childId/archive', ({ params }) => {
    const child = children.find((item) => item.id === params.childId);
    if (!child)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    if (child.archived)
      return problemResponse({
        title: 'Conflict',
        status: 409,
        code: 'STATE_CONFLICT',
      });
    child.archived = true;
    child.canDelete = false;
    return HttpResponse.json(child);
  }),
  http.get('*/api/children/:childId/public-link', ({ params }) => {
    const child = children.find((item) => item.id === params.childId);
    return child
      ? HttpResponse.json(child.publicLink)
      : problemResponse({
          title: 'Resource not found',
          status: 404,
          code: 'NOT_FOUND',
        });
  }),
  http.post('*/api/children/:childId/public-link/regenerate', ({ params }) => {
    const child = children.find((item) => item.id === params.childId);
    if (!child)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    child.publicLink = childLink(child.id);
    return HttpResponse.json(child.publicLink);
  }),
  http.post('*/api/children/:childId/public-link/revoke', ({ params }) => {
    const child = children.find((item) => item.id === params.childId);
    if (!child)
      return problemResponse({
        title: 'Resource not found',
        status: 404,
        code: 'NOT_FOUND',
      });
    child.publicLink = {
      ...child.publicLink,
      active: false,
      shortUrl: null,
    };
    return HttpResponse.json(child.publicLink);
  }),
  http.get('*/api/dashboard', ({ request }) => {
    const month = new URL(request.url).searchParams.get('month') ?? '2026-08';
    return HttpResponse.json(summaryFor(month));
  }),
  http.get('*/api/monthly-confirmations', ({ request }) => {
    const month = new URL(request.url).searchParams.get('month') ?? '2026-08';
    return HttpResponse.json(pendingFor(month));
  }),
  http.get('*/api/monthly-charges', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const month = params.get('month');
    const paidMonth = params.get('paidMonth');
    const status = params.get('status');
    const overdue = params.get('overdue');
    const sort = params.get('sort');
    let result = charges.filter(
      (charge) =>
        (!month || charge.referenceMonth === month) &&
        (!paidMonth ||
          (charge.status === 'PAID' && charge.paidOn?.startsWith(paidMonth))) &&
        (!status || charge.status === status) &&
        (overdue === null || String(charge.overdue) === overdue),
    );
    if (month === '2026-01' && !paidMonth) result = [];
    if (sort === 'dueDate,asc')
      result.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    if (sort === 'paidOn,desc')
      result.sort((a, b) => (b.paidOn ?? '').localeCompare(a.paidOn ?? ''));
    return HttpResponse.json(
      page(result.slice(0, Number(params.get('size') ?? 20))),
    );
  }),
  http.get('*/api/monthly-charges/:monthlyChargeId', ({ params }) => {
    const charge = charges.find((item) => item.id === params.monthlyChargeId);
    return charge
      ? HttpResponse.json(charge)
      : problemResponse({
          title: 'Resource not found',
          status: 404,
          code: 'NOT_FOUND',
        });
  }),
  http.post(
    '*/api/service-plans/:servicePlanId/monthly-confirmations',
    async ({ params, request }) => {
      const body = (await request.json()) as {
        referenceMonth: string;
        effectiveSessions: number;
        totalAmount: { amount: string; currency: 'BRL' };
      };
      disabledPending.add(String(params.servicePlanId));
      const charge: Charge = {
        id: `00000000-0000-0000-0000-${String(charges.length + 100).padStart(12, '0')}`,
        childId: '00000000-0000-0000-0000-000000000014',
        childName: 'Davi Costa',
        referenceMonth: body.referenceMonth,
        totalAmount: body.totalAmount,
        dueDate: `${body.referenceMonth}-10`,
        status: 'OPEN',
        overdue: false,
        servicePlanId: String(params.servicePlanId),
        serviceDescription: 'Atendimento psicopedagógico',
        plannedSessions: body.effectiveSessions,
        effectiveSessions: body.effectiveSessions,
        payment: null,
        receipt: null,
      };
      charges.push(charge);
      return HttpResponse.json(charge, { status: 201 });
    },
  ),
  http.post(
    '*/api/service-plans/:servicePlanId/monthly-pauses',
    async ({ params, request }) => {
      const body = (await request.json()) as {
        referenceMonth: string;
        reason?: string;
      };
      disabledPending.add(String(params.servicePlanId));
      return HttpResponse.json(
        {
          id: '00000000-0000-0000-0000-000000000099',
          servicePlanId: String(params.servicePlanId),
          referenceMonth: body.referenceMonth,
          reason: body.reason ?? null,
          createdAt: '2026-08-03T12:00:00Z',
        },
        { status: 201 },
      );
    },
  ),
  http.patch(
    '*/api/monthly-charges/:monthlyChargeId',
    async ({ params, request }) => {
      const body = (await request.json()) as {
        effectiveSessions: number;
        totalAmount: { amount: string; currency: 'BRL' };
      };
      const charge = charges.find((item) => item.id === params.monthlyChargeId);
      if (!charge || charge.status !== 'OPEN')
        return problemResponse({
          title: 'Conflict',
          status: 409,
          code: 'STATE_CONFLICT',
        });
      charge.effectiveSessions = body.effectiveSessions;
      charge.totalAmount = body.totalAmount;
      return HttpResponse.json(charge);
    },
  ),
  http.post('*/api/monthly-charges/:monthlyChargeId/cancel', ({ params }) => {
    const charge = charges.find((item) => item.id === params.monthlyChargeId);
    if (!charge || charge.status !== 'OPEN')
      return problemResponse({
        title: 'Conflict',
        status: 409,
        code: 'STATE_CONFLICT',
      });
    charge.status = 'CANCELED';
    return HttpResponse.json(charge);
  }),
  http.post(
    '*/api/monthly-charges/:monthlyChargeId/payment',
    async ({ params, request }) => {
      const body = (await request.json()) as {
        paidOn: string;
        irreversibleConfirmation: true;
      };
      const charge = charges.find((item) => item.id === params.monthlyChargeId);
      if (!charge || charge.status !== 'OPEN' || !body.irreversibleConfirmation)
        return problemResponse({
          title: 'Conflict',
          status: 409,
          code: 'STATE_CONFLICT',
        });
      charge.status = 'PAID';
      charge.overdue = false;
      charge.paidOn = body.paidOn;
      charge.payment = {
        id: `payment-${charge.id}`,
        paidOn: body.paidOn,
        amount: charge.totalAmount,
        createdAt: '2026-08-03T12:00:00Z',
      };
      charge.receipt = {
        id: `receipt-${charge.id}`,
        receiptNumber: `REC-${charge.id.slice(-3)}`,
      };
      return HttpResponse.json(
        {
          monthlyCharge: charge,
          payment: charge.payment,
          receipt: {
            id: charge.receipt.id,
            receiptNumber: charge.receipt.receiptNumber,
            childName: charge.childName,
            guardianName: 'Responsável',
            referenceMonth: charge.referenceMonth,
            effectiveSessions: charge.effectiveSessions,
            serviceDescription: charge.serviceDescription,
            amount: charge.totalAmount,
            paidOn: body.paidOn,
            professional: {},
            signatureImageUrl: null,
          },
        },
        { status: 201 },
      );
    },
  ),
];

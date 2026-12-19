const request = require('supertest');
const { createApp } = require('../../src/app');
const { fixedClock } = require('../../src/clock');
const { CustomerRepository } = require('../../src/repositories/CustomerRepository');
const { BudgetRepository } = require('../../src/repositories/BudgetRepository');
const { BudgetStatus } = require('../../src/domain/Budget');

// Pruebas HTTP de la HU-09 · Aprobar o rechazar presupuesto (CU-07).
// Comprueban el endpoint completo (ruta, servicio y repositorios) con Supertest,
// sin arrancar el servidor. Cada prueba crea la aplicación con sus propios datos.

const DEFAULT_NOW = '2026-12-16T10:00:00Z';
const DEFAULT_ISSUED_AT = '2026-12-10T10:00:00Z';

function baseBudget(changes = {}) {
  return {
    id: 1,
    entryOrder: 1,
    customer: 1,
    vehicle: 1,
    version: 1,
    status: BudgetStatus.PENDING,
    lines: [
      { type: 'MANO_OBRA', description: 'Cambio de pastillas', hours: 2, hourlyRate: 45 },
      { type: 'RECAMBIO', description: 'Pastillas de freno', quantity: 1, unitPrice: 55 },
    ],
    issuedAt: DEFAULT_ISSUED_AT,
    diagnosticFee: null,
    decisions: [],
    ...changes,
  };
}

function buildApp({
  initialBudgets = [baseBudget()],
  now = DEFAULT_NOW,
  validityDays = 15,
  diagnosticFee = 25,
} = {}) {
  return createApp({
    customers: new CustomerRepository([
      { id: 1, name: 'Marta Gil Soler', type: 'PARTICULAR' },
      {
        id: 2,
        name: 'Transportes Ruiz S.L.',
        type: 'EMPRESA',
        cif: 'B12345678',
        authorizedPeople: ['Ana Ruiz', 'Carlos Ruiz'],
      },
    ]),
    budgets: new BudgetRepository(initialBudgets),
    parameters: { validityDays, diagnosticFee },
    clock: fixedClock(now),
  });
}

const approveBody = {
  decision: BudgetStatus.APPROVED,
  channel: 'WHATSAPP',
  person: 'Marta Gil Soler',
};

describe('HU-09 · POST /budgets/:id/decisions', () => {
  test('HU-09 CA1 · responde 201 al aprobar un presupuesto particular pendiente', async () => {
    const response = await request(buildApp())
      .post('/budgets/1/decisions')
      .send(approveBody);

    expect(response.status).toBe(201);
    expect(response.body.result).toBe('REGISTRADA');
    expect(response.body.budget.status).toBe(BudgetStatus.APPROVED);
    expect(response.body.budget.diagnosticFee).toBeNull();
    expect(response.body.budget.decisions).toEqual([
      {
        decision: BudgetStatus.APPROVED,
        channel: 'WHATSAPP',
        person: 'Marta Gil Soler',
        date: '2026-12-16T10:00:00.000Z',
      },
    ]);
  });

  test('HU-09 CA1 · responde 201 cuando aprueba una persona autorizada de flota', async () => {
    const app = buildApp({ initialBudgets: [baseBudget({ customer: 2, vehicle: 2 })] });

    const response = await request(app)
      .post('/budgets/1/decisions')
      .send({ ...approveBody, person: 'Ana Ruiz' });

    expect(response.status).toBe(201);
    expect(response.body.budget.status).toBe(BudgetStatus.APPROVED);
  });

  test('HU-09 CA1 · responde 403 si decide una persona no autorizada de flota', async () => {
    const app = buildApp({ initialBudgets: [baseBudget({ customer: 2, vehicle: 2 })] });

    const response = await request(app)
      .post('/budgets/1/decisions')
      .send({ ...approveBody, person: 'Luis Pérez' });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      reason: 'La persona no está autorizada para decidir presupuestos de esta empresa',
    });
  });

  test('HU-09 CA1 · responde 201 al aprobar justo a los 15 días de validez (RN-18)', async () => {
    const app = buildApp({
      initialBudgets: [baseBudget({ issuedAt: '2026-12-01T10:00:00Z' })],
      now: '2026-12-16T10:00:00Z',
    });

    const response = await request(app).post('/budgets/1/decisions').send(approveBody);

    expect(response.status).toBe(201);
    expect(response.body.budget.status).toBe(BudgetStatus.APPROVED);
  });

  test('HU-09 CA1 · responde 409 al aprobar con 16 días desde la emisión (RN-18)', async () => {
    const app = buildApp({
      initialBudgets: [baseBudget({ issuedAt: '2026-12-01T10:00:00Z' })],
      now: '2026-12-17T10:00:00Z',
    });

    const response = await request(app).post('/budgets/1/decisions').send(approveBody);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      reason: 'El presupuesto ha superado el plazo de validez de 15 días',
    });
  });

  test('HU-09 CA1 · responde 400 al aprobar un presupuesto sin líneas', async () => {
    const app = buildApp({ initialBudgets: [baseBudget({ lines: [] })] });

    const response = await request(app).post('/budgets/1/decisions').send(approveBody);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El presupuesto no tiene líneas' });
  });

  test('HU-09 CA2 · responde 201 al rechazar y fija 25 € de diagnóstico', async () => {
    const response = await request(buildApp())
      .post('/budgets/1/decisions')
      .send({ ...approveBody, decision: BudgetStatus.REJECTED, channel: 'LLAMADA' });

    expect(response.status).toBe(201);
    expect(response.body.result).toBe('REGISTRADA');
    expect(response.body.budget.status).toBe(BudgetStatus.REJECTED);
    expect(response.body.budget.diagnosticFee).toBe(25);
  });

  test('HU-09 CA2 · responde 403 si rechaza una persona no autorizada de flota', async () => {
    const app = buildApp({ initialBudgets: [baseBudget({ customer: 2, vehicle: 2 })] });

    const response = await request(app)
      .post('/budgets/1/decisions')
      .send({
        decision: BudgetStatus.REJECTED,
        channel: 'CORREO',
        person: 'Luis Pérez',
      });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      reason: 'La persona no está autorizada para decidir presupuestos de esta empresa',
    });
  });

  test('HU-09 CA3 · responde 409 si el presupuesto ya está decidido (RNF-03)', async () => {
    const app = buildApp();
    await request(app).post('/budgets/1/decisions').send(approveBody);

    const response = await request(app)
      .post('/budgets/1/decisions')
      .send({ ...approveBody, decision: BudgetStatus.REJECTED, channel: 'CORREO' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      reason: 'El presupuesto ya no está pendiente de decisión',
    });
  });

  test('HU-09 CA4 · responde 201 al rechazar tras cambios previos conservando el historial', async () => {
    const previousDecision = {
      decision: 'CHANGES_REQUESTED',
      channel: 'LLAMADA',
      person: 'Marta Gil Soler',
      date: '2026-12-11T09:00:00.000Z',
    };
    const app = buildApp({
      initialBudgets: [baseBudget({ decisions: [previousDecision] })],
    });

    const response = await request(app)
      .post('/budgets/1/decisions')
      .send({ ...approveBody, decision: BudgetStatus.REJECTED, channel: 'CORREO' });

    expect(response.status).toBe(201);
    expect(response.body.budget.status).toBe(BudgetStatus.REJECTED);
    expect(response.body.budget.diagnosticFee).toBe(25);
    expect(response.body.budget.decisions).toEqual([
      previousDecision,
      {
        decision: BudgetStatus.REJECTED,
        channel: 'CORREO',
        person: 'Marta Gil Soler',
        date: '2026-12-16T10:00:00.000Z',
      },
    ]);
  });

  test('HU-09 · responde 404 si el presupuesto no existe', async () => {
    const response = await request(buildApp())
      .post('/budgets/999/decisions')
      .send(approveBody);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'El presupuesto no existe' });
  });

  test.each([
    ['decisión inválida', { ...approveBody, decision: 'CHANGES_REQUESTED' }],
    ['canal inválido', { ...approveBody, channel: 'SMS' }],
    ['persona en blanco', { ...approveBody, person: '   ' }],
  ])('HU-09 · responde 400 por datos inválidos (%s)', async (_label, payload) => {
    const response = await request(buildApp())
      .post('/budgets/1/decisions')
      .send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la decisión o no son válidos' });
  });

  test('HU-09 · responde 400 a una petición sin cuerpo', async () => {
    const response = await request(buildApp()).post('/budgets/1/decisions');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la decisión o no son válidos' });
  });

  test('HU-09 · responde 400 si el cuerpo no es JSON válido', async () => {
    const response = await request(buildApp())
      .post('/budgets/1/decisions')
      .set('Content-Type', 'application/json')
      .send('{ invalido');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El cuerpo de la petición no es JSON válido' });
  });
});

describe('HU-09 · GET /budgets/:id y GET /budgets/:id/diagnostic-fee', () => {
  test('HU-09 CA3 · responde 200 con un presupuesto pendiente sin decisiones', async () => {
    const response = await request(buildApp()).get('/budgets/1');

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(1);
    expect(response.body.status).toBe(BudgetStatus.PENDING);
    expect(response.body.diagnosticFee).toBeNull();
    expect(response.body.decisions).toEqual([]);
  });

  test('HU-09 CA3 · responde 404 al consultar un presupuesto inexistente', async () => {
    const response = await request(buildApp()).get('/budgets/999');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'El presupuesto no existe' });
  });

  test('HU-09 CA2 · responde 200 con el cargo de diagnóstico si está rechazado', async () => {
    const app = buildApp();
    await request(app)
      .post('/budgets/1/decisions')
      .send({ ...approveBody, decision: BudgetStatus.REJECTED });

    const response = await request(app).get('/budgets/1/diagnostic-fee');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ budgetId: 1, diagnosticFee: 25 });
  });

  test('HU-09 CA2 · responde 409 al pedir el cargo si el presupuesto no está rechazado', async () => {
    const app = buildApp();

    const pendingResponse = await request(app).get('/budgets/1/diagnostic-fee');
    expect(pendingResponse.status).toBe(409);
    expect(pendingResponse.body).toEqual({
      reason: 'El cargo de diagnóstico solo aplica a presupuestos rechazados',
    });

    await request(app).post('/budgets/1/decisions').send(approveBody);
    const approvedResponse = await request(app).get('/budgets/1/diagnostic-fee');
    expect(approvedResponse.status).toBe(409);
    expect(approvedResponse.body).toEqual({
      reason: 'El cargo de diagnóstico solo aplica a presupuestos rechazados',
    });
  });

  test('HU-09 CA2 · responde 404 al pedir el cargo de un presupuesto inexistente', async () => {
    const response = await request(buildApp()).get('/budgets/999/diagnostic-fee');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'El presupuesto no existe' });
  });
});
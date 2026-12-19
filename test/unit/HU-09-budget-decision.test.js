const { fixedClock } = require('../../src/clock');
const { CustomerRepository } = require('../../src/repositories/CustomerRepository');
const { BudgetRepository } = require('../../src/repositories/BudgetRepository');
const { BudgetService } = require('../../src/services/BudgetService');
const { BudgetStatus } = require('../../src/domain/Budget');

// Pruebas unitarias de la HU-09 · Aprobar o rechazar presupuesto (CU-07).
// Cada prueba prepara sus propios datos y fija el reloj.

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

function setUp({
  initialBudgets = [baseBudget()],
  now = DEFAULT_NOW,
  validityDays = 15,
  diagnosticFee = 25,
} = {}) {
  const customers = new CustomerRepository([
    { id: 1, name: 'Marta Gil Soler', type: 'PARTICULAR' },
    {
      id: 2,
      name: 'Transportes Ruiz S.L.',
      type: 'EMPRESA',
      cif: 'B12345678',
      authorizedPeople: ['Ana Ruiz', 'Carlos Ruiz'],
    },
  ]);
  const budgets = new BudgetRepository(initialBudgets);
  const parameters = { validityDays, diagnosticFee };
  const clock = fixedClock(now);
  const service = new BudgetService({
    budgets, customers, parameters, clock,
  });
  return { service, budgets };
}

function decisionRequest(changes = {}) {
  return {
    decision: BudgetStatus.APPROVED,
    channel: 'WHATSAPP',
    person: 'Marta Gil Soler',
    ...changes,
  };
}

describe('HU-09 · Aprobar o rechazar presupuesto (servicio)', () => {
  test('HU-09 CA1 · aprueba un presupuesto pendiente y conserva fecha, canal y persona', () => {
    const { service } = setUp();

    const outcome = service.registerDecision(1, decisionRequest());

    expect(outcome.result).toBe('REGISTRADA');
    expect(outcome.budget.status).toBe(BudgetStatus.APPROVED);
    expect(outcome.budget.diagnosticFee).toBeNull();
    expect(outcome.budget.total()).toBe(145);
    expect(outcome.budget.decisions).toEqual([
      {
        decision: BudgetStatus.APPROVED,
        channel: 'WHATSAPP',
        person: 'Marta Gil Soler',
        date: '2026-12-16T10:00:00.000Z',
      },
    ]);
  });

  test('HU-09 CA1 · permite aprobar a una persona autorizada de una empresa con flota', () => {
    const { service } = setUp({
      initialBudgets: [baseBudget({ customer: 2, vehicle: 2 })],
    });

    const outcome = service.registerDecision(1, decisionRequest({ person: '  ana ruiz  ' }));

    expect(outcome.result).toBe('REGISTRADA');
    expect(outcome.budget.status).toBe(BudgetStatus.APPROVED);
    expect(outcome.budget.decisions[0].person).toBe('ana ruiz');
  });

  test('HU-09 CA1 · rechaza aprobar por una persona no autorizada en empresa con flota', () => {
    const { service, budgets } = setUp({
      initialBudgets: [baseBudget({ customer: 2, vehicle: 2 })],
    });

    expect(() => service.registerDecision(1, decisionRequest({ person: 'Luis Pérez' })))
      .toThrow('La persona no está autorizada para decidir presupuestos de esta empresa');
    expect(budgets.get(1).status).toBe(BudgetStatus.PENDING);
    expect(budgets.get(1).decisions).toHaveLength(0);
  });

  test.each([
    ['14 días', '2026-12-15T10:00:00Z', true],
    ['15 días exactos', '2026-12-16T10:00:00Z', true],
    ['15 días y 1 segundo', '2026-12-16T10:00:01Z', false],
    ['16 días', '2026-12-17T10:00:00Z', false],
  ])('HU-09 CA1 · validez de %s (%s) al aprobar: aceptada = %s', (_label, now, accepted) => {
    const { service, budgets } = setUp({
      initialBudgets: [baseBudget({ issuedAt: '2026-12-01T10:00:00Z' })],
      now,
    });

    const run = () => service.registerDecision(1, decisionRequest());

    if (accepted) {
      expect(run().budget.status).toBe(BudgetStatus.APPROVED);
    } else {
      expect(run).toThrow('El presupuesto ha superado el plazo de validez de 15 días');
      expect(budgets.get(1).status).toBe(BudgetStatus.PENDING);
      expect(budgets.get(1).decisions).toHaveLength(0);
    }
  });

  test('HU-09 CA1 · rechaza aprobar un presupuesto sin líneas', () => {
    const { service, budgets } = setUp({
      initialBudgets: [baseBudget({ lines: [] })],
    });

    expect(() => service.registerDecision(1, decisionRequest()))
      .toThrow('El presupuesto no tiene líneas');
    expect(budgets.get(1).status).toBe(BudgetStatus.PENDING);
  });

  test('HU-09 CA2 · rechaza un presupuesto pendiente y registra 25 € de diagnóstico', () => {
    const { service } = setUp();

    const outcome = service.registerDecision(
      1,
      decisionRequest({ decision: BudgetStatus.REJECTED, channel: 'LLAMADA' }),
    );

    expect(outcome.result).toBe('REGISTRADA');
    expect(outcome.budget.status).toBe(BudgetStatus.REJECTED);
    expect(outcome.budget.diagnosticFee).toBe(25);
    expect(outcome.budget.decisions).toEqual([
      {
        decision: BudgetStatus.REJECTED,
        channel: 'LLAMADA',
        person: 'Marta Gil Soler',
        date: '2026-12-16T10:00:00.000Z',
      },
    ]);
  });

  test('HU-09 CA2 · lee el importe del diagnóstico desde parameters (ADR-03)', () => {
    const { service } = setUp({ diagnosticFee: 35 });

    const outcome = service.registerDecision(
      1,
      decisionRequest({ decision: BudgetStatus.REJECTED }),
    );

    expect(outcome.budget.diagnosticFee).toBe(35);
    expect(service.getDiagnosticFee(1)).toEqual({ budgetId: 1, diagnosticFee: 35 });
  });

  test('HU-09 CA2 · rechaza consultar cargo de diagnóstico si el presupuesto no está rechazado', () => {
    const { service } = setUp();

    expect(() => service.getDiagnosticFee(1))
      .toThrow('El cargo de diagnóstico solo aplica a presupuestos rechazados');

    service.registerDecision(1, decisionRequest());
    expect(() => service.getDiagnosticFee(1))
      .toThrow('El cargo de diagnóstico solo aplica a presupuestos rechazados');
  });

  test('HU-09 CA2 · rechaza el rechazo por una persona no autorizada en empresa con flota', () => {
    const { service, budgets } = setUp({
      initialBudgets: [baseBudget({ customer: 2, vehicle: 2 })],
    });

    expect(() => service.registerDecision(
      1,
      decisionRequest({ decision: BudgetStatus.REJECTED, person: 'Luis Pérez' }),
    )).toThrow('La persona no está autorizada para decidir presupuestos de esta empresa');
    expect(budgets.get(1).status).toBe(BudgetStatus.PENDING);
    expect(budgets.get(1).diagnosticFee).toBeNull();
  });

  test('HU-09 CA3 · consulta un presupuesto pendiente sin decisiones previas', () => {
    const { service } = setUp();

    const budget = service.getBudget(1);

    expect(budget.id).toBe(1);
    expect(budget.status).toBe(BudgetStatus.PENDING);
    expect(budget.diagnosticFee).toBeNull();
    expect(budget.decisions).toEqual([]);
  });

  test('HU-09 CA3 · falla al consultar un presupuesto o su cargo si no existe', () => {
    const { service } = setUp();

    expect(() => service.getBudget(999)).toThrow('El presupuesto no existe');
    expect(() => service.getDiagnosticFee(999)).toThrow('El presupuesto no existe');
  });

  test('HU-09 CA3 · impide sobrescribir una decisión ya registrada (RNF-03)', () => {
    const { service, budgets } = setUp();
    service.registerDecision(1, decisionRequest());

    expect(() => service.registerDecision(
      1,
      decisionRequest({ decision: BudgetStatus.REJECTED, channel: 'CORREO' }),
    )).toThrow('El presupuesto ya no está pendiente de decisión');
    expect(budgets.get(1).status).toBe(BudgetStatus.APPROVED);
    expect(budgets.get(1).decisions).toHaveLength(1);
  });

  test('HU-09 CA4 · rechaza tras peticiones de cambios previas conservando el historial y cobrando 25 €', () => {
    const previousDecision = {
      decision: 'CHANGES_REQUESTED',
      channel: 'LLAMADA',
      person: 'Marta Gil Soler',
      date: '2026-12-11T09:00:00.000Z',
    };
    const { service } = setUp({
      initialBudgets: [baseBudget({ decisions: [previousDecision] })],
    });

    const outcome = service.registerDecision(
      1,
      decisionRequest({ decision: BudgetStatus.REJECTED, channel: 'CORREO' }),
    );

    expect(outcome.result).toBe('REGISTRADA');
    expect(outcome.budget.status).toBe(BudgetStatus.REJECTED);
    expect(outcome.budget.diagnosticFee).toBe(25);
    expect(outcome.budget.decisions).toEqual([
      previousDecision,
      {
        decision: BudgetStatus.REJECTED,
        channel: 'CORREO',
        person: 'Marta Gil Soler',
        date: '2026-12-16T10:00:00.000Z',
      },
    ]);
  });

  test('HU-09 · falla al registrar decisión sobre un presupuesto inexistente', () => {
    const { service } = setUp();

    expect(() => service.registerDecision(999, decisionRequest()))
      .toThrow('El presupuesto no existe');
  });

  test.each([
    ['sin cuerpo', undefined],
    ['decisión ausente', { channel: 'WHATSAPP', person: 'Marta Gil Soler' }],
    ['decisión inválida', decisionRequest({ decision: 'CHANGES_REQUESTED' })],
    ['canal ausente', { decision: BudgetStatus.APPROVED, person: 'Marta Gil Soler' }],
    ['canal inválido', decisionRequest({ channel: 'SMS' })],
    ['persona ausente', { decision: BudgetStatus.APPROVED, channel: 'WHATSAPP' }],
    ['persona en blanco', decisionRequest({ person: '   ' })],
    ['persona no texto', decisionRequest({ person: 123 })],
  ])('HU-09 · rechaza entrada inválida (%s)', (_label, payload) => {
    const { service, budgets } = setUp();

    expect(() => service.registerDecision(1, payload))
      .toThrow('Faltan datos de la decisión o no son válidos');
    expect(budgets.get(1).status).toBe(BudgetStatus.PENDING);
  });
});
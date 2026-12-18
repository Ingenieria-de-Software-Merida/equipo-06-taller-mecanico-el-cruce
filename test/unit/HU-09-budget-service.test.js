const { BudgetService } = require('../../src/services/BudgetService');
const { BudgetRepository } = require('../../src/repositories/BudgetRepository');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { BusinessRuleError } = require('../../src/domain/BusinessRuleError');

// Pruebas unitarias del servicio «Elaborar presupuesto» (SDD 2.4, 5.3 y ADR-03).
// Pasos 3 a 6 del caso de uso: horas y tarifa, recambios y precios, cálculo del importe,
// revisión y guardado por el jefe de taller. Cada prueba prepara sus propios datos.

// Servicio nuevo para cada prueba: la orden de entrada 1, dos recambios del almacén y
// la tarifa de 45 €/h como parámetro de negocio (ADR-03).
function setUp({ parameters = { hourlyRate: 45 }, initialBudgets = [] } = {}) {
  const entryOrders = new InMemoryRepository([{ id: 1, customer: 1, vehicle: 1 }]);
  const parts = new InMemoryRepository([
    { id: 1, reference: 'FIL-001', description: 'Filtro de aceite', price: 12.5, stock: 10 },
    { id: 2, reference: 'PAS-014', description: 'Pastillas de freno', price: 38, stock: 4 },
  ]);
  const budgets = new BudgetRepository(initialBudgets);
  const service = new BudgetService({
    entryOrders, parts, budgets, parameters,
  });
  return { service, budgets };
}

// Una solicitud válida: la del CA2 (3 h y 2 filtros a 12,50 €). Cada prueba cambia solo
// lo que necesita.
function budgetRequest(changes = {}) {
  return {
    entryOrder: 1,
    laborHours: 3,
    hourlyRate: 45,
    parts: [{ description: 'Filtro de aceite', quantity: 2, unitPrice: 12.5 }],
    ...changes,
  };
}

function rejection(action) {
  try {
    action();
  } catch (error) {
    return error;
  }
  return null;
}

describe('HU-XX · BudgetService.preview (paso 5: el sistema calcula el importe)', () => {
  test('HU-XX CA2 · calcula 135 € de mano de obra + 25 € de recambios = 160 €', () => {
    const { service } = setUp();

    const budget = service.preview(budgetRequest());

    expect(budget.total()).toBe(160);
    expect(budget.lines.map((line) => line.subtotal())).toEqual([135, 25]);
  });

  test('HU-XX CA5 · no guarda nada: calcular no es guardar', () => {
    const { service, budgets } = setUp();

    const budget = service.preview(budgetRequest());

    expect(budget.id).toBeUndefined();
    expect(budgets.findAll()).toHaveLength(0);
  });

  test('HU-XX CA1 · sin tarifa en la solicitud aplica la del parámetro (45 €/h)', () => {
    const { service } = setUp();

    const budget = service.preview(budgetRequest({ hourlyRate: undefined, parts: [] }));

    expect(budget.hourlyRate).toBe(45);
    expect(budget.total()).toBe(135);
  });

  test('HU-XX CA1 · si el parámetro cambia, la siguiente tarifa por defecto también', () => {
    const { service } = setUp({ parameters: { hourlyRate: 50 } });

    const budget = service.preview(budgetRequest({ hourlyRate: undefined, parts: [] }));

    expect(budget.total()).toBe(150);
  });

  test('HU-XX CA1 · una tarifa distinta de la habitual se respeta', () => {
    const { service } = setUp();

    const budget = service.preview(budgetRequest({ hourlyRate: 60, parts: [] }));

    expect(budget.total()).toBe(180);
  });

  test('HU-XX CA2 · un recambio del almacén toma su descripción y su precio del catálogo', () => {
    const { service } = setUp();

    const budget = service.preview(budgetRequest({
      laborHours: undefined,
      parts: [{ part: 2, quantity: 2 }],
    }));

    expect(budget.total()).toBe(76);
    expect(budget.lines[0]).toMatchObject({ description: 'Pastillas de freno', unitPrice: 38, part: 2 });
  });

  test('HU-XX CA2 · el precio escrito por el jefe de taller manda sobre el del catálogo', () => {
    const { service } = setUp();

    const budget = service.preview(budgetRequest({
      laborHours: undefined,
      parts: [{ part: 2, quantity: 1, unitPrice: 40 }],
    }));

    expect(budget.total()).toBe(40);
  });

  test('HU-XX CA2 · admite solo recambios, sin mano de obra', () => {
    const { service } = setUp();

    const budget = service.preview(budgetRequest({ laborHours: undefined }));

    expect(budget.total()).toBe(25);
  });
});

describe('HU-XX · BudgetService.preview · rechazos (CA3)', () => {
  test.each([
    ['sin orden de entrada', { entryOrder: undefined }, 400, 'La orden de entrada no existe'],
    ['con una orden de entrada que no existe', { entryOrder: 99 }, 400, 'La orden de entrada no existe'],
    ['con 0 horas', { laborHours: 0 }, 400, 'Las horas de mano de obra deben ser un número mayor que 0'],
    ['con horas negativas', { laborHours: -2 }, 400, 'Las horas de mano de obra deben ser un número mayor que 0'],
    ['con horas que no son un número', { laborHours: 'tres' }, 400, 'Las horas de mano de obra deben ser un número mayor que 0'],
    ['con tarifa 0', { hourlyRate: 0 }, 400, 'La tarifa por hora debe ser un número mayor que 0'],
    ['sin ninguna línea', { laborHours: undefined, parts: [] }, 400, 'El presupuesto necesita al menos una línea'],
    ['con los recambios fuera de una lista', { parts: 'filtro' }, 400, 'Los recambios deben ir en una lista'],
    ['con un recambio de cantidad 0', { parts: [{ description: 'Filtro', quantity: 0, unitPrice: 5 }] }, 400, 'La cantidad de cada recambio debe ser un entero mayor que 0'],
    ['con un recambio sin precio', { parts: [{ description: 'Filtro', quantity: 1 }] }, 400, 'El precio de cada recambio debe ser un número mayor que 0'],
    ['con un recambio sin descripción ni id', { parts: [{ quantity: 1, unitPrice: 5 }] }, 400, 'Cada recambio necesita una descripción'],
    ['con un recambio del almacén que no existe', { parts: [{ part: 99, quantity: 1 }] }, 400, 'El recambio 99 no existe en el almacén'],
  ])('HU-XX CA3 · rechaza una solicitud %s', (name, changes, status, reason) => {
    const { service } = setUp();

    const error = rejection(() => service.preview(budgetRequest(changes)));

    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.status).toBe(status);
    expect(error.message).toBe(reason);
  });

  test('HU-XX CA3 · una solicitud vacía se rechaza con 400, sin romper', () => {
    const { service } = setUp();

    expect(rejection(() => service.preview())).toMatchObject({ status: 400 });
  });
});

describe('HU-XX · BudgetService.create (paso 6: el jefe de taller guarda)', () => {
  test('HU-XX CA4 · guarda el presupuesto PENDIENTE con su id y su total', () => {
    const { service, budgets } = setUp();

    const budget = service.create(budgetRequest());

    expect(budget).toMatchObject({ id: 1, entryOrder: 1, version: 1, status: 'PENDING' });
    expect(budget.total()).toBe(160);
    expect(budgets.findById(1)).toBe(budget);
  });

  test('HU-XX CA4 · un segundo presupuesto de la misma orden es la versión 2', () => {
    const { service } = setUp();

    service.create(budgetRequest());
    const second = service.create(budgetRequest({ laborHours: 4 }));

    expect(second.version).toBe(2);
  });

  test('HU-XX CA4 · una solicitud inválida no guarda nada', () => {
    const { service, budgets } = setUp();

    expect(rejection(() => service.create(budgetRequest({ laborHours: 0 })))).not.toBeNull();
    expect(budgets.findAll()).toHaveLength(0);
  });
});

describe('HU-XX · BudgetService.get (revisar un presupuesto guardado)', () => {
  test('HU-XX CA4 · devuelve el presupuesto guardado', () => {
    const { service } = setUp();
    const saved = service.create(budgetRequest());

    expect(service.get(saved.id)).toBe(saved);
  });

  test('HU-XX CA4 · un presupuesto que no existe es un 404', () => {
    const { service } = setUp();

    expect(rejection(() => service.get(42))).toMatchObject({ status: 404, message: 'El presupuesto no existe' });
  });
});

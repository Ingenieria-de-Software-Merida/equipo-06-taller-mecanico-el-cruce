const { Budget, BudgetStatus } = require('../../src/domain/Budget');
const { LaborLine, PartLine } = require('../../src/domain/BudgetLine');
const { BusinessRuleError } = require('../../src/domain/BusinessRuleError');

// Pruebas unitarias del dominio del presupuesto (SDD 2.1 y 2.4): Presupuesto,
// LineaManoObra y LineaRecambio. Pasos 3 a 5 del caso de uso «Elaborar presupuesto».
// Cada prueba crea sus propios objetos, sin servicio ni repositorios.

describe('HU-XX · LaborLine (mano de obra)', () => {
  test('HU-XX CA1 · 3 horas a 45 €/h son 135 € de mano de obra', () => {
    expect(new LaborLine({ hours: 3, hourlyRate: 45 }).subtotal()).toBe(135);
  });

  test('HU-XX CA1 · admite horas con decimales: 1,5 h a 45 €/h son 67,50 €', () => {
    expect(new LaborLine({ hours: 1.5, hourlyRate: 45 }).subtotal()).toBe(67.5);
  });

  test.each([
    ['cero horas', { hours: 0, hourlyRate: 45 }],
    ['horas negativas', { hours: -1, hourlyRate: 45 }],
    ['tarifa cero', { hours: 2, hourlyRate: 0 }],
    ['horas que no son un número', { hours: '2', hourlyRate: 45 }],
  ])('HU-XX CA3 · rechaza %s con 400', (name, data) => {
    expect(() => new LaborLine(data)).toThrow(BusinessRuleError);
    expect(() => new LaborLine(data)).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe('HU-XX · PartLine (recambio)', () => {
  test('HU-XX CA2 · 2 unidades a 12,50 € son 25 €', () => {
    const line = new PartLine({ description: 'Filtro de aceite', quantity: 2, unitPrice: 12.5 });
    expect(line.subtotal()).toBe(25);
  });

  test('HU-XX CA2 · redondea el subtotal a céntimos: 3 unidades a 0,10 € son 0,30 €', () => {
    expect(new PartLine({ description: 'Junta', quantity: 3, unitPrice: 0.1 }).subtotal()).toBe(0.3);
  });

  test.each([
    ['cantidad cero', { description: 'Junta', quantity: 0, unitPrice: 5 }],
    ['cantidad negativa', { description: 'Junta', quantity: -2, unitPrice: 5 }],
    ['cantidad con decimales', { description: 'Junta', quantity: 1.5, unitPrice: 5 }],
    ['precio cero', { description: 'Junta', quantity: 1, unitPrice: 0 }],
    ['precio negativo', { description: 'Junta', quantity: 1, unitPrice: -5 }],
    ['sin descripción', { description: '  ', quantity: 1, unitPrice: 5 }],
  ])('HU-XX CA3 · rechaza %s con 400', (name, data) => {
    expect(() => new PartLine(data)).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe('HU-XX · Budget (presupuesto)', () => {
  const labor = () => new LaborLine({ hours: 3, hourlyRate: 45 });
  const part = () => new PartLine({ description: 'Filtro de aceite', quantity: 2, unitPrice: 12.5 });

  test('HU-XX CA2 · nace PENDIENTE, en su versión 1 y con total 0', () => {
    const budget = new Budget({ entryOrder: 1 });
    expect(budget.status).toBe(BudgetStatus.PENDING);
    expect(budget.version).toBe(1);
    expect(budget.total()).toBe(0);
  });

  test('HU-XX CA2 · el total suma la mano de obra y los recambios: 135 + 25 = 160 €', () => {
    const budget = new Budget({ entryOrder: 1 });
    budget.addLine(labor());
    budget.addLine(part());
    expect(budget.total()).toBe(160);
  });

  test('HU-XX CA2 · el total no acumula errores de coma flotante', () => {
    const budget = new Budget({ entryOrder: 1 });
    budget.addLine(new PartLine({ description: 'A', quantity: 1, unitPrice: 0.1 }));
    budget.addLine(new PartLine({ description: 'B', quantity: 1, unitPrice: 0.2 }));
    expect(budget.total()).toBe(0.3);
  });

  test.each([BudgetStatus.APPROVED, BudgetStatus.REJECTED])(
    'HU-XX CA3 · no admite más líneas si está %s (PRESUPUESTO_CERRADO)',
    (status) => {
      const budget = new Budget({ entryOrder: 1, status });
      expect(() => budget.addLine(labor())).toThrow(expect.objectContaining({ status: 409 }));
      expect(budget.lines).toHaveLength(0);
    },
  );

  test('HU-XX CA4 · toJSON devuelve las líneas con su subtotal y el total', () => {
    const budget = new Budget({ id: 7, entryOrder: 1, hourlyRate: 45 });
    budget.addLine(labor());
    budget.addLine(part());

    expect(budget.toJSON()).toEqual({
      id: 7,
      entryOrder: 1,
      version: 1,
      status: 'PENDING',
      hourlyRate: 45,
      lines: [
        { type: 'LABOR', description: 'Mano de obra', hours: 3, hourlyRate: 45, subtotal: 135 },
        {
          type: 'PART', description: 'Filtro de aceite', quantity: 2, unitPrice: 12.5, subtotal: 25,
        },
      ],
      total: 160,
    });
  });
});

const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { BudgetRepository } = require('../../src/repositories/BudgetRepository');

// Pruebas HTTP de «Elaborar presupuesto»: ruta, servicio, dominio y repositorio con
// peticiones reales de Supertest. Comprueban el código de estado y el cuerpo.

function buildApp() {
  return createApp({
    entryOrders: new InMemoryRepository([{ id: 1, customer: 1, vehicle: 1 }]),
    parts: new InMemoryRepository([
      { id: 1, reference: 'FIL-001', description: 'Filtro de aceite', price: 12.5, stock: 10 },
    ]),
    budgets: new BudgetRepository(),
    parameters: { hourlyRate: 45 },
  });
}

// El cuerpo del CA2. Cada prueba cambia solo lo que necesita.
const body = {
  entryOrder: 1,
  laborHours: 3,
  hourlyRate: 45,
  parts: [{ description: 'Filtro de aceite', quantity: 2, unitPrice: 12.5 }],
};

const expectedBudget = {
  entryOrder: 1,
  version: 1,
  status: 'PENDING',
  hourlyRate: 45,
  lines: [
    { type: 'LABOR', description: 'Mano de obra', hours: 3, hourlyRate: 45, subtotal: 135 },
    { type: 'PART', description: 'Filtro de aceite', quantity: 2, unitPrice: 12.5, subtotal: 25 },
  ],
  total: 160,
};

describe('HU-XX · POST /budgets/preview', () => {
  test('HU-XX CA2 · responde 200 con las líneas, sus subtotales y el total de 160 €', async () => {
    const response = await request(buildApp()).post('/budgets/preview').send(body);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expectedBudget);
  });

  test('HU-XX CA5 · no guarda: el presupuesto calculado no se puede consultar después', async () => {
    const app = buildApp();

    await request(app).post('/budgets/preview').send(body);
    const response = await request(app).get('/budgets/1');

    expect(response.status).toBe(404);
  });

  test('HU-XX CA1 · sin tarifa aplica la de 45 €/h', async () => {
    const { hourlyRate, ...withoutRate } = body;
    const response = await request(buildApp()).post('/budgets/preview').send(withoutRate);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ hourlyRate: 45, total: 160 });
  });

  test('HU-XX CA3 · responde 400 con el motivo si las horas son 0', async () => {
    const response = await request(buildApp()).post('/budgets/preview').send({ ...body, laborHours: 0 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Las horas de mano de obra deben ser un número mayor que 0' });
  });

  test('HU-XX CA3 · responde 400 si un recambio tiene cantidad 0', async () => {
    const response = await request(buildApp())
      .post('/budgets/preview')
      .send({ ...body, parts: [{ description: 'Filtro', quantity: 0, unitPrice: 5 }] });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'La cantidad de cada recambio debe ser un entero mayor que 0' });
  });

  test('HU-XX CA3 · responde 400 si la orden de entrada no existe', async () => {
    const response = await request(buildApp()).post('/budgets/preview').send({ ...body, entryOrder: 99 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'La orden de entrada no existe' });
  });

  test('HU-XX CA3 · responde 400 a un cuerpo vacío', async () => {
    const response = await request(buildApp()).post('/budgets/preview').send({});

    expect(response.status).toBe(400);
  });
});

describe('HU-XX · POST /budgets', () => {
  test('HU-XX CA4 · responde 201 con el presupuesto guardado, su id y su total', async () => {
    const response = await request(buildApp()).post('/budgets').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: 1, ...expectedBudget });
  });

  test('HU-XX CA4 · el presupuesto guardado se puede consultar con GET /budgets/:id', async () => {
    const app = buildApp();
    await request(app).post('/budgets').send(body);

    const response = await request(app).get('/budgets/1');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 1, ...expectedBudget });
  });

  test('HU-XX CA4 · el segundo presupuesto de la misma orden es la versión 2', async () => {
    const app = buildApp();
    await request(app).post('/budgets').send(body);

    const response = await request(app).post('/budgets').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ id: 2, version: 2 });
  });

  test('HU-XX CA3 · responde 400 y no guarda nada si falta cualquier línea', async () => {
    const app = buildApp();

    const rejected = await request(app).post('/budgets').send({ entryOrder: 1 });
    const lookup = await request(app).get('/budgets/1');

    expect(rejected.status).toBe(400);
    expect(rejected.body).toEqual({ reason: 'El presupuesto necesita al menos una línea' });
    expect(lookup.status).toBe(404);
  });
});

describe('HU-XX · GET /budgets/:id', () => {
  test('HU-XX CA4 · responde 404 con el motivo si el presupuesto no existe', async () => {
    const response = await request(buildApp()).get('/budgets/42');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'El presupuesto no existe' });
  });

  test('HU-XX CA4 · un id que no es un número responde 404, no 500', async () => {
    const response = await request(buildApp()).get('/budgets/abc');

    expect(response.status).toBe(404);
  });
});

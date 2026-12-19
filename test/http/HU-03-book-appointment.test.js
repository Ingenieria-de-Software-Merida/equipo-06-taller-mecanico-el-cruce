const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { AppointmentRepository } = require('../../src/repositories/AppointmentRepository');

// Pruebas HTTP de la HU-03 · Registrar cita (CU-02).
// Comprueban el endpoint completo (ruta, servicio y repositorio) con Supertest,
// sin arrancar el servidor. Cada prueba crea la aplicación con sus propios datos.

function buildApp(initialAppointments = []) {
  return createApp({
    customers: new InMemoryRepository([{ id: 1, name: 'Marta Gil Soler' }]),
    vehicles: new InMemoryRepository([{ id: 1, customer: 1, plate: '1234 ABC' }]),
    appointments: new AppointmentRepository(initialAppointments),
  });
}

// El cuerpo de la petición del CA1. Cada prueba cambia solo lo que necesita.
const body = {
  customer: 1, vehicle: 1, start: '2026-11-18T09:00:00', reason: 'ruido al frenar',
};

describe('HU-03 · POST /appointments', () => {
  test('HU-03 CA1 · responde 201 con la cita creada', async () => {
    const response = await request(buildApp()).post('/appointments').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: 1, ...body });
  });

  test('HU-03 regla de huecos · responde 409 a la 3.ª cita del hueco', async () => {
    const app = buildApp([
      { ...body, start: '2026-11-18T09:00:00' },
      { ...body, start: '2026-11-18T09:05:00' },
    ]);

    const response = await request(app)
      .post('/appointments')
      .send({ ...body, start: '2026-11-18T09:14:00' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'Máximo de 2 coches por hueco' });
  });

  test('HU-03 regla de huecos · responde 201 a la cita del hueco siguiente (09:15)', async () => {
    const app = buildApp([
      { ...body, start: '2026-11-18T09:00:00' },
      { ...body, start: '2026-11-18T09:05:00' },
    ]);

    const response = await request(app)
      .post('/appointments')
      .send({ ...body, start: '2026-11-18T09:15:00' });

    expect(response.status).toBe(201);
  });

  test('HU-03 CA2 · responde 400 si el cliente no está registrado', async () => {
    const response = await request(buildApp())
      .post('/appointments')
      .send({ ...body, customer: 9 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Dar de alta antes al cliente y su vehículo' });
  });

  test('HU-03 CA2 · responde 400 si el vehículo no está registrado', async () => {
    const response = await request(buildApp())
      .post('/appointments')
      .send({ ...body, vehicle: 9 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Dar de alta antes al cliente y su vehículo' });
  });

  test('HU-03 CA2 · responde 400 si el vehículo es de otro cliente', async () => {
    const app = createApp({
      customers: new InMemoryRepository([{ id: 1, name: 'Marta Gil Soler' }, { id: 2, name: 'Otro Cliente' }]),
      vehicles: new InMemoryRepository([{ id: 1, customer: 1, plate: '1234 ABC' }]),
      appointments: new AppointmentRepository(),
    });

    const response = await request(app).post('/appointments').send({ ...body, customer: 2 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Dar de alta antes al cliente y su vehículo' });
  });

  test('HU-03 · responde 400 a una cita sin motivo', async () => {
    const response = await request(buildApp())
      .post('/appointments')
      .send({ ...body, reason: '' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la cita o no son válidos' });
  });

  test('HU-03 · responde 400 a una cita con una fecha que no es una fecha', async () => {
    const response = await request(buildApp())
      .post('/appointments')
      .send({ ...body, start: 'mañana' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la cita o no son válidos' });
  });

  test('HU-03 · responde 400 a una petición sin cuerpo', async () => {
    const response = await request(buildApp()).post('/appointments');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la cita o no son válidos' });
  });

  test('HU-03 regla de huecos · responde 201 a las 09:14 con 1 cita en el hueco', async () => {
    const response = await request(buildApp([{ ...body, start: '2026-11-18T09:00:00' }]))
      .post('/appointments')
      .send({ ...body, start: '2026-11-18T09:14:00' });

    expect(response.status).toBe(201);
  });
});

describe('HU-03 · GET /appointments/:id', () => {
  test('HU-03 CA1 · responde 200 con la cita guardada', async () => {
    const app = buildApp();
    const created = await request(app).post('/appointments').send(body);

    const response = await request(app).get(`/appointments/${created.body.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 1, ...body });
  });

  test('HU-03 CA1 · responde 404 si la cita no existe', async () => {
    const response = await request(buildApp()).get('/appointments/99');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'La cita no existe' });
  });
});

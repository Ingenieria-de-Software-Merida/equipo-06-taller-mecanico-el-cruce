const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { AppointmentRepository } = require('../../src/repositories/AppointmentRepository');
const { AppointmentService } = require('../../src/services/AppointmentService');

// Pruebas unitarias de la HU-03 · Registrar cita (CU-02).
// Cada prueba prepara sus propios datos: ninguna depende de otra ni de data/preloaded.json.

// Prepara un servicio nuevo para cada prueba, con la cliente y el vehículo del SRS.
function setUp({ initialAppointments = [] } = {}) {
  const customers = new InMemoryRepository([{ id: 1, name: 'Marta Gil Soler' }]);
  const vehicles = new InMemoryRepository([{ id: 1, customer: 1, plate: '1234 ABC' }]);
  const appointments = new AppointmentRepository(initialAppointments);
  const service = new AppointmentService({ customers, vehicles, appointments });
  return { service, appointments };
}

// Una solicitud válida: la del CA1. Cada prueba cambia solo lo que necesita.
function appointmentRequest(changes = {}) {
  return {
    customer: 1, vehicle: 1, start: '2026-11-18T09:00:00', reason: 'ruido al frenar', ...changes,
  };
}

// Una cita ya guardada a las 09:00 (primera del hueco 09:00-09:15).
const CITA_A_LAS_9 = {
  customer: 1, vehicle: 1, start: '2026-11-18T09:00:00', reason: 'revisión',
};

describe('HU-03 · Registrar cita (servicio)', () => {
  test('HU-03 CA1 · guarda la cita asociada al cliente y al vehículo', () => {
    const { service, appointments } = setUp();

    const appointment = service.book(appointmentRequest());

    expect(appointment).toMatchObject({
      id: 1, customer: 1, vehicle: 1, start: '2026-11-18T09:00:00', reason: 'ruido al frenar',
    });
    expect(appointments.findAll()).toHaveLength(1);
  });

  // CA1: la cita «puede consultarse después».
  test('HU-03 CA1 · la cita guardada puede consultarse por su id', () => {
    const { service } = setUp();
    const booked = service.book(appointmentRequest());

    expect(service.get(booked.id)).toEqual(booked);
  });

  test('HU-03 CA1 · consultar una cita que no existe da 404', () => {
    const { service } = setUp();

    expect(() => service.get(99)).toThrow('La cita no existe');
  });

  // Regla nueva (corrección del SRS): huecos de 15 minutos, máximo 2 coches por hueco.
  // Límites: la 1.ª y la 2.ª cita se aceptan, la 3.ª se rechaza.
  test('HU-03 regla de huecos · acepta la 2.ª cita del mismo hueco', () => {
    const { service, appointments } = setUp({ initialAppointments: [CITA_A_LAS_9] });

    const appointment = service.book(appointmentRequest({ start: '2026-11-18T09:10:00' }));

    expect(appointment.id).toBe(2);
    expect(appointments.findAll()).toHaveLength(2);
  });

  // Límite del hueco: 09:14 sigue siendo el hueco de las 09:00, así que con 1 cita ya puesta
  // se acepta (2.ª) y con 2 se rechaza (3.ª, probado en la prueba siguiente).
  test('HU-03 regla de huecos · acepta a las 09:14 la 2.ª cita del hueco de las 09:00', () => {
    const { service, appointments } = setUp({ initialAppointments: [CITA_A_LAS_9] });

    const appointment = service.book(appointmentRequest({ start: '2026-11-18T09:14:00' }));

    expect(appointment.id).toBe(2);
    expect(appointments.findAll()).toHaveLength(2);
  });

  test('HU-03 regla de huecos · rechaza la 3.ª cita del mismo hueco', () => {
    const { service, appointments } = setUp({
      initialAppointments: [CITA_A_LAS_9, { ...CITA_A_LAS_9, start: '2026-11-18T09:05:00' }],
    });

    expect(() => service.book(appointmentRequest({ start: '2026-11-18T09:14:00' })))
      .toThrow('Máximo de 2 coches por hueco');
    expect(appointments.findAll()).toHaveLength(2);
  });

  test('HU-03 regla de huecos · acepta una cita en el hueco siguiente (09:15)', () => {
    const { service } = setUp({
      initialAppointments: [CITA_A_LAS_9, { ...CITA_A_LAS_9, start: '2026-11-18T09:05:00' }],
    });

    const appointment = service.book(appointmentRequest({ start: '2026-11-18T09:15:00' }));

    expect(appointment.id).toBe(3);
  });

  // CA2: el cliente y su vehículo deben estar dados de alta antes de guardar la cita.
  test.each([
    ['con un cliente que no existe', { customer: 9 }],
    ['con un vehículo que no existe', { vehicle: 9 }],
    ['con un vehículo que es de otro cliente', { customer: 2 }],
  ])('HU-03 CA2 · rechaza una cita %s', (_case, changes) => {
    const { service, appointments } = setUp();

    expect(() => service.book(appointmentRequest(changes)))
      .toThrow('Dar de alta antes al cliente y su vehículo');
    expect(appointments.findAll()).toHaveLength(0);
  });

    // Entradas inválidas: datos que faltan o imposibles. Se rechazan sin guardar nada.
  test.each([
    ['sin fecha', { start: undefined }],
    ['con una fecha que no es una fecha', { start: 'mañana' }],
    ['sin motivo', { reason: undefined }],
    ['con el motivo vacío', { reason: '' }],
  ])('HU-03 · rechaza una cita %s', (_case, changes) => {
    const { service, appointments } = setUp();

    expect(() => service.book(appointmentRequest(changes)))
      .toThrow('Faltan datos de la cita o no son válidos');
    expect(appointments.findAll()).toHaveLength(0);
  });
});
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

describe('HU-03 · Registrar cita (servicio)', () => {
  test('HU-03 CA1 · guarda la cita asociada al cliente y al vehículo', () => {
    const { service, appointments } = setUp();

    const appointment = service.book(appointmentRequest());

    expect(appointment).toMatchObject({
      id: 1, customer: 1, vehicle: 1, start: '2026-11-18T09:00:00', reason: 'ruido al frenar',
    });
    expect(appointments.findAll()).toHaveLength(1);
  });
});
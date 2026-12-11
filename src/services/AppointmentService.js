const { Appointment } = require('../domain/Appointment');

/**
 * Casos de uso de las citas. En la HU-03 solo registrar una cita (CU-02).
 * Coordina los repositorios, sin guardar datos por sí mismo.
 */
class AppointmentService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.customers Clientes.
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.vehicles Vehículos.
   * @param {import('../repositories/AppointmentRepository').AppointmentRepository} dependencies.appointments Citas.
   */
  constructor({ customers, vehicles, appointments }) {
    this.customers = customers;
    this.vehicles = vehicles;
    this.appointments = appointments;
  }

  /**
   * Registra una cita (CU-02, flujo principal).
   *
   * @param {object} request Solicitud: customer, vehicle, start y reason.
   * @returns {Appointment} La cita guardada, con su id.
   */
  book(request = {}) {
    return this.appointments.save(new Appointment({
      customer: request.customer,
      vehicle: request.vehicle,
      start: request.start,
      reason: request.reason,
    }));
  }
}

module.exports = { AppointmentService };
const { Appointment } = require('../domain/Appointment');
const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { RegistrationResult, MAX_CARS_PER_SLOT } = require('../repositories/AppointmentRepository');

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
   * @throws {BusinessRuleError} 400 si faltan datos o no son válidos, o si el cliente o
   *   el vehículo no están dados de alta (CA2); 409 si el hueco ya tiene 2 coches.
   */
  book(request = {}) {
    const validDate = typeof request.start === 'string'
      && !Number.isNaN(new Date(request.start).getTime());
    const validReason = typeof request.reason === 'string' && request.reason.trim() !== '';
    if (!validDate || !validReason) {
      throw new BusinessRuleError(400, 'Faltan datos de la cita o no son válidos');
    }

    const customer = this.customers.findById(request.customer);
    const vehicle = this.vehicles.findById(request.vehicle);
    if (!customer || !vehicle || vehicle.customer !== customer.id) {
      throw new BusinessRuleError(400, 'Dar de alta antes al cliente y su vehículo');
    }

    const { result, appointment } = this.appointments.registerIfAdmissible(new Appointment({
      customer: request.customer,
      vehicle: request.vehicle,
      start: request.start,
      reason: request.reason,
    }));
    if (result !== RegistrationResult.CREATED) {
      throw new BusinessRuleError(409, `Máximo de ${MAX_CARS_PER_SLOT} coches por hueco`);
    }
    return appointment;
  }

  /**
   * Consulta una cita guardada (CA1: «puede consultarse después»).
   *
   * @param {number} id Identificador de la cita.
   * @returns {Appointment} La cita.
   * @throws {BusinessRuleError} 404 si no existe ninguna cita con ese id.
   */
  get(id) {
    const appointment = this.appointments.findById(id);
    if (!appointment) {
      throw new BusinessRuleError(404, 'La cita no existe');
    }
    return appointment;
  }
}

module.exports = { AppointmentService };
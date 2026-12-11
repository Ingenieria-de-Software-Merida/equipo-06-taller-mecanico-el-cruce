const { InMemoryRepository } = require('./InMemoryRepository');
const { Appointment } = require('../domain/Appointment');

/**
 * Citas en memoria (SDD 2.4, RepositorioCitas).
 */
class AppointmentRepository extends InMemoryRepository {
  /**
   * @param {Array<object>} initialAppointments Citas con las que arranca (datos precargados
   *   o datos preparados por una prueba). Se convierten en objetos Appointment.
   */
  constructor(initialAppointments = []) {
    super(initialAppointments.map((data) => (data instanceof Appointment ? data : new Appointment(data))));
  }
}

module.exports = { AppointmentRepository };
/**
 * Cita de un cliente para llevar un vehículo al taller (SDD 2.1, clase Cita).
 */
class Appointment {
  /**
   * @param {object} data
   * @param {number} [data.id] Identificador; lo pone el repositorio al guardarla.
   * @param {number} data.customer Id del cliente.
   * @param {number} data.vehicle Id del vehículo.
   * @param {string} data.start Inicio de la cita, por ejemplo '2026-11-18T09:00:00'.
   * @param {string} data.reason Motivo de la visita.
   */
  constructor({
    id, customer, vehicle, start, reason,
  }) {
    this.id = id;
    this.customer = customer;
    this.vehicle = vehicle;
    this.start = start;
    this.reason = reason;
  }
}

module.exports = { Appointment };
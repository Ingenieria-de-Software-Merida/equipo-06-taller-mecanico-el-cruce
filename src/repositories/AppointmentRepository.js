const { InMemoryRepository } = require('./InMemoryRepository');
const { Appointment } = require('../domain/Appointment');

const MAX_CARS_PER_SLOT = 2; // regla de huecos (corrección del SRS)
const SLOT_MINUTES = 15;
const MS_PER_SLOT = SLOT_MINUTES * 60 * 1000;

/** Resultados de registerIfAdmissible. */
const RegistrationResult = Object.freeze({
  CREATED: 'CREATED',
  FULL_SLOT: 'FULL_SLOT',
});

/**
 * Número del hueco de 15 minutos al que pertenece una hora:
 * 09:00 a 09:14 es el mismo hueco, 09:15 es el siguiente.
 */
function slotOf(start) {
  return Math.floor(new Date(start).getTime() / MS_PER_SLOT);
}

/**
 * Citas en memoria (SDD 2.4, RepositorioCitas).
 */
class AppointmentRepository extends InMemoryRepository {
  /**
   * @param {Array<object>} initialAppointments Citas con las que arranca.
   */
  constructor(initialAppointments = []) {
    super(initialAppointments.map((data) => (data instanceof Appointment ? data : new Appointment(data))));
  }

  /**
   * Guarda la cita solo si el hueco de 15 minutos tiene menos de 2 coches.
   *
   * @param {Appointment} appointment Cita nueva, sin id.
   * @returns {{result: string, appointment?: Appointment}} CREATED con la cita guardada,
   *   o FULL_SLOT si el hueco ya está completo (no guarda nada).
   */
  registerIfAdmissible(appointment) {
    const slot = slotOf(appointment.start);
    const inSlot = this.findAll((other) => slotOf(other.start) === slot);
    if (inSlot.length >= MAX_CARS_PER_SLOT) {
      return { result: RegistrationResult.FULL_SLOT };
    }
    return { result: RegistrationResult.CREATED, appointment: this.save(appointment) };
  }
}

module.exports = { AppointmentRepository, RegistrationResult, MAX_CARS_PER_SLOT };
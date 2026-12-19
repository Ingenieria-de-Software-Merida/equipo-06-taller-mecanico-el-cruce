const express = require('express');
const { BusinessRuleError } = require('./domain/BusinessRuleError');
<<<<<<< HEAD
// Tutorial HU-12: estas tres líneas se borran antes de la v1.0.0.
const { GeneralBookingPolicy } = require('./services/GeneralBookingPolicy');
const { RoomBookingService } = require('./services/RoomBookingService');
const { createRoomBookingRoutes } = require('./http/roomBookingRoutes');
// HU-XX · Elaborar presupuesto.
=======
// HU-03 · Registrar cita.
const { AppointmentService } = require('./services/AppointmentService');
const { createAppointmentRoutes } = require('./http/appointmentRoutes');
// HU-09 · Registrar aprobación o rechazo del presupuesto.
>>>>>>> main
const { BudgetService } = require('./services/BudgetService');
const { createBudgetRoutes } = require('./http/budgetRoutes');

/**
 * Crea la aplicación Express sin ponerla en marcha.
 * Así las pruebas HTTP la reciben con sus propios datos y la usan con Supertest
 * sin abrir ningún puerto.
 *
 * @param {object} dependencies Repositorios en memoria, reloj y servicios externos
 *   que necesitan las rutas de cada historia.
 * @returns {import('express').Express} La aplicación, lista para escuchar o para probar.
 */
function createApp(dependencies = {}) {
  const app = express();
  app.use(express.json());

  // Rutas de cada historia (capa http): se crea su servicio con sus dependencias y se
  // montan sus rutas.
  // HU-03 · Registrar cita.
  const appointmentService = new AppointmentService({
    customers: dependencies.customers,
    vehicles: dependencies.vehicles,
    appointments: dependencies.appointments,
  });
  app.use('/appointments', createAppointmentRoutes(appointmentService));

  // HU-09 · Registrar aprobación o rechazo del presupuesto.
  const budgetService = new BudgetService({
    budgets: dependencies.budgets,
    customers: dependencies.customers,
    parameters: dependencies.parameters,
    clock: dependencies.clock,
  });
  app.use('/budgets', createBudgetRoutes(budgetService));

  // HU-XX · Elaborar presupuesto.
  const budgetService = new BudgetService({
    entryOrders: dependencies.entryOrders,
    parts: dependencies.parts,
    budgets: dependencies.budgets,
    parameters: dependencies.parameters,
  });
  app.use('/budgets', createBudgetRoutes(budgetService));

  app.use((req, res) => {
    res.status(404).json({ reason: `No existe ${req.method} ${req.path}` });
  });

  // Convierte los errores en respuestas: un BusinessRuleError lleva su código y su motivo.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof BusinessRuleError) {
      res.status(error.status).json({ reason: error.message });
    } else if (error.type === 'entity.parse.failed') {
      res.status(400).json({ reason: 'El cuerpo de la petición no es JSON válido' });
    } else {
      console.error(error);
      res.status(500).json({ reason: 'Error interno del servidor' });
    }
  });

  return app;
}

module.exports = { createApp };
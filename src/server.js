const data = require('../data/preloaded.json');
const { createApp } = require('./app');
const { systemClock } = require('./clock');
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
const { AppointmentRepository } = require('./repositories/AppointmentRepository');
const { BudgetRepository } = require('./repositories/BudgetRepository');

const PORT = process.env.PORT || 3000;

// Aquí se crean los repositorios en memoria con los datos precargados, el reloj real
// y las implementaciones falsas de los servicios externos.
const app = createApp({
  // HU-03 · Registrar cita.
  customers: new InMemoryRepository(data.customers),
  vehicles: new InMemoryRepository(data.vehicles),
  appointments: new AppointmentRepository(data.appointments),
  // HU-XX · Elaborar presupuesto y HU-09 · Registrar aprobación o rechazo del presupuesto.
  entryOrders: new InMemoryRepository(data.entryOrders),
  parts: new InMemoryRepository(data.parts),
  budgets: new BudgetRepository(data.budgets),
  parameters: data.parameters,
  clock: systemClock,
});

app.listen(PORT, () => {
  console.log(`Backend en marcha en http://localhost:${PORT}`);
});
const data = require('../data/preloaded.json');
const { createApp } = require('./app');
const { systemClock } = require('./clock');
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
<<<<<<< HEAD
// Tutorial HU-12: estas dos líneas se borran antes de la v1.0.0.
const { RoomBookingRepository } = require('./repositories/RoomBookingRepository');
const { InMemoryNoticeService } = require('./services/InMemoryNoticeService');
// HU-XX · Elaborar presupuesto.
=======
const { AppointmentRepository } = require('./repositories/AppointmentRepository');
>>>>>>> main
const { BudgetRepository } = require('./repositories/BudgetRepository');

const PORT = process.env.PORT || 3000;

// Aquí se crean los repositorios en memoria con los datos precargados, el reloj real
// y las implementaciones falsas de los servicios externos.
const app = createApp({
<<<<<<< HEAD
  // Tutorial HU-12: rooms, bookings y notices se borran antes de la v1.0.0.
  rooms: new InMemoryRepository(data.rooms),
  bookings: new RoomBookingRepository(data.bookings),
  notices: new InMemoryNoticeService(),
  // HU-XX · Elaborar presupuesto.
  entryOrders: new InMemoryRepository(data.entryOrders),
  parts: new InMemoryRepository(data.parts),
=======
  // HU-03 · Registrar cita.
  customers: new InMemoryRepository(data.customers),
  vehicles: new InMemoryRepository(data.vehicles),
  appointments: new AppointmentRepository(data.appointments),
  // HU-09 · Registrar aprobación o rechazo del presupuesto.
>>>>>>> main
  budgets: new BudgetRepository(data.budgets),
  parameters: data.parameters,
  clock: systemClock,
});

app.listen(PORT, () => {
  console.log(`Backend en marcha en http://localhost:${PORT}`);
});
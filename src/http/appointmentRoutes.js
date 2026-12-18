const express = require('express');

/**
 * Rutas de la HU-03 (SDD 5.3). No tienen reglas: pasan la petición al servicio y
 * responden con lo que devuelve. Si el servicio lanza un BusinessRuleError, createApp
 * responde con su código y su motivo.
 *
 * @param {import('../services/AppointmentService').AppointmentService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /appointments.
 */
function createAppointmentRoutes(service) {
  const routes = express.Router();

  routes.post('/', (req, res) => {
    const appointment = service.book(req.body);
    res.status(201).json(appointment);
  });

  routes.get('/:id', (req, res) => {
    res.json(service.get(Number(req.params.id)));
  });

  return routes;
}

module.exports = { createAppointmentRoutes };
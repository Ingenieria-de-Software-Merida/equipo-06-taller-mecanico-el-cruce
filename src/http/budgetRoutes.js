const express = require('express');

/**
 * Rutas de «Elaborar presupuesto» (SDD 5.3). No tienen reglas: pasan la petición al
 * servicio y responden con lo que devuelve. Si el servicio lanza un BusinessRuleError,
 * createApp responde con su código y su motivo.
 *
 * @param {import('../services/BudgetService').BudgetService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /budgets.
 */
function createBudgetRoutes(service) {
  const routes = express.Router();

  // Pasos 3 a 5: calcula el importe con los datos introducidos, sin guardar.
  routes.post('/preview', (req, res) => {
    res.status(200).json(service.preview(req.body));
  });

  // Paso 6: el jefe de taller guarda el presupuesto que ha revisado.
  routes.post('/', (req, res) => {
    res.status(201).json(service.create(req.body));
  });

  // Revisar un presupuesto guardado.
  routes.get('/:id', (req, res) => {
    res.status(200).json(service.get(Number(req.params.id)));
  });

  return routes;
}

module.exports = { createBudgetRoutes };

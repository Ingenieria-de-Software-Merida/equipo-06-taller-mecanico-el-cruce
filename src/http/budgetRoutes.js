const express = require('express');

/**
<<<<<<< HEAD
 * Rutas de «Elaborar presupuesto» (SDD 5.3). No tienen reglas: pasan la petición al
 * servicio y responden con lo que devuelve. Si el servicio lanza un BusinessRuleError,
 * createApp responde con su código y su motivo.
=======
 * Rutas de la HU-09 (SDD 5.3). No tienen reglas: pasan la petición al servicio y
 * responden con lo que devuelve. Si el servicio lanza un BusinessRuleError, createApp
 * responde con su código y su motivo.
>>>>>>> main
 *
 * @param {import('../services/BudgetService').BudgetService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /budgets.
 */
function createBudgetRoutes(service) {
  const routes = express.Router();

<<<<<<< HEAD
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
=======
  routes.post('/:id/decisions', (req, res) => {
    const outcome = service.registerDecision(Number(req.params.id), req.body);
    res.status(201).json(outcome);
  });

  routes.get('/:id', (req, res) => {
    res.json(service.getBudget(Number(req.params.id)));
  });

  routes.get('/:id/diagnostic-fee', (req, res) => {
    res.json(service.getDiagnosticFee(Number(req.params.id)));
>>>>>>> main
  });

  return routes;
}

<<<<<<< HEAD
module.exports = { createBudgetRoutes };
=======
module.exports = { createBudgetRoutes };
>>>>>>> main

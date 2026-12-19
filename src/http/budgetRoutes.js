const express = require('express');

/**
 * Rutas de la HU-09 (SDD 5.3). No tienen reglas: pasan la petición al servicio y
 * responden con lo que devuelve. Si el servicio lanza un BusinessRuleError, createApp
 * responde con su código y su motivo.
 *
 * @param {import('../services/BudgetService').BudgetService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /budgets.
 */
function createBudgetRoutes(service) {
  const routes = express.Router();

  routes.post('/:id/decisions', (req, res) => {
    const outcome = service.registerDecision(Number(req.params.id), req.body);
    res.status(201).json(outcome);
  });

  routes.get('/:id', (req, res) => {
    res.json(service.getBudget(Number(req.params.id)));
  });

  routes.get('/:id/diagnostic-fee', (req, res) => {
    res.json(service.getDiagnosticFee(Number(req.params.id)));
  });

  return routes;
}

module.exports = { createBudgetRoutes };
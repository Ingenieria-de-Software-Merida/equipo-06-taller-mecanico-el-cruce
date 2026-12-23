const express = require('express');

/**
 * Rutas de presupuestos (SDD 5.3): «Elaborar presupuesto» (HU-XX) y «Registrar aprobación
 * o rechazo» (HU-09). No tienen reglas: pasan la petición al servicio y responden con lo
 * que devuelve. Si el servicio lanza un BusinessRuleError, createApp responde con su
 * código y su motivo.
 *
 * @param {import('../services/BudgetService').BudgetService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /budgets.
 */
function createBudgetRoutes(service) {
  const routes = express.Router();

  // HU-XX, pasos 3 a 5: calcula el importe con los datos introducidos, sin guardar.
  routes.post('/preview', (req, res) => {
    res.status(200).json(service.preview(req.body));
  });

  // HU-XX, paso 6: el jefe de taller guarda el presupuesto que ha revisado.
  routes.post('/', (req, res) => {
    res.status(201).json(service.create(req.body));
  });

  // HU-09: registra la decisión del cliente.
  routes.post('/:id/decisions', (req, res) => {
    const outcome = service.registerDecision(Number(req.params.id), req.body);
    res.status(201).json(outcome);
  });

  // Revisar un presupuesto guardado (HU-XX y HU-09).
  routes.get('/:id', (req, res) => {
    res.status(200).json(service.get(Number(req.params.id)));
  });

  // HU-09: cargo de diagnóstico de un presupuesto rechazado.
  routes.get('/:id/diagnostic-fee', (req, res) => {
    res.json(service.getDiagnosticFee(Number(req.params.id)));
  });

  return routes;
}

module.exports = { createBudgetRoutes };

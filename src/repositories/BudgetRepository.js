const { InMemoryRepository } = require('./InMemoryRepository');
const { Budget } = require('../domain/Budget');
const { LaborLine, PartLine } = require('../domain/BudgetLine');

/** Reconstruye un presupuesto a partir de datos planos (por ejemplo, los precargados). */
function toBudget(data) {
  if (data instanceof Budget) {
    return data;
  }
  const { lines = [], ...fields } = data;
  const budget = new Budget(fields);
  lines.forEach((line) => budget.lines.push(
    line.type === 'LABOR' ? new LaborLine(line) : new PartLine(line),
  ));
  return budget;
}

/**
 * Presupuestos en memoria (SDD 2.4, RepositorioPresupuestos). Nada se borra: un
 * presupuesto nuevo de la misma orden es una versión nueva (SDD 3.1, único por
 * orden de entrada y versión).
 */
class BudgetRepository extends InMemoryRepository {
  /**
   * @param {Array<object>} initialBudgets Presupuestos con los que arranca.
   */
  constructor(initialBudgets = []) {
    super(initialBudgets.map(toBudget));
  }

  /**
   * @param {number} entryOrder Id de la orden de entrada.
   * @returns {number} La versión que le toca al siguiente presupuesto de esa orden.
   */
  nextVersion(entryOrder) {
    const versions = this.findAll((budget) => budget.entryOrder === entryOrder)
      .map((budget) => budget.version);
    return Math.max(0, ...versions) + 1;
  }
}

module.exports = { BudgetRepository };

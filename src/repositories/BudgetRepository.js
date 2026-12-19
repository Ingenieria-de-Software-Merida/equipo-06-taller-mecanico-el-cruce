<<<<<<< HEAD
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
=======
const { Budget } = require('../domain/Budget');

function cloneBudgetData(data) {
  const plain = data instanceof Budget ? data.toJSON() : data;
  return {
    ...plain,
    lines: (plain.lines || []).map((line) => ({ ...line })),
    decisions: (plain.decisions || []).map((decision) => ({ ...decision })),
  };
}

class BudgetRepository {
  constructor(initialBudgets = []) {
    this.budgets = new Map(
      initialBudgets.map((budget) => [budget.id, cloneBudgetData(budget)]),
    );
  }

  get(id) {
    const found = this.budgets.get(Number(id));
    return found ? new Budget(found) : undefined;
  }

  save(budget) {
    this.budgets.set(budget.id, cloneBudgetData(budget));
    return new Budget(this.budgets.get(budget.id));
  }

  all() {
    return Array.from(this.budgets.values(), (data) => new Budget(data));
  }
}

module.exports = { BudgetRepository };
>>>>>>> main

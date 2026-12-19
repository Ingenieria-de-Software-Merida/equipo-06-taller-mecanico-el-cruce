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
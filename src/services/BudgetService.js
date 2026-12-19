const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { BudgetStatus } = require('../domain/Budget');

function isAuthorizedForCustomer(customer, person) {
  if (!customer || customer.type !== 'EMPRESA') {
    return true;
  }
  const normalizedPerson = person.trim().toLowerCase();
  return (
    Array.isArray(customer.authorizedPeople)
    && customer.authorizedPeople.some(
      (authorized) => authorized.trim().toLowerCase() === normalizedPerson,
    )
  );
}

class BudgetService {
  constructor({ budgets, customers, parameters, clock }) {
    this.budgets = budgets;
    this.customers = customers;
    this.parameters = parameters;
    this.clock = clock;
  }

  registerDecision(budgetId, { decision, channel, person }) {
    const budget = this.budgets.get(budgetId);
    if (!budget) {
      throw new BusinessRuleError(404, 'El presupuesto no existe');
    }

    const normalizedPerson = person.trim();
    const customer = this.customers.get(budget.customer);
    if (!isAuthorizedForCustomer(customer, normalizedPerson)) {
      throw new BusinessRuleError(
        403,
        'La persona no está autorizada para decidir presupuestos de esta empresa',
      );
    }

    if (decision === BudgetStatus.APPROVED) {
      budget.approve({
        channel,
        person: normalizedPerson,
        date: this.clock.now(),
        validityDays: this.parameters.validityDays,
      });
    }

    this.budgets.save(budget);
    return { result: 'REGISTRADA', budget };
  }
}

module.exports = { BudgetService };
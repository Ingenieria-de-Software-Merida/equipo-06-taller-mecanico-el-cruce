const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { BudgetStatus } = require('../domain/Budget');

const VALID_DECISIONS = new Set([BudgetStatus.APPROVED, BudgetStatus.REJECTED]);
const VALID_CHANNELS = new Set(['WHATSAPP', 'LLAMADA', 'CORREO']);

function validateDecisionPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new BusinessRuleError(400, 'Faltan datos de la decisión o no son válidos');
  }

  const { decision, channel, person } = payload;
  if (
    !VALID_DECISIONS.has(decision)
    || !VALID_CHANNELS.has(channel)
    || typeof person !== 'string'
    || person.trim().length === 0
  ) {
    throw new BusinessRuleError(400, 'Faltan datos de la decisión o no son válidos');
  }

  return { decision, channel, person: person.trim() };
}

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

// CustomerRepository expone get(id); InMemoryRepository (usado en server.js por HU-03) expone findById(id).
function findCustomer(customers, customerId) {
  if (!customers) {
    return null;
  }
  return typeof customers.get === 'function'
    ? customers.get(customerId)
    : customers.findById(Number(customerId));
}

class BudgetService {
  constructor({ budgets, customers, parameters, clock }) {
    this.budgets = budgets;
    this.customers = customers;
    this.parameters = parameters;
    this.clock = clock;
  }

  getBudget(budgetId) {
    const budget = this.budgets.get(budgetId);
    if (!budget) {
      throw new BusinessRuleError(404, 'El presupuesto no existe');
    }
    return budget;
  }

  getDiagnosticFee(budgetId) {
    const budget = this.getBudget(budgetId);
    if (budget.status !== BudgetStatus.REJECTED) {
      throw new BusinessRuleError(
        409,
        'El cargo de diagnóstico solo aplica a presupuestos rechazados',
      );
    }
    return {
      budgetId: budget.id,
      diagnosticFee: budget.diagnosticFee,
    };
  }

  registerDecision(budgetId, payload) {
    const { decision, channel, person } = validateDecisionPayload(payload);
    const budget = this.getBudget(budgetId);

    const customer = findCustomer(this.customers, budget.customer);
    if (!isAuthorizedForCustomer(customer, person)) {
      throw new BusinessRuleError(
        403,
        'La persona no está autorizada para decidir presupuestos de esta empresa',
      );
    }

    const now = this.clock.now();
    if (decision === BudgetStatus.APPROVED) {
      budget.approve({
        channel,
        person,
        date: now,
        validityDays: this.parameters.validityDays,
      });
    } else {
      budget.reject({
        channel,
        person,
        date: now,
        diagnosticFee: this.parameters.diagnosticFee,
      });
    }

    this.budgets.save(budget);
    return { result: 'REGISTRADA', budget };
  }
}

module.exports = { BudgetService };
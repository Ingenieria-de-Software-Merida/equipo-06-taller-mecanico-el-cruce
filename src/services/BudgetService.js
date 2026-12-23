const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { Budget, BudgetStatus } = require('../domain/Budget');
const { LaborLine, PartLine } = require('../domain/BudgetLine');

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

function isAbsent(value) {
  return value === undefined || value === null;
}

/**
 * Casos de uso de presupuestos (SDD 5.3, Gestión de presupuestos):
 *  - HU-XX · Elaborar presupuesto (pasos 3 a 6 del SRS): preview, create y get.
 *  - HU-09 · Registrar aprobación o rechazo del presupuesto: registerDecision,
 *    getBudget y getDiagnosticFee.
 * Coordina los repositorios; no guarda datos por sí mismo.
 */
class BudgetService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} [dependencies.entryOrders]
   *   Órdenes de entrada (HU-XX).
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} [dependencies.parts]
   *   Recambios del almacén (HU-XX).
   * @param {import('../repositories/BudgetRepository').BudgetRepository} dependencies.budgets Presupuestos.
   * @param {object} [dependencies.customers] Clientes (HU-09).
   * @param {{hourlyRate: number, validityDays: number, diagnosticFee: number}} dependencies.parameters
   *   Parámetros de negocio (ADR-03): se leen en cada uso, así que un cambio vale desde el
   *   siguiente presupuesto.
   * @param {{now: function(): Date}} [dependencies.clock] Reloj (HU-09).
   */
  constructor({
    entryOrders, parts, budgets, customers, parameters, clock,
  }) {
    this.entryOrders = entryOrders;
    this.parts = parts;
    this.budgets = budgets;
    this.customers = customers;
    this.parameters = parameters;
    this.clock = clock;
  }

  // ---------------------------------------------------------------- HU-XX
  /**
   * Calcula el importe con los datos introducidos (paso 5), sin guardar nada. Es lo que
   * el jefe de taller revisa antes de guardar.
   *
   * @param {object} request Solicitud:
   *   - entryOrder: id de la orden de entrada.
   *   - laborHours: horas previstas (paso 3), opcional.
   *   - hourlyRate: tarifa por hora (paso 3); si falta, la del parámetro hourlyRate.
   *   - parts: recambios (paso 4), cada uno con quantity y, o bien description y
   *     unitPrice, o bien part (id del almacén, del que toma lo que no se indique).
   * @returns {Budget} El presupuesto calculado, sin id.
   * @throws {BusinessRuleError} 400 si la orden de entrada o el recambio no existen, si
   *   algún dato no es válido o si no hay ninguna línea.
   */
  preview(request = {}) {
    if (!this.entryOrders.findById(request.entryOrder)) {
      throw new BusinessRuleError(400, 'La orden de entrada no existe');
    }
    if (!isAbsent(request.parts) && !Array.isArray(request.parts)) {
      throw new BusinessRuleError(400, 'Los recambios deben ir en una lista');
    }

    const hourlyRate = isAbsent(request.hourlyRate) ? this.parameters.hourlyRate : request.hourlyRate;
    const budget = new Budget({ entryOrder: request.entryOrder, hourlyRate });

    if (!isAbsent(request.laborHours)) {
      budget.addLine(new LaborLine({ hours: request.laborHours, hourlyRate }));
    }
    (request.parts ?? []).forEach((item) => budget.addLine(this.toPartLine(item)));

    if (budget.lines.length === 0) {
      throw new BusinessRuleError(400, 'El presupuesto necesita al menos una línea');
    }
    return budget;
  }

  /**
   * Guarda el presupuesto que ha revisado el jefe de taller (paso 6). Queda PENDIENTE de
   * la decisión del cliente, en la versión siguiente de su orden de entrada.
   *
   * @param {object} request La misma solicitud que preview.
   * @returns {Budget} El presupuesto guardado, con su id.
   * @throws {BusinessRuleError} Los mismos rechazos que preview; en ese caso no guarda nada.
   */
  create(request = {}) {
    const budget = this.preview(request);
    budget.version = this.budgets.nextVersion(budget.entryOrder);
    return this.budgets.save(budget);
  }

  /**
   * @param {number} id Identificador del presupuesto.
   * @returns {Budget} El presupuesto guardado.
   * @throws {BusinessRuleError} 404 si no existe.
   */
  get(id) {
    return this.getBudget(id);
  }

  /**
   * Convierte un recambio de la solicitud en una línea. Si viene del almacén, lo que el
   * jefe de taller no escriba (descripción, precio) sale del catálogo.
   */
  toPartLine(item = {}) {
    let { description, unitPrice } = item;
    if (!isAbsent(item.part)) {
      const catalogPart = this.parts.findById(item.part);
      if (!catalogPart) {
        throw new BusinessRuleError(400, `El recambio ${item.part} no existe en el almacén`);
      }
      description = description ?? catalogPart.description;
      unitPrice = unitPrice ?? catalogPart.price;
    }
    return new PartLine({
      description, quantity: item.quantity, unitPrice, part: item.part ?? undefined,
    });
  }

  // ---------------------------------------------------------------- HU-09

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

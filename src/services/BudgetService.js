const { Budget } = require('../domain/Budget');
const { LaborLine, PartLine } = require('../domain/BudgetLine');
const { BusinessRuleError } = require('../domain/BusinessRuleError');

function isAbsent(value) {
  return value === undefined || value === null;
}

/**
 * Caso de uso «Elaborar presupuesto» (pasos 3 a 6 del SRS, SDD 5.3 Gestión de
 * presupuestos). Valida la solicitud, construye el presupuesto con sus líneas y deja que
 * el dominio calcule el importe. Coordina los repositorios; no guarda datos por sí mismo.
 */
class BudgetService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.entryOrders Órdenes de entrada.
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.parts Recambios del almacén.
   * @param {import('../repositories/BudgetRepository').BudgetRepository} dependencies.budgets Presupuestos.
   * @param {{hourlyRate: number}} dependencies.parameters Parámetros de negocio (ADR-03):
   *   se leen en cada cálculo, así que un cambio vale desde el siguiente presupuesto.
   */
  constructor({
    entryOrders, parts, budgets, parameters,
  }) {
    this.entryOrders = entryOrders;
    this.parts = parts;
    this.budgets = budgets;
    this.parameters = parameters;
  }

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
    const budget = this.budgets.findById(id);
    if (!budget) {
      throw new BusinessRuleError(404, 'El presupuesto no existe');
    }
    return budget;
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
}

module.exports = { BudgetService };

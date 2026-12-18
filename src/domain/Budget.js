const { BusinessRuleError } = require('./BusinessRuleError');
const { BudgetLine, roundMoney } = require('./BudgetLine');

/** Estados del presupuesto (SDD 2.4). El cliente decide después: aprobado o rechazado. */
const BudgetStatus = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

/**
 * Presupuesto de una reparación (SDD 2.1, Presupuesto). Agrupa líneas de mano de obra y
 * de recambios y calcula el total; no guarda el total, se calcula siempre (SDD 3.1).
 */
class Budget {
  /**
   * @param {object} data
   * @param {number} [data.id] Identificador; lo pone el repositorio al guardarlo.
   * @param {number} data.entryOrder Id de la orden de entrada de la que parte.
   * @param {number} [data.version] Versión del presupuesto; la 1 si es el primero.
   * @param {string} [data.status] Uno de BudgetStatus; nace PENDING.
   * @param {number} [data.hourlyRate] Tarifa por hora sin IVA aplicada.
   */
  constructor({
    id, entryOrder, version = 1, status = BudgetStatus.PENDING, hourlyRate,
  }) {
    this.id = id;
    this.entryOrder = entryOrder;
    this.version = version;
    this.status = status;
    this.hourlyRate = hourlyRate;
    this.lines = [];
  }

  /**
   * Añade una línea (SDD 2.4, Presupuesto.agregarLinea).
   *
   * @param {BudgetLine} line Línea de mano de obra o de recambio, ya validada.
   * @throws {BusinessRuleError} 409 si el presupuesto ya está aprobado o rechazado
   *   (PRESUPUESTO_CERRADO).
   */
  addLine(line) {
    if (!(line instanceof BudgetLine)) {
      throw new TypeError('addLine necesita una BudgetLine');
    }
    if (this.status !== BudgetStatus.PENDING) {
      throw new BusinessRuleError(409, 'El presupuesto ya está cerrado: no admite más líneas');
    }
    this.lines.push(line);
  }

  /** @returns {number} Suma de los subtotales de todas las líneas, sin IVA. */
  total() {
    return roundMoney(this.lines.reduce((sum, line) => sum + line.subtotal(), 0));
  }

  /** @returns {object} El presupuesto como lo ve el cliente HTTP: líneas con subtotal y total. */
  toJSON() {
    return {
      id: this.id,
      entryOrder: this.entryOrder,
      version: this.version,
      status: this.status,
      hourlyRate: this.hourlyRate,
      lines: this.lines.map((line) => ({ ...line, subtotal: line.subtotal() })),
      total: this.total(),
    };
  }
}

module.exports = { Budget, BudgetStatus };

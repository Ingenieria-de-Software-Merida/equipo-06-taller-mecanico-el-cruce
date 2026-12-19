const { BusinessRuleError } = require('./BusinessRuleError');
<<<<<<< HEAD
const { BudgetLine, roundMoney } = require('./BudgetLine');

/** Estados del presupuesto (SDD 2.4). El cliente decide después: aprobado o rechazado. */
=======

const MS_PER_DAY = 24 * 60 * 60 * 1000;

>>>>>>> main
const BudgetStatus = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

<<<<<<< HEAD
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
=======
function roundMoney(amount) {
  return Math.round(amount * 100) / 100;
}

class Budget {
  constructor(data) {
    this.id = data.id;
    this.entryOrder = data.entryOrder;
    this.customer = data.customer;
    this.vehicle = data.vehicle;
    this.version = data.version;
    this.status = data.status;
    this.lines = (data.lines || []).map((line) => ({ ...line }));
    this.issuedAt = data.issuedAt;
    this.diagnosticFee = data.diagnosticFee ?? null;
    this.decisions = (data.decisions || []).map((decision) => ({ ...decision }));
  }

  total() {
    const sum = this.lines.reduce((acc, line) => {
      if (line.type === 'MANO_OBRA') {
        return acc + line.hours * line.hourlyRate;
      }
      if (line.type === 'RECAMBIO') {
        return acc + line.quantity * line.unitPrice;
      }
      return acc;
    }, 0);
    return roundMoney(sum);
  }

  ensurePending() {
    if (this.status !== BudgetStatus.PENDING) {
      throw new BusinessRuleError(409, 'El presupuesto ya no está pendiente de decisión');
    }
  }

  approve({ channel, person, date, validityDays }) {
    this.ensurePending();

    if (this.lines.length === 0) {
      throw new BusinessRuleError(400, 'El presupuesto no tiene líneas');
    }

    const now = date instanceof Date ? date : new Date(date);
    const issued = new Date(this.issuedAt);
    if (now.getTime() - issued.getTime() > validityDays * MS_PER_DAY) {
      throw new BusinessRuleError(
        409,
        `El presupuesto ha superado el plazo de validez de ${validityDays} días`,
      );
    }

    this.status = BudgetStatus.APPROVED;
    this.decisions.push({
      decision: BudgetStatus.APPROVED,
      channel,
      person,
      date: now.toISOString(),
    });
  }

  reject({ channel, person, date, diagnosticFee }) {
    this.ensurePending();

    const now = date instanceof Date ? date : new Date(date);
    this.status = BudgetStatus.REJECTED;
    this.diagnosticFee = roundMoney(diagnosticFee);
    this.decisions.push({
      decision: BudgetStatus.REJECTED,
      channel,
      person,
      date: now.toISOString(),
    });
  }

>>>>>>> main
  toJSON() {
    return {
      id: this.id,
      entryOrder: this.entryOrder,
<<<<<<< HEAD
      version: this.version,
      status: this.status,
      hourlyRate: this.hourlyRate,
      lines: this.lines.map((line) => ({ ...line, subtotal: line.subtotal() })),
      total: this.total(),
=======
      customer: this.customer,
      vehicle: this.vehicle,
      version: this.version,
      status: this.status,
      lines: this.lines.map((line) => ({ ...line })),
      issuedAt: this.issuedAt,
      diagnosticFee: this.diagnosticFee,
      decisions: this.decisions.map((decision) => ({ ...decision })),
>>>>>>> main
    };
  }
}

<<<<<<< HEAD
module.exports = { Budget, BudgetStatus };
=======
module.exports = { Budget, BudgetStatus, roundMoney };
>>>>>>> main

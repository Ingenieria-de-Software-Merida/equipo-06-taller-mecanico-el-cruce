const { BusinessRuleError } = require('./BusinessRuleError');
const { BudgetLine, roundMoney } = require('./BudgetLine');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Estados del presupuesto (SDD 2.4). El cliente decide después: aprobado o rechazado. */
const BudgetStatus = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

/**
 * Importe de una línea. Las líneas de HU-XX son objetos BudgetLine y calculan su propio
 * subtotal; las de HU-09 son datos planos (MANO_OBRA / RECAMBIO) y se calculan aquí.
 */
function lineAmount(line) {
  if (line instanceof BudgetLine) {
    return line.subtotal();
  }
  if (line.type === 'MANO_OBRA') {
    return line.hours * line.hourlyRate;
  }
  if (line.type === 'RECAMBIO') {
    return line.quantity * line.unitPrice;
  }
  return 0;
}

/**
 * Presupuesto de una reparación (SDD 2.1, Presupuesto). Agrupa líneas de mano de obra y
 * de recambios y calcula el total; no guarda el total, se calcula siempre (SDD 3.1).
 * Cubre HU-XX (elaborarlo) y HU-09 (registrar la decisión del cliente).
 */
class Budget {
  /**
   * @param {object} data
   * @param {number} [data.id] Identificador; lo pone el repositorio al guardarlo.
   * @param {number} data.entryOrder Id de la orden de entrada de la que parte.
   * @param {number} [data.version] Versión del presupuesto; la 1 si es el primero.
   * @param {string} [data.status] Uno de BudgetStatus; nace PENDING.
   * @param {number} [data.hourlyRate] Tarifa por hora sin IVA aplicada (HU-XX).
   * @param {Array<object>} [data.lines] Líneas (BudgetLine o datos planos de HU-09).
   * @param {number} [data.customer] Cliente (HU-09).
   * @param {number} [data.vehicle] Vehículo (HU-09).
   * @param {string} [data.issuedAt] Fecha de emisión, base del plazo de validez (HU-09).
   * @param {number|null} [data.diagnosticFee] Cargo de diagnóstico si se rechaza (HU-09).
   * @param {Array<object>} [data.decisions] Decisiones del cliente (HU-09).
   */
  constructor(data) {
    this.id = data.id;
    this.entryOrder = data.entryOrder;
    this.customer = data.customer;
    this.vehicle = data.vehicle;
    this.version = data.version ?? 1;
    this.status = data.status ?? BudgetStatus.PENDING;
    this.hourlyRate = data.hourlyRate;
    this.lines = (data.lines || []).map((line) => (
      line instanceof BudgetLine ? line : { ...line }
    ));
    this.issuedAt = data.issuedAt;
    this.diagnosticFee = data.diagnosticFee;
    this.decisions = data.decisions
      ? data.decisions.map((decision) => ({ ...decision }))
      : undefined;
  }

  /**
   * Añade una línea (SDD 2.4, Presupuesto.agregarLinea).
   *
   * @param {BudgetLine} line Línea de mano de obra o de recambio, ya validada.
   * @throws {BusinessRuleError} 409 si el presupuesto ya está aprobado o rechazado.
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

  /** @returns {number} Suma de los importes de todas las líneas, sin IVA. */
  total() {
    return roundMoney(this.lines.reduce((sum, line) => sum + lineAmount(line), 0));
  }

  ensurePending() {
    if (this.status !== BudgetStatus.PENDING) {
      throw new BusinessRuleError(409, 'El presupuesto ya no está pendiente de decisión');
    }
  }

  recordDecision(entry) {
    this.decisions = [...(this.decisions || []), entry];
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
    this.recordDecision({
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
    this.recordDecision({
      decision: BudgetStatus.REJECTED,
      channel,
      person,
      date: now.toISOString(),
    });
  }

  /**
   * @returns {object} El presupuesto como lo ve el cliente HTTP. Las líneas de HU-XX
   *   llevan su subtotal; los campos que un presupuesto no tiene no aparecen.
   */
  toJSON() {
    return {
      id: this.id,
      entryOrder: this.entryOrder,
      customer: this.customer,
      vehicle: this.vehicle,
      version: this.version,
      status: this.status,
      hourlyRate: this.hourlyRate,
      lines: this.lines.map((line) => (
        line instanceof BudgetLine ? { ...line, subtotal: line.subtotal() } : { ...line }
      )),
      total: this.total(),
      issuedAt: this.issuedAt,
      diagnosticFee: this.diagnosticFee,
      decisions: this.decisions ? this.decisions.map((decision) => ({ ...decision })) : undefined,
    };
  }
}

module.exports = { Budget, BudgetStatus, roundMoney };

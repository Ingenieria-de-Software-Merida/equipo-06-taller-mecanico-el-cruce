const { BusinessRuleError } = require('./BusinessRuleError');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const BudgetStatus = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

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

  toJSON() {
    return {
      id: this.id,
      entryOrder: this.entryOrder,
      customer: this.customer,
      vehicle: this.vehicle,
      version: this.version,
      status: this.status,
      lines: this.lines.map((line) => ({ ...line })),
      issuedAt: this.issuedAt,
      diagnosticFee: this.diagnosticFee,
      decisions: this.decisions.map((decision) => ({ ...decision })),
    };
  }
}

module.exports = { Budget, BudgetStatus, roundMoney };
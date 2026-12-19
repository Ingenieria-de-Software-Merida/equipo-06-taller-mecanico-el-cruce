const { BusinessRuleError } = require('./BusinessRuleError');

/** Redondea un importe a céntimos, para que 0,1 + 0,2 sea 0,3. */
function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function isPositiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/**
 * Línea de un presupuesto (SDD 2.1, LineaPresupuesto): lo común a la mano de obra y a
 * los recambios. El presupuesto las trata por igual llamando a subtotal().
 */
class BudgetLine {
  /**
   * @param {string} description Texto de la línea.
   */
  constructor(description) {
    if (new.target === BudgetLine) {
      throw new TypeError('BudgetLine es abstracta: usa LaborLine o PartLine');
    }
    this.description = description;
  }

  /** @returns {number} Importe de la línea, sin IVA. Lo implementa cada subclase. */
  subtotal() {
    throw new TypeError('subtotal() lo implementa cada tipo de línea');
  }
}

/**
 * Mano de obra (SDD 2.1, LineaManoObra): horas por tarifa.
 */
class LaborLine extends BudgetLine {
  /**
   * @param {object} data
   * @param {number} data.hours Horas previstas, mayores que 0 (admite decimales).
   * @param {number} data.hourlyRate Tarifa por hora sin IVA, mayor que 0.
   * @throws {BusinessRuleError} 400 si las horas o la tarifa no son un número mayor que 0
   *   (LINEA_INVALIDA).
   */
  constructor({ hours, hourlyRate }) {
    super('Mano de obra');
    if (!isPositiveNumber(hours)) {
      throw new BusinessRuleError(400, 'Las horas de mano de obra deben ser un número mayor que 0');
    }
    if (!isPositiveNumber(hourlyRate)) {
      throw new BusinessRuleError(400, 'La tarifa por hora debe ser un número mayor que 0');
    }
    this.type = 'LABOR';
    this.hours = hours;
    this.hourlyRate = hourlyRate;
  }

  /** @returns {number} Horas por tarifa, redondeado a céntimos. */
  subtotal() {
    return roundMoney(this.hours * this.hourlyRate);
  }
}

/**
 * Recambio (SDD 2.1, LineaRecambio): cantidad por precio unitario.
 */
class PartLine extends BudgetLine {
  /**
   * @param {object} data
   * @param {string} data.description Nombre del recambio.
   * @param {number} data.quantity Unidades: entero mayor que 0.
   * @param {number} data.unitPrice Precio de una unidad sin IVA, mayor que 0.
   * @param {number} [data.part] Id del recambio del almacén, si se eligió de él.
   * @throws {BusinessRuleError} 400 si falta la descripción o la cantidad o el precio no
   *   son válidos (LINEA_INVALIDA).
   */
  constructor({
    description, quantity, unitPrice, part,
  }) {
    super(typeof description === 'string' ? description.trim() : description);
    if (typeof description !== 'string' || this.description === '') {
      throw new BusinessRuleError(400, 'Cada recambio necesita una descripción');
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new BusinessRuleError(400, 'La cantidad de cada recambio debe ser un entero mayor que 0');
    }
    if (!isPositiveNumber(unitPrice)) {
      throw new BusinessRuleError(400, 'El precio de cada recambio debe ser un número mayor que 0');
    }
    this.type = 'PART';
    this.quantity = quantity;
    this.unitPrice = unitPrice;
    if (part !== undefined) {
      this.part = part;
    }
  }

  /** @returns {number} Cantidad por precio unitario, redondeado a céntimos. */
  subtotal() {
    return roundMoney(this.quantity * this.unitPrice);
  }
}

module.exports = {
  BudgetLine, LaborLine, PartLine, roundMoney,
};

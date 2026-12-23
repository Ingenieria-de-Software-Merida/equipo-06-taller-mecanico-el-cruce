const { Budget } = require('../domain/Budget');
const { LaborLine, PartLine } = require('../domain/BudgetLine');

/**
 * Copia una línea. Las de HU-XX (LABOR / PART, ya sean objetos o datos planos como los
 * precargados) pasan a LaborLine / PartLine; las de HU-09 (MANO_OBRA / RECAMBIO) se
 * quedan como datos planos.
 */
function toLine(line) {
  if (line instanceof LaborLine || line.type === 'LABOR') {
    return new LaborLine(line);
  }
  if (line instanceof PartLine || line.type === 'PART') {
    return new PartLine(line);
  }
  return { ...line };
}

/** Construye un presupuesto a partir de datos planos (por ejemplo, los precargados). */
function toBudget(data) {
  const plain = data instanceof Budget ? data : { ...data };
  return new Budget({
    id: plain.id,
    entryOrder: plain.entryOrder,
    customer: plain.customer,
    vehicle: plain.vehicle,
    version: plain.version,
    status: plain.status,
    hourlyRate: plain.hourlyRate,
    lines: (plain.lines || []).map(toLine),
    issuedAt: plain.issuedAt,
    diagnosticFee: plain.diagnosticFee,
    decisions: plain.decisions,
  });
}

/**
 * Presupuestos en memoria (SDD 2.4, RepositorioPresupuestos). Nada se borra: un
 * presupuesto nuevo de la misma orden es una versión nueva (SDD 3.1, único por orden de
 * entrada y versión). Como InMemoryRepository, guarda y devuelve el mismo objeto.
 */
class BudgetRepository {
  /**
   * @param {Array<object>} initialBudgets Presupuestos con los que arranca.
   */
  constructor(initialBudgets = []) {
    this.budgets = new Map();
    this.lastId = 0;
    initialBudgets.forEach((budget) => this.save(budget));
  }

  /**
   * @param {number|string} id Identificador del presupuesto.
   * @returns {Budget|undefined} El presupuesto, o undefined si no existe.
   */
  get(id) {
    return this.budgets.get(Number(id));
  }

  /** Igual que get, pero devuelve null si no existe (como InMemoryRepository). */
  findById(id) {
    return this.get(id) ?? null;
  }

  /**
   * Guarda un presupuesto nuevo (le asigna el siguiente id) o sustituye el que tiene el
   * mismo id.
   *
   * @param {Budget|object} budget Presupuesto que se guarda.
   * @returns {Budget} El presupuesto guardado, con su id.
   */
  save(budget) {
    const stored = budget instanceof Budget ? budget : toBudget(budget);
    if (stored.id === undefined) {
      stored.id = this.lastId + 1;
    }
    if (typeof stored.id === 'number' && stored.id > this.lastId) {
      this.lastId = stored.id;
    }
    this.budgets.set(stored.id, stored);
    return stored;
  }

  /** @returns {Array<Budget>} Todos los presupuestos. */
  all() {
    return Array.from(this.budgets.values());
  }

  /**
   * @param {function(Budget): boolean} [condition] Filtro; sin él, devuelve todos.
   * @returns {Array<Budget>} Los presupuestos que cumplen la condición.
   */
  findAll(condition = () => true) {
    return this.all().filter(condition);
  }

  /**
   * @param {number} entryOrder Id de la orden de entrada.
   * @returns {number} La versión que le toca al siguiente presupuesto de esa orden.
   */
  nextVersion(entryOrder) {
    const versions = this.findAll((budget) => budget.entryOrder === entryOrder)
      .map((budget) => budget.version);
    return Math.max(0, ...versions) + 1;
  }
}

module.exports = { BudgetRepository };

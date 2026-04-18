// localStorage 封装
const DB = {
  KEY: 'moneybook_records',
  BUDGET_KEY: 'moneybook_budgets',

  getAll() {
    try {
      return JSON.parse(localStorage.getItem(this.KEY)) || [];
    } catch { return []; }
  },

  save(records) {
    localStorage.setItem(this.KEY, JSON.stringify(records));
  },

  add(record) {
    const records = this.getAll();
    record.id = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    record.createdAt = Date.now();
    records.push(record);
    this.save(records);
    return record;
  },

  addBatch(newRecords, options = {}) {
    const existing = this.getAll();
    const { skipDuplicates = true, source = 'import' } = options;
    let added = 0, skipped = 0;

    newRecords.forEach(record => {
      // 去重：同日期+同金额+同描述
      if (skipDuplicates) {
        const isDup = existing.some(e =>
          e.date.slice(0, 16) === record.date.slice(0, 16) &&
          e.amount === record.amount &&
          e.note === record.note
        );
        if (isDup) { skipped++; return; }
      }

      record.id = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      record.createdAt = Date.now();
      record.source = record.source || source;
      existing.push(record);
      added++;
    });

    this.save(existing);
    return { added, skipped, total: newRecords.length };
  },

  update(id, updates) {
    const records = this.getAll();
    const idx = records.findIndex(r => r.id === id);
    if (idx === -1) return null;
    Object.assign(records[idx], updates);
    this.save(records);
    return records[idx];
  },

  delete(id) {
    const records = this.getAll().filter(r => r.id !== id);
    this.save(records);
  },

  getByDateRange(start, end) {
    return this.getAll().filter(r => {
      const d = new Date(r.date).getTime();
      return d >= start && d <= end;
    });
  },

  getByMonth(year, month) {
    const start = new Date(year, month - 1, 1).getTime();
    const end = new Date(year, month, 0, 23, 59, 59, 999).getTime();
    return this.getByDateRange(start, end);
  },

  // 预算
  getBudgets() {
    try {
      return JSON.parse(localStorage.getItem(this.BUDGET_KEY)) || {};
    } catch { return {}; }
  },

  setBudget(monthKey, amount) {
    const budgets = this.getBudgets();
    budgets[monthKey] = amount;
    localStorage.setItem(this.BUDGET_KEY, JSON.stringify(budgets));
  },

  getBudget(monthKey) {
    return this.getBudgets()[monthKey] || 0;
  },

  // 导出为 JSON（用于同步）
  exportJSON() {
    return {
      records: this.getAll(),
      budgets: this.getBudgets(),
      exportedAt: new Date().toISOString()
    };
  },

  // 从 JSON 导入（合并模式）
  importJSON(data) {
    if (!data || !Array.isArray(data.records)) return { added: 0, skipped: 0 };
    return this.addBatch(data.records, { skipDuplicates: true });
  }
};

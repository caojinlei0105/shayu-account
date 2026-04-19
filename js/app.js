// 主逻辑
const App = {
  currentPage: 'book',
  currentType: 'expense',
  selectedCategory: null,
  amountStr: '',
  editingId: null,
  filterCategory: null,
  filterType: null,
  searchKeyword: '',
  statsYear: new Date().getFullYear(),
  statsMonth: new Date().getMonth() + 1,

  init() {
    this.bindTabs();
    this.renderBookPage();
    this.renderBillPage();
    this.renderStatsPage();
    this.renderBudgetPage();
    this.renderImportPage();
    this.renderSettingsPage();
    this.showPage('book');
  },

  // 底部导航
  bindTabs() {
    document.querySelectorAll('.tab-bar .tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const page = tab.dataset.page;
        this.showPage(page);
      });
    });
  },

  showPage(page) {
    this.currentPage = page;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');
    document.querySelectorAll('.tab-bar .tab').forEach(t => {
      t.classList.toggle('active', t.dataset.page === page);
    });
    if (page === 'bill') this.renderBillPage();
    if (page === 'stats') this.renderStatsPage();
    if (page === 'budget') this.renderBudgetPage();
    if (page === 'import') this.renderImportPage();
  },

  // ========== 记账页 ==========
  renderBookPage() {
    const page = document.getElementById('page-book');
    page.innerHTML = `
      <div class="type-switch">
        <button id="type-expense" class="active-expense" onclick="App.setType('expense')">支出</button>
        <button id="type-income" onclick="App.setType('income')">收入</button>
      </div>
      <div class="amount-display">
        <span class="currency">¥</span><span id="amount-text">0</span>
      </div>
      <div class="category-grid" id="category-grid"></div>
      <div class="date-row">
        <span>📅</span>
        <input type="date" id="book-date" />
      </div>
      <input class="note-input" id="book-note" placeholder="添加备注（选填）" />
      <div class="num-pad" id="num-pad"></div>
      <button class="save-btn" id="save-btn" onclick="App.saveRecord()">记一笔</button>
    `;

    document.getElementById('book-date').value = this.todayStr();
    this.renderCategories();
    this.renderNumPad();
  },

  todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  },

  setType(type) {
    this.currentType = type;
    this.selectedCategory = null;
    const expBtn = document.getElementById('type-expense');
    const incBtn = document.getElementById('type-income');
    expBtn.className = type === 'expense' ? 'active-expense' : '';
    incBtn.className = type === 'income' ? 'active-income' : '';
    this.renderCategories();
  },

  renderCategories() {
    const grid = document.getElementById('category-grid');
    const cats = CATEGORIES[this.currentType];
    grid.innerHTML = cats.map(c => `
      <div class="category-item ${this.selectedCategory === c.id ? 'selected' : ''}" onclick="App.selectCategory('${c.id}')">
        <span class="cat-icon">${c.icon}</span>
        <span class="cat-name">${c.name}</span>
      </div>
    `).join('');
  },

  selectCategory(id) {
    this.selectedCategory = id;
    this.renderCategories();
  },

  renderNumPad() {
    const pad = document.getElementById('num-pad');
    const keys = ['1','2','3','del','4','5','6','+','7','8','9','-','0','00','.','ok'];
    pad.innerHTML = keys.map(k => {
      let cls = '';
      let text = k;
      if (k === 'del') { cls = 'key-del'; text = '⌫'; }
      if (k === '.') { cls = 'key-dot'; text = '.'; }
      if (k === 'ok') { cls = 'key-ok'; text = '记一笔'; }
      return `<button class="${cls}" onclick="App.onPad('${k}')">${text}</button>`;
    }).join('');
  },

  onPad(key) {
    if (key === 'del') {
      this.amountStr = this.amountStr.slice(0, -1);
    } else if (key === 'ok') {
      this.saveRecord();
      return;
    } else if (key === '.') {
      if (!this.amountStr.includes('.')) {
        this.amountStr += this.amountStr ? '.' : '0.';
      }
    } else if (key === '+' || key === '-') {
      if (this.amountStr && !['+','-'].includes(this.amountStr.slice(-1))) {
        this.amountStr += key;
      }
    } else {
      // 限制小数位
      if (this.amountStr.includes('.')) {
        const parts = this.amountStr.split('.');
        if (parts.length > 2) return;
        // 简单处理：不支持表达式中的小数
        const afterDot = this.amountStr.split('.').pop();
        if (afterDot.length >= 2 && !['+','-'].some(op => this.amountStr.includes(op))) return;
      }
      this.amountStr += key;
    }
    document.getElementById('amount-text').textContent = this.amountStr || '0';
  },

  calcAmount(str) {
    // 简单表达式计算：只支持数字和 +-.
    if (!/^[\d.+\-]+$/.test(str)) return 0;
    try { return Function('"use strict"; return (' + str + ')')(); }
    catch { return 0; }
  },

  saveRecord() {
    const amount = this.calcAmount(this.amountStr);
    if (amount <= 0) { this.toast('请输入金额'); return; }
    if (!this.selectedCategory) { this.toast('请选择分类'); return; }

    const date = document.getElementById('book-date').value;
    const note = document.getElementById('book-note').value.trim();

    DB.add({
      type: this.currentType,
      amount: Math.round(amount * 100) / 100,
      category: this.selectedCategory,
      note,
      date: date + 'T' + new Date().toTimeString().slice(0, 8)
    });

    this.toast('记账成功 ✓');
    this.amountStr = '';
    this.selectedCategory = null;
    document.getElementById('amount-text').textContent = '0';
    document.getElementById('book-note').value = '';
    this.renderCategories();
  },

  // ========== 账单页 ==========
  renderBillPage() {
    const page = document.getElementById('page-bill');
    const records = DB.getAll().sort((a, b) => new Date(b.date) - new Date(a.date));

    // 按日分组
    const grouped = {};
    records.forEach(r => {
      const day = r.date.slice(0, 10);
      if (!grouped[day]) grouped[day] = [];
      grouped[day].push(r);
    });

    let listHtml = '';
    if (Object.keys(grouped).length === 0) {
      listHtml = '<div class="empty-state"><div class="empty-icon">📝</div>还没有记录，快去记一笔吧</div>';
    } else {
      Object.entries(grouped).forEach(([day, items]) => {
        const dayExpense = items.filter(i => i.type === 'expense').reduce((s, i) => s + i.amount, 0);
        const weekDay = ['日','一','二','三','四','五','六'][new Date(day).getDay()];
        listHtml += `<div class="bill-date-group">
          <div class="bill-date-label">${day} 周${weekDay}${dayExpense > 0 ? '　支出 ¥' + dayExpense.toFixed(2) : ''}</div>
          ${items.map(r => {
            const cat = [...CATEGORIES.expense, ...CATEGORIES.income].find(c => c.id === r.category);
            const icon = cat ? cat.icon : '📌';
            const name = cat ? cat.name : r.category;
            return `<div class="bill-item" onclick="App.editRecord('${r.id}')">
              <span class="bill-icon">${icon}</span>
              <div class="bill-info">
                <div class="bill-cat">${name}</div>
                ${r.note ? '<div class="bill-note">' + this.escapeHtml(r.note) + '</div>' : ''}
              </div>
              <div class="bill-amount ${r.type}">${r.type === 'expense' ? '-' : '+'}¥${r.amount.toFixed(2)}</div>
              <button class="bill-delete" onclick="event.stopPropagation(); App.deleteRecord('${r.id}')">✕</button>
            </div>`;
          }).join('')}
        </div>`;
      });
    }

    page.innerHTML = `
      <div class="page-header">账单</div>
      <input class="search-bar" placeholder="搜索备注..." oninput="App.searchBills(this.value)" />
      <div id="bill-list">${listHtml}</div>
    `;
  },

  searchBills(keyword) {
    this.searchKeyword = keyword.toLowerCase();
    const allItems = document.querySelectorAll('#bill-list .bill-item');
    allItems.forEach(item => {
      const note = item.querySelector('.bill-note');
      const match = !keyword || (note && note.textContent.toLowerCase().includes(keyword));
      item.style.display = match ? '' : 'none';
    });
  },

  deleteRecord(id) {
    if (confirm('确定删除这条记录？')) {
      DB.delete(id);
      this.renderBillPage();
      this.toast('已删除');
    }
  },

  editRecord(id) {
    const record = DB.getAll().find(r => r.id === id);
    if (!record) return;
    const modal = document.getElementById('edit-modal');
    modal.classList.add('show');
    document.getElementById('edit-amount').value = record.amount;
    document.getElementById('edit-note').value = record.note || '';
    this.editingId = id;
  },

  confirmEdit() {
    if (!this.editingId) return;
    const amount = parseFloat(document.getElementById('edit-amount').value);
    if (isNaN(amount) || amount <= 0) { this.toast('金额无效'); return; }
    DB.update(this.editingId, {
      amount: Math.round(amount * 100) / 100,
      note: document.getElementById('edit-note').value.trim()
    });
    document.getElementById('edit-modal').classList.remove('show');
    this.editingId = null;
    this.renderBillPage();
    this.toast('已更新');
  },

  closeModal() {
    document.getElementById('edit-modal').classList.remove('show');
    this.editingId = null;
  },

  // ========== 统计页 ==========
  renderStatsPage() {
    const page = document.getElementById('page-stats');
    const y = this.statsYear, m = this.statsMonth;
    const summary = Stats.monthlySummary(y, m);
    const ranking = Stats.categoryRanking(summary.expenseByCategory);
    const budget = DB.getBudget(`${y}-${m}`);
    const budgetPercent = budget > 0 ? (summary.totalExpense / budget * 100).toFixed(1) : 0;

    page.innerHTML = `
      <div class="month-nav">
        <button onclick="App.changeMonth(-1)">◀</button>
        <span class="month-label">${y}年${m}月</span>
        <button onclick="App.changeMonth(1)">▶</button>
      </div>
      <div class="summary-row">
        <div class="summary-item">
          <div class="s-label">支出</div>
          <div class="s-value expense">¥${summary.totalExpense.toFixed(2)}</div>
        </div>
        <div class="summary-item">
          <div class="s-label">收入</div>
          <div class="s-value income">¥${summary.totalIncome.toFixed(2)}</div>
        </div>
        <div class="summary-item">
          <div class="s-label">结余</div>
          <div class="s-value ${(summary.totalIncome - summary.totalExpense) >= 0 ? 'income' : 'expense'}">¥${(summary.totalIncome - summary.totalExpense).toFixed(2)}</div>
        </div>
      </div>
      ${budget > 0 ? `
      <div class="budget-progress">
        <div class="bp-label"><span>预算</span><span>¥${summary.totalExpense.toFixed(2)} / ¥${budget.toFixed(2)}</span></div>
        <div class="bp-bar"><div class="bp-fill ${budgetPercent > 100 ? 'over' : budgetPercent > 80 ? 'warn' : 'ok'}" style="width:${Math.min(budgetPercent, 100)}%"></div></div>
      </div>` : ''}
      <div class="card">
        <div style="font-weight:600; margin-bottom:8px;">支出分类</div>
        <div class="chart-container">
          <canvas id="pie-chart"></canvas>
        </div>
        <div class="rank-list">
          ${ranking.map((r, i) => {
            const pct = summary.totalExpense > 0 ? (r.amount / summary.totalExpense * 100) : 0;
            return `<div class="rank-item">
              <span class="rank-name">${r.name}</span>
              <div class="rank-bar-bg"><div class="rank-bar" style="width:${pct}%"></div></div>
              <span class="rank-amount">¥${r.amount.toFixed(2)}</span>
            </div>`;
          }).join('')}
          ${ranking.length === 0 ? '<div style="text-align:center;color:#999;padding:20px;">暂无数据</div>' : ''}
        </div>
      </div>
      <div class="card">
        <div style="font-weight:600; margin-bottom:8px;">每日支出趋势</div>
        <div class="chart-container">
          <canvas id="line-chart" class="line-chart"></canvas>
        </div>
      </div>
    `;

    // 绘制图表（延迟确保 canvas 渲染完成）
    requestAnimationFrame(() => {
      Stats.drawPieChart('pie-chart', ranking.map(r => ({ ...r })));
      Stats.drawLineChart('line-chart', summary.dailyExpense, y, m);
    });
  },

  changeMonth(delta) {
    this.statsMonth += delta;
    if (this.statsMonth > 12) { this.statsMonth = 1; this.statsYear++; }
    if (this.statsMonth < 1) { this.statsMonth = 12; this.statsYear--; }
    this.renderStatsPage();
  },

  // ========== 预算页 ==========
  renderBudgetPage() {
    const page = document.getElementById('page-budget');
    const y = new Date().getFullYear(), m = new Date().getMonth() + 1;
    const key = `${y}-${m}`;
    const budget = DB.getBudget(key);
    const summary = Stats.monthlySummary(y, m);
    const percent = budget > 0 ? (summary.totalExpense / budget * 100).toFixed(1) : 0;

    page.innerHTML = `
      <div class="page-header">预算管理</div>
      <div class="card">
        <div style="font-weight:600; margin-bottom:10px;">${y}年${m}月预算</div>
        <div class="budget-input-row">
          <input type="number" id="budget-amount" placeholder="输入月度预算" value="${budget || ''}" />
          <button onclick="App.setBudget()">设置</button>
        </div>
        ${budget > 0 ? `
        <div class="budget-progress">
          <div class="bp-label"><span>已使用 ${percent}%</span><span>¥${summary.totalExpense.toFixed(2)} / ¥${budget.toFixed(2)}</span></div>
          <div class="bp-bar"><div class="bp-fill ${percent > 100 ? 'over' : percent > 80 ? 'warn' : 'ok'}" style="width:${Math.min(percent, 100)}%"></div></div>
          ${percent > 100 ? '<div style="color:var(--danger); font-size:12px; margin-top:6px;">⚠️ 已超出预算！</div>' : ''}
        </div>` : ''}
      </div>
    `;
  },

  setBudget() {
    const y = new Date().getFullYear(), m = new Date().getMonth() + 1;
    const amount = parseFloat(document.getElementById('budget-amount').value);
    if (isNaN(amount) || amount <= 0) { this.toast('请输入有效预算'); return; }
    DB.setBudget(`${y}-${m}`, amount);
    this.toast('预算已设置');
    this.renderBudgetPage();
  },

  // ========== 导入页 ==========
  renderImportPage() {
    const page = document.getElementById('page-import');
    page.innerHTML = `
      <div class="page-header">导入账单</div>
      <div class="card">
        <div style="font-weight:600; margin-bottom:10px;">📥 从支付宝/微信/银行导入</div>
        <div style="font-size:13px; color:var(--text-secondary); margin-bottom:14px; line-height:1.6;">
          支持支付宝 CSV、微信 CSV、通用 CSV 格式<br>
          系统会自动识别来源并智能分类<br>
          重复记录会自动跳过
        </div>
        <div class="import-upload" onclick="document.getElementById('file-input').click()">
          <span style="font-size:36px;">📁</span>
          <div>点击选择 CSV 文件</div>
          <div style="font-size:12px; color:var(--text-secondary);">支付宝/微信/银行账单</div>
        </div>
        <input type="file" id="file-input" accept=".csv,.txt" style="display:none" onchange="App.handleFileImport(event)" />
      </div>
      <div id="import-result"></div>
      <div class="card" style="margin-top:12px;">
        <div style="font-weight:600; margin-bottom:8px;">💡 导出教程</div>
        <div style="font-size:13px; color:var(--text-secondary); line-height:1.8;">
          <b>支付宝：</b>我的 → 账单 → 右上角… → 导出账单 → CSV<br>
          <b>微信：</b>我 → 服务 → 钱包 → 账单 → 常见问题 → 下载账单<br>
          <b>银行：</b>APP → 明细/流水 → 导出/下载
        </div>
      </div>
    `;
  },

  handleFileImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const result = BillParser.parse(text);

      if (result.error) {
        document.getElementById('import-result').innerHTML = `
          <div class="card" style="border-left:4px solid var(--danger);">
            <div style="color:var(--danger); font-weight:600;">❌ 导入失败</div>
            <div style="font-size:13px; margin-top:4px;">${result.error}</div>
          </div>
        `;
        return;
      }

      if (result.records.length === 0) {
        document.getElementById('import-result').innerHTML = `
          <div class="card" style="border-left:4px solid #ffa94d;">
            <div style="color:#ffa94d; font-weight:600;">⚠️ 未找到有效记录</div>
            <div style="font-size:13px; margin-top:4px;">账单中可能没有可导入的交易记录</div>
          </div>
        `;
        return;
      }

      const importResult = DB.addBatch(result.records, { skipDuplicates: true, source: result.source });

      const catCount = {};
      let totalExpense = 0, totalIncome = 0;
      result.records.forEach(r => {
        const catName = CATEGORY_MAP[r.category] || r.category;
        catCount[catName] = (catCount[catName] || 0) + 1;
        if (r.type === 'expense') totalExpense += r.amount;
        else totalIncome += r.amount;
      });

      const sourceLabel = result.source === 'alipay' ? '支付宝' : result.source === 'wechat' ? '微信' : '通用';

      document.getElementById('import-result').innerHTML = `
        <div class="card" style="border-left:4px solid var(--success);">
          <div style="color:var(--success); font-weight:600; font-size:16px;">✅ 导入成功</div>
          <div style="margin-top:10px; font-size:13px; line-height:1.8;">
            <div>📦 来源：<b>${sourceLabel}</b></div>
            <div>📥 新增：<b>${importResult.added}</b> 条${importResult.skipped > 0 ? `　⏭️ 跳过重复：<b>${importResult.skipped}</b> 条` : ''}</div>
            <div>🔴 支出：<b>¥${totalExpense.toFixed(2)}</b>（${result.records.filter(r=>r.type==='expense').length}笔）</div>
            <div>🟢 收入：<b>¥${totalIncome.toFixed(2)}</b>（${result.records.filter(r=>r.type==='income').length}笔）</div>
          </div>
          <div style="margin-top:10px; font-weight:600; font-size:13px;">分类分布：</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">
            ${Object.entries(catCount).sort((a,b)=>b[1]-a[1]).map(([name, count]) =>
              `<span style="background:#f0f0f0; padding:3px 10px; border-radius:12px; font-size:12px;">${name} ${count}笔</span>`
            ).join('')}
          </div>
        </div>
      `;
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
  },

  // ========== 设置页 ==========
  renderSettingsPage() {
    const total = DB.getAll().length;
    const page = document.getElementById('page-settings');
    page.innerHTML = `
      <div class="page-header">设置</div>
      <div class="card">
        <div class="setting-item" onclick="App.exportCSV()">
          <span class="si-label">📄 导出数据（CSV）</span>
          <span class="si-value">${total} 条记录</span>
        </div>
        <div class="setting-item" onclick="App.loadPresetData()">
          <span class="si-label">📥 加载预置账单（1-3月）</span>
          <span class="si-value">166 条</span>
        </div>
        <div class="setting-item" onclick="App.clearData()">
          <span class="si-label">🗑️ 清空所有数据</span>
        </div>
      </div>
      <div class="card" style="text-align:center; color:var(--text-secondary); font-size:12px;">
        🦈 鲨鱼记账 · 数据存储在本地浏览器
      </div>
    `;
  },

  // 加载预置导入数据（从同域 import-data.json）
  loadPresetData() {
    this.toast('正在加载...');
    fetch('./import-data.json')
      .then(r => { if (!r.ok) throw new Error('文件不存在'); return r.json(); })
      .then(data => {
        const result = DB.importJSON(data);
        const meta = data.meta || {};
        this.toast(`成功导入 ${result.added} 条记录`);
        this.renderSettingsPage();
        this.renderBillPage();
        this.renderStatsPage();
        this.renderBudgetPage();
      })
      .catch(err => {
        this.toast('加载失败：' + err.message);
      });
  },

  exportCSV() {
    const records = DB.getAll().sort((a, b) => new Date(a.date) - new Date(b.date));
    if (records.length === 0) { this.toast('暂无数据'); return; }
    const header = '日期,类型,分类,金额,备注\n';
    const rows = records.map(r =>
      `${r.date},${r.type === 'expense' ? '支出' : '收入'},${CATEGORY_MAP[r.category] || r.category},${r.amount},"${r.note || ''}"`
    ).join('\n');
    const bom = '\uFEFF';
    const blob = new Blob([bom + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `记账_${this.todayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast('导出成功');
  },

  clearData() {
    if (confirm('确定清空所有记账数据？此操作不可恢复！')) {
      localStorage.removeItem(DB.KEY);
      localStorage.removeItem(DB.BUDGET_KEY);
      this.toast('数据已清空');
      this.renderBillPage();
      this.renderStatsPage();
      this.renderBudgetPage();
      this.renderSettingsPage();
    }
  },

  // ========== 工具 ==========
  toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1500);
  },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());

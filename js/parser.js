// 账单解析器 - 支付宝 / 微信 / 通用 CSV
const BillParser = {

  // 自动检测格式并解析
  parse(csvText) {
    const lines = csvText.trim().split('\n');
    if (lines.length < 2) return { error: '文件为空或格式不正确' };

    // 检测来源
    const source = this.detectSource(lines[0]);
    if (source === 'alipay') return this.parseAlipay(lines);
    if (source === 'wechat') return this.parseWechat(lines);
    // 通用解析
    return this.parseGeneric(lines);
  },

  // 检测账单来源
  detectSource(headerLine) {
    const h = headerLine.toLowerCase();
    if (h.includes('交易号') && h.includes('商家订单号')) return 'alipay';
    if (h.includes('交易时间') && (h.includes('交易对方') || h.includes('商品'))) return 'wechat';
    return 'unknown';
  },

  // 支付宝账单解析
  // 格式：交易号,商家订单号,交易创建时间,付款时间,最近修改时间,交易来源地,类型,交易对方,商品名称,金额（元）,收/支,交易状态,服务费（元）,成功退款（元）,备注,资金状态
  parseAlipay(lines) {
    const records = [];
    const header = lines[0].split(',');
    
    // 找到关键列索引（兼容不同版本）
    const findCol = (keywords) => {
      for (let i = 0; i < header.length; i++) {
        for (const kw of keywords) {
          if (header[i].includes(kw)) return i;
        }
      }
      return -1;
    };

    const colDate = findCol(['交易创建时间', '付款时间']);
    const colTarget = findCol(['交易对方']);
    const colDesc = findCol(['商品名称', '商品说明']);
    const colAmount = findCol(['金额（元）', '金额']);
    const colType = findCol(['收/支']);
    const colStatus = findCol(['交易状态']);

    if (colAmount === -1) return { error: '无法识别支付宝账单格式' };

    for (let i = 1; i < lines.length; i++) {
      const line = this.parseCSVLine(lines[i]);
      if (line.length <= Math.max(colDate, colAmount)) continue;

      const status = colStatus >= 0 ? line[colStatus] : '';
      if (status.includes('退款成功') || status.includes('交易关闭')) continue;

      const amount = Math.abs(parseFloat(line[colAmount] || '0'));
      if (isNaN(amount) || amount === 0) continue;

      const typeStr = colType >= 0 ? line[colType] : '';
      const type = typeStr.includes('收入') ? 'income' : 'expense';
      const dateStr = colDate >= 0 ? line[colDate] : '';
      const target = colTarget >= 0 ? line[colTarget] : '';
      const desc = colDesc >= 0 ? line[colDesc] : '';
      const fullDesc = [desc, target].filter(Boolean).join(' - ');

      const aiResult = aiClassify(fullDesc, type === 'expense' ? -amount : amount);

      records.push({
        type,
        amount,
        category: aiResult.category,
        note: fullDesc,
        date: this.normalizeDate(dateStr),
        source: 'alipay',
        aiConfidence: aiResult.confidence
      });
    }

    return { source: 'alipay', records, total: records.length };
  },

  // 微信账单解析
  // 格式：交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注
  parseWechat(lines) {
    const records = [];
    const header = lines[0].split(',');

    const findCol = (keywords) => {
      for (let i = 0; i < header.length; i++) {
        for (const kw of keywords) {
          if (header[i].includes(kw)) return i;
        }
      }
      return -1;
    };

    const colDate = findCol(['交易时间']);
    const colType = findCol(['交易类型']);
    const colTarget = findCol(['交易对方']);
    const colDesc = findCol(['商品']);
    const colDir = findCol(['收/支']);
    const colAmount = findCol(['金额']);
    const colStatus = findCol(['当前状态']);

    if (colAmount === -1) return { error: '无法识别微信账单格式' };

    for (let i = 1; i < lines.length; i++) {
      const line = this.parseCSVLine(lines[i]);
      if (line.length <= Math.max(colDate, colAmount)) continue;

      const status = colStatus >= 0 ? line[colStatus] : '';
      if (status.includes('已退款') || status.includes('无效')) continue;

      const amount = Math.abs(parseFloat(line[colAmount] || '0'));
      if (isNaN(amount) || amount === 0) continue;

      const dirStr = colDir >= 0 ? line[colDir] : '';
      const type = dirStr.includes('收入') ? 'income' : 'expense';
      const dateStr = colDate >= 0 ? line[colDate] : '';
      const target = colTarget >= 0 ? line[colTarget] : '';
      const desc = colDesc >= 0 ? line[colDesc] : '';
      const fullDesc = [desc, target].filter(Boolean).join(' - ');

      const aiResult = aiClassify(fullDesc, type === 'expense' ? -amount : amount);

      records.push({
        type,
        amount,
        category: aiResult.category,
        note: fullDesc,
        date: this.normalizeDate(dateStr),
        source: 'wechat',
        aiConfidence: aiResult.confidence
      });
    }

    return { source: 'wechat', records, total: records.length };
  },

  // 通用 CSV 解析
  parseGeneric(lines) {
    const records = [];
    // 尝试按列解析：假设常见格式
    // date,desc,amount 或 desc,amount,date 等
    const header = lines[0].split(',').map(h => h.trim().toLowerCase());
    
    const findCol = (keywords) => {
      for (let i = 0; i < header.length; i++) {
        for (const kw of keywords) {
          if (header[i].includes(kw)) return i;
        }
      }
      return -1;
    };

    const colDate = findCol(['日期','时间','date','time']);
    const colDesc = findCol(['描述','摘要','备注','说明','desc','note','memo','category']);
    const colAmount = findCol(['金额','amount','money']);

    for (let i = 1; i < lines.length; i++) {
      const line = this.parseCSVLine(lines[i]);
      if (line.length < 2) continue;

      let amount, date, desc;
      if (colDate >= 0 && colDesc >= 0 && colAmount >= 0) {
        amount = Math.abs(parseFloat(line[colAmount] || '0'));
        date = line[colDate];
        desc = line[colDesc];
      } else if (line.length >= 3) {
        // 猜测顺序
        amount = parseFloat(line.find(c => !isNaN(parseFloat(c))) || '0');
        date = line.find(c => /\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/.test(c)) || '';
        desc = line.filter(c => c !== String(amount) && c !== date).join(' ');
      } else {
        continue;
      }

      if (isNaN(amount) || amount === 0) continue;

      const aiResult = aiClassify(desc, -amount);
      records.push({
        type: amount >= 0 ? 'expense' : 'income',
        amount: Math.abs(amount),
        category: aiResult.category,
        note: desc,
        date: this.normalizeDate(date),
        source: 'generic',
        aiConfidence: aiResult.confidence
      });
    }

    return { source: 'generic', records, total: records.length };
  },

  // CSV 行解析（处理引号内的逗号）
  parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  },

  // 日期格式标准化 → ISO string
  normalizeDate(dateStr) {
    if (!dateStr) return new Date().toISOString();
    // 支付宝：2026-04-18 12:30:00
    // 微信：2026-04-18 12:30:00
    // 其他：2026/04/18 或 2026-04-18
    const cleaned = dateStr.replace(/[\/]/g, '-').trim();
    if (cleaned.includes('T')) return cleaned;
    if (cleaned.includes(' ')) return cleaned.replace(' ', 'T');
    return cleaned + 'T00:00:00';
  }
};

// Telegram 对话记账 Bridge
// 当用户在 Telegram 中发送记账消息时，assistant 调用此模块处理
//
// 使用方式：在 assistant 收到消息后调用 TelegramBridge.parse(text)
// 返回结构化结果，assistant 决定是否写入存储

const TelegramBridge = {

  // 解析用户输入
  parse(text) {
    if (!text) return null;
    text = text.trim();
    if (!text) return null;

    // 查询类指令
    if (this.isQuery(text)) {
      return this.handleQuery(text);
    }

    // 记账类：尝试解析金额
    return this.parseRecord(text);
  },

  // 判断是否为查询
  isQuery(text) {
    const queries = ['本月支出', '本月收入', '今日记账', '本月餐饮', '本月交通', '本月购物',
                     '最近', '统计', '预算', '账单', '本月', '今天', '昨日'];
    return queries.some(q => text.includes(q));
  },

  // 处理查询
  handleQuery(text) {
    return { type: 'query', raw: text };
  },

  // 解析记账记录
  parseRecord(text) {
    const t = text;

    // 提取金额：支持 "15"、"15.5"、"+15000"、"-32"、"¥32" 等格式
    const amountMatch = t.match(/[¥￥]?\s*(\d+\.?\d*)/);
    if (!amountMatch) return null;

    const amount = parseFloat(amountMatch[1]);
    if (isNaN(amount) || amount <= 0) return null;

    // 判断收支
    const isIncome = t.includes('+') ||
      /收入|工资|奖金|到账|收款|转入|退款|报销|理财收入|利息/i.test(t);

    // 提取备注（去掉金额和分类关键词）
    let note = t.replace(/[¥￥+]+\s*/, '').replace(amountMatch[0], '').trim();

    // 提取分类（优先手动指定）
    const categoryKeywords = {
      food: ['餐饮', '吃饭', '外卖', '食堂', '零食', '饮料', '水果'],
      transport: ['交通', '打车', '地铁', '公交', '加油', '停车', '高铁', '火车', '机票'],
      shopping: ['购物', '淘宝', '京东', '拼多多', '超市', '商场'],
      fun: ['娱乐', '电影', '游戏', 'KTV', '旅游', '门票'],
      house: ['居住', '房租', '物业', '水电', '燃气', '维修'],
      medical: ['医疗', '医院', '药', '体检', '牙'],
      education: ['教育', '学费', '培训', '课程', '书'],
      phone: ['通讯', '话费', '充值', '流量', '宽带'],
      clothes: ['服饰', '衣服', '鞋', '裤子'],
      beauty: ['美容', '理发', '美发', '美甲', '护肤'],
      gift: ['人情', '红包', '转账', '份子'],
      entertain: ['招待', '请客', '宴请', '应酬', '饭局', '酒局', '洗浴', '按摩'],
      pet: ['宠物', '猫', '狗', '猫粮', '狗粮'],
      salary: ['工资', '薪资', '薪水'],
      bonus: ['奖金', '年终', '绩效', '补贴'],
      invest: ['理财', '利息', '分红', '基金', '股票'],
      parttime: ['兼职', '私活', '外包'],
      refund: ['退款', '退货'],
    };

    let category = null;
    for (const [catId, keywords] of Object.entries(categoryKeywords)) {
      for (const kw of keywords) {
        if (t.includes(kw)) {
          category = catId;
          // 从备注中移除分类关键词
          note = note.replace(new RegExp(kw, 'g'), '').trim();
          break;
        }
      }
      if (category) break;
    }

    if (!category) {
      category = isIncome ? 'other_inc' : 'other_exp';
    }

    // 清理备注
    note = note.replace(/[\s,，、]+/g, ' ').trim();

    return {
      type: isIncome ? 'income' : 'expense',
      amount,
      category,
      note: note || undefined,
      date: new Date().toISOString(),
    };
  },

  // 格式化记账结果为回复文本
  formatReply(record) {
    if (!record) return null;
    if (record.type === 'query') {
      return null; // 由 assistant 处理查询
    }

    const typeEmoji = record.type === 'income' ? '🟢' : '🔴';
    const typeLabel = record.type === 'income' ? '收入' : '支出';
    const sign = record.type === 'income' ? '+' : '-';

    // 找分类名
    let catName = record.category;
    const allCats = typeof CATEGORIES !== 'undefined' ? CATEGORIES : null;
    if (allCats) {
      const found = [...(allCats.expense || []), ...(allCats.income || [])].find(c => c.id === record.category);
      if (found) catName = `${found.icon} ${found.name}`;
    }

    const notePart = record.note ? ` · ${record.note}` : '';
    return `${typeEmoji} 已记：${typeLabel} ${sign}¥${record.amount.toFixed(2)}\n📁 ${catName}${notePart}`;
  }
};

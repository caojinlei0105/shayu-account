// 统计计算 + 图表绘制
const Stats = {
  // 月度统计
  monthlySummary(year, month) {
    const records = DB.getByMonth(year, month);
    let totalExpense = 0, totalIncome = 0;
    const expenseByCategory = {};
    const dailyExpense = {};

    records.forEach(r => {
      if (r.type === 'expense') {
        totalExpense += r.amount;
        expenseByCategory[r.category] = (expenseByCategory[r.category] || 0) + r.amount;
        const day = r.date.slice(0, 10);
        dailyExpense[day] = (dailyExpense[day] || 0) + r.amount;
      } else {
        totalIncome += r.amount;
      }
    });

    return { totalExpense, totalIncome, expenseByCategory, dailyExpense, count: records.length };
  },

  // 分类排行（排序）
  categoryRanking(expenseByCategory) {
    return Object.entries(expenseByCategory)
      .map(([id, amount]) => ({ id, name: CATEGORY_MAP[id] || id, amount }))
      .sort((a, b) => b.amount - a.amount);
  },

  // 绘制环形图
  drawPieChart(canvasId, data) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const size = canvas.clientWidth;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2, cy = size / 2;
    const radius = size * 0.38;
    const innerRadius = radius * 0.6;
    const total = data.reduce((s, d) => s + d.amount, 0);

    if (total === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
      ctx.fillStyle = '#f0f0f0';
      ctx.fill();
      ctx.fillStyle = '#999';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暂无数据', cx, cy + 5);
      return;
    }

    const colors = ['#ff6b6b','#ffa94d','#ffd43b','#69db7c','#38d9a9','#4dabf7','#748ffc','#9775fa','#f783ac','#e599f7','#ff8787','#74c0fc','#a9e34b','#da77f2'];
    let startAngle = -Math.PI / 2;

    data.forEach((d, i) => {
      const sliceAngle = (d.amount / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
      ctx.arc(cx, cy, innerRadius, startAngle + sliceAngle, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      startAngle += sliceAngle;
    });

    // 中心文字
    ctx.fillStyle = '#333';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`¥${total.toFixed(0)}`, cx, cy - 2);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#999';
    ctx.fillText('总支出', cx, cy + 16);
  },

  // 绘制折线图
  drawLineChart(canvasId, dailyExpense, year, month) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const days = new Date(year, month, 0).getDate();
    const values = [];
    let maxVal = 0;
    for (let d = 1; d <= days; d++) {
      const key = `${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const v = dailyExpense[key] || 0;
      values.push(v);
      if (v > maxVal) maxVal = v;
    }
    maxVal = maxVal || 1;

    const padL = 10, padR = 10, padT = 10, padB = 25;
    const chartW = w - padL - padR;
    const chartH = h - padT - padB;

    // 网格线
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padT + chartH * (1 - i / 4);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
    }

    // 折线
    const points = values.map((v, i) => ({
      x: padL + (i / (days - 1)) * chartW,
      y: padT + chartH * (1 - v / maxVal)
    }));

    // 填充区域
    ctx.beginPath();
    ctx.moveTo(points[0].x, padT + chartH);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length - 1].x, padT + chartH);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, padT, 0, padT + chartH);
    grad.addColorStop(0, 'rgba(77,171,247,0.3)');
    grad.addColorStop(1, 'rgba(77,171,247,0.02)');
    ctx.fillStyle = grad;
    ctx.fill();

    // 线条
    ctx.beginPath();
    points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = '#4dabf7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // X轴标签（每5天显示）
    ctx.fillStyle = '#999';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    for (let d = 1; d <= days; d += 5) {
      const x = padL + ((d - 1) / (days - 1)) * chartW;
      ctx.fillText(d + '日', x, h - 5);
    }
  }
};

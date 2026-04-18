# 🦈 鲨鱼记账 v1.0

轻量级个人记账工具，支持快速记账、CSV导入、统计分析和预算管理。

## 功能

- ✅ 快速记账（支出/收入，13+6个分类）
- ✅ 账单列表（按日分组，搜索、编辑、删除）
- ✅ 统计分析（月度收支、环形图、分类排行、每日趋势）
- ✅ 预算管理（月度预算设置、进度条提醒）
- ✅ CSV 导入（自动识别支付宝/微信/银行账单，智能分类，去重）
- ✅ 数据导出（CSV格式）
- ✅ Telegram 对话记账（通过 assistant bot 直接文字记账）
- ✅ PWA 支持（可添加到手机桌面）

## 快速启动

```bash
cd money-book
./serve.sh
# 或直接打开 index.html
```

打开 `http://localhost:8088` 即可使用。

## Telegram 对话记账

通过 assistant bot 直接发消息记账：

```
# 支出
咖啡 15
午餐 32 餐饮
打车 25 交通

# 收入
工资 15000
```

## 文件结构

```
money-book/
├── index.html          # 主页面
├── css/style.css       # 样式
├── js/
│   ├── data.js         # 分类配置 + AI分类规则
│   ├── storage.js      # localStorage 封装
│   ├── parser.js       # CSV 账单解析器
│   ├── stats.js        # 统计计算 + Canvas 图表
│   ├── app.js          # 主逻辑
│   └── telegram-bridge.js  # Telegram 记账接口
├── server.js           # 本地服务器
├── serve.sh            # 启动脚本
├── manifest.json       # PWA 配置
└── TELEGRAM.md         # Telegram 集成说明
```

## 数据存储

- 浏览器本地存储（localStorage），无需后端
- 支持导出 CSV 备份

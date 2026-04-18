// 默认分类配置
const CATEGORIES = {
  expense: [
    { id: 'food',      name: '餐饮',  icon: '🍜' },
    { id: 'transport',  name: '交通',  icon: '🚗' },
    { id: 'shopping',   name: '购物',  icon: '🛒' },
    { id: 'fun',        name: '娱乐',  icon: '🎮' },
    { id: 'house',      name: '居住',  icon: '🏠' },
    { id: 'medical',    name: '医疗',  icon: '💊' },
    { id: 'education',  name: '教育',  icon: '📚' },
    { id: 'phone',      name: '通讯',  icon: '📱' },
    { id: 'clothes',    name: '服饰',  icon: '👔' },
    { id: 'beauty',     name: '美容',  icon: '💄' },
    { id: 'gift',       name: '人情',  icon: '🎁' },
    { id: 'entertain',  name: '招待',  icon: '🍻' },
    { id: 'pet',        name: '宠物',  icon: '🐱' },
    { id: 'other_exp',  name: '其他',  icon: '📌' },
  ],
  income: [
    { id: 'salary',     name: '工资',  icon: '💰' },
    { id: 'bonus',      name: '奖金',  icon: '🏆' },
    { id: 'invest',     name: '理财',  icon: '📈' },
    { id: 'parttime',   name: '兼职',  icon: '💼' },
    { id: 'refund',     name: '退款',  icon: '↩️' },
    { id: 'other_inc',  name: '其他',  icon: '📌' },
  ]
};

// 分类 id -> 名称映射
const CATEGORY_MAP = {};
[...CATEGORIES.expense, ...CATEGORIES.income].forEach(c => {
  CATEGORY_MAP[c.id] = c.name;
});

// AI 智能分类关键词映射
const AI_CATEGORY_RULES = {
  food: {
    keywords: ['美团','饿了么','肯德基','麦当劳','星巴克','瑞幸','奶茶','咖啡','外卖','餐','饭','食堂','面馆','火锅','烧烤','小吃','水果','超市食品','盒马','便利','零食','饮料','食品',' bakehouse','baker','cafe','restaurant','dinner','lunch','breakfast','food','pizza','burger','noodle','rice','chicken','drink','tea','milk','grocery'],
    name: '餐饮'
  },
  transport: {
    keywords: ['滴滴','高德','打车','地铁','公交','加油','停车','过路费','ETC','火车','高铁','机票','航空','共享单车','哈啰','青桔','美团单车',' taxi','uber','didiglobal','flight','train','metro','bus','parking','gas','fuel','toll'],
    name: '交通'
  },
  shopping: {
    keywords: ['淘宝','天猫','京东','拼多多','亚马逊','当当','苏宁','唯品会','小红书','得物','1688','购物','商城','超市','商场','采购',' taobao','tmall','jd.com','pinduoduo','amazon','shopping'],
    name: '购物'
  },
  fun: {
    keywords: ['电影','游戏','视频','音乐','会员','VIP','爱奇艺','腾讯视频','优酷','B站','bilibili','抖音','网易云','QQ音乐','酷狗','Steam','PlayStation','PS5','Nintendo','Switch','KTV','酒吧','旅游','景点','门票','演出',' concert','movie','game','netflix','spotify','ticket','travel'],
    name: '娱乐'
  },
  house: {
    keywords: ['房租','物业','水费','电费','燃气','暖气','维修','装修','家具','家电','租房',' mortgage','rent','utility','gas bill','electric','water'],
    name: '居住'
  },
  medical: {
    keywords: ['医院','药店','药','挂号','体检','保险','医保','牙科','眼科','诊所',' health','hospital','pharmacy','medical','doctor','dental','clinic'],
    name: '医疗'
  },
  education: {
    keywords: ['学费','培训','课程','书','书店','考试','教育','学校','大学','学院',' tuition','course','training','book','school','education','udemy','coursera'],
    name: '教育'
  },
  phone: {
    keywords: ['话费','充值','移动','联通','电信','流量','宽带','手机',' apple','iphone','huawei','xiaomi','phone','mobile','recharge','data plan'],
    name: '通讯'
  },
  clothes: {
    keywords: ['衣服','裤子','鞋','帽','包','服装','优衣库','ZARA','HM','Nike','Adidas','衣','裤','裙','服装店','UNIQLO','nike','adidas','shoes','clothing','fashion'],
    name: '服饰'
  },
  beauty: {
    keywords: ['美发','理发','美容','美甲','护肤','化妆品','洗浴','理发店',' salon','barber','beauty','cosmetic','skincare','haircut','nail'],
    name: '美容'
  },
  gift: {
    keywords: ['红包','转账','礼','份子','结婚','生日','借','还',' redpacket','gift','wedding','birthday'],
    name: '人情'
  },
  entertain: {
    keywords: ['招待','请客','宴请','聚餐','应酬','接待','饭局','商务','酒局','k歌','洗浴','按摩','ktv','宴席','酒席','招待费','接待费'],
    name: '招待'
  },
  pet: {
    keywords: ['猫','狗','宠物','猫粮','狗粮','宠物医院','宠物店',' pet','cat','dog','veterinary','pet food'],
    name: '宠物'
  }
};

// 收入关键词
const AI_INCOME_RULES = {
  salary: ['工资','薪资','薪水','代发工资',' salary','payroll','wage'],
  bonus: ['奖金','年终','绩效','补贴','津贴',' bonus','reward','commission'],
  invest: ['理财','利息','分红','基金','股票','利息收入',' invest','interest','dividend','fund'],
  parttime: ['兼职','私活','外包','副业',' freelance','parttime','side job'],
  refund: ['退款','退货','返还',' refund','return','reimbursement'],
};

// 根据交易描述智能分类
function aiClassify(description, amount) {
  if (!description) return { type: 'expense', category: 'other_exp', confidence: 0 };

  const desc = description.toLowerCase();

  // 先判断是否为收入
  for (const [catId, keywords] of Object.entries(AI_INCOME_RULES)) {
    if (keywords.some(kw => desc.includes(kw.toLowerCase()))) {
      return { type: 'income', category: catId, confidence: 0.9 };
    }
  }

  // 金额为正且描述含收入关键词
  if (amount > 0 && (desc.includes('收入') || desc.includes('转入') || desc.includes('到账') || desc.includes('收款'))) {
    return { type: 'income', category: 'other_inc', confidence: 0.7 };
  }

  // 支出分类
  let bestMatch = { type: 'expense', category: 'other_exp', confidence: 0, matchedKeyword: '' };
  for (const [catId, rule] of Object.entries(AI_CATEGORY_RULES)) {
    for (const kw of rule.keywords) {
      if (desc.includes(kw.toLowerCase())) {
        if (kw.length > bestMatch.matchedKeyword.length) {
          bestMatch = { type: 'expense', category: catId, confidence: 0.85, matchedKeyword: kw };
        }
      }
    }
  }

  return bestMatch;
}

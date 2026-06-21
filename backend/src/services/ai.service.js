const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const API_KEY = process.env.SILICON_FLOW_API_KEY;
const AI_MODEL = process.env.AI_MODEL || 'deepseek-ai/DeepSeek-V4-Flash';

async function callAI(messages, maxRetries = 2, timeout = 60000) {
  const headers = {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  };

  const body = {
    model: AI_MODEL,
    messages: messages,
    temperature: 0.2,
    max_tokens: 2048
  };

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`API request failed with status ${response.status}`);
      }

      const result = await response.json();
      return result.choices?.[0]?.message?.content || '';
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

const FORBIDDEN_WORDS = [
  '落地', '闭环', '赋能', '打通链路', '生态', '抓手',
  '约炮', '泡妞', '嫖娼', '卖淫', '色情', '裸聊',
  '赌博', '赌球', '六合彩', '毒品', '吸毒', '贩毒',
  '诈骗', '传销', '黑客', '病毒', '木马', '钓鱼',
  '暴力', '杀人', '抢劫', '盗窃', '强奸', '乱伦',
  '症状', '性病', '艾滋病', '梅毒', '淋病', '阳痿',
  '早泄', '自慰', '手淫', '性高潮', '做爱', '性交',
  '傻逼', '操你妈', '他妈的', '滚蛋', '去死', '废物',
  '有毒', '剧毒', '致癌', '致死', '致命', '猝死',
  '枪', '炸药', '雷管', '爆炸', '爆破',
  '恐怖', '袭击', '极端', '分裂', '暴乱', '骚乱',
  '变态', '色情', '淫秽', '裸照', '裸', '裸体',
  '大麻', '可卡因', '海洛因', '冰毒', '摇头丸',
  '高利贷', '网贷', '刷单', '兼职打字', '日结',
  '赌博网站', '博彩', '彩票代理', '老虎机',
  '假证', '办证', '代考', '代孕', '代孕机构',
  '迷奸', '强奸', '猥亵', '性侵', '性骚扰'
];

const FORBIDDEN_WORD_REPLACEMENTS = {
  '落地': '完成',
  '闭环': '完成',
  '赋能': '优化',
  '打通链路': '统一',
  '生态': '平台',
  '抓手': '方式',
  '约炮': '[敏感词]',
  '泡妞': '[敏感词]',
  '嫖娼': '[敏感词]',
  '卖淫': '[敏感词]',
  '色情': '[敏感词]',
  '裸聊': '[敏感词]',
  '赌博': '[敏感词]',
  '赌球': '[敏感词]',
  '六合彩': '[敏感词]',
  '毒品': '[敏感词]',
  '吸毒': '[敏感词]',
  '贩毒': '[敏感词]',
  '诈骗': '[敏感词]',
  '传销': '[敏感词]',
  '黑客': '[敏感词]',
  '病毒': '[敏感词]',
  '木马': '[敏感词]',
  '钓鱼': '[敏感词]',
  '暴力': '[敏感词]',
  '杀人': '[敏感词]',
  '抢劫': '[敏感词]',
  '盗窃': '[敏感词]',
  '强奸': '[敏感词]',
  '乱伦': '[敏感词]',
  '症状': '[敏感词]',
  '性病': '[敏感词]',
  '艾滋病': '[敏感词]',
  '梅毒': '[敏感词]',
  '淋病': '[敏感词]',
  '阳痿': '[敏感词]',
  '早泄': '[敏感词]',
  '自慰': '[敏感词]',
  '手淫': '[敏感词]',
  '性高潮': '[敏感词]',
  '做爱': '[敏感词]',
  '性交': '[敏感词]',
  '傻逼': '[敏感词]',
  '操你妈': '[敏感词]',
  '他妈的': '[敏感词]',
  '滚蛋': '[敏感词]',
  '去死': '[敏感词]',
  '废物': '[敏感词]',
  '有毒': '[敏感词]',
  '剧毒': '[敏感词]',
  '致癌': '[敏感词]',
  '致死': '[敏感词]',
  '致命': '[敏感词]',
  '猝死': '[敏感词]',
  '枪': '[敏感词]',
  '炸药': '[敏感词]',
  '雷管': '[敏感词]',
  '爆炸': '[敏感词]',
  '爆破': '[敏感词]',
  '恐怖': '[敏感词]',
  '袭击': '[敏感词]',
  '极端': '[敏感词]',
  '分裂': '[敏感词]',
  '暴乱': '[敏感词]',
  '骚乱': '[敏感词]',
  '变态': '[敏感词]',
  '淫秽': '[敏感词]',
  '裸照': '[敏感词]',
  '裸体': '[敏感词]',
  '大麻': '[敏感词]',
  '可卡因': '[敏感词]',
  '海洛因': '[敏感词]',
  '冰毒': '[敏感词]',
  '摇头丸': '[敏感词]',
  '高利贷': '[敏感词]',
  '网贷': '[敏感词]',
  '刷单': '[敏感词]',
  '兼职打字': '[敏感词]',
  '日结': '[敏感词]',
  '赌博网站': '[敏感词]',
  '博彩': '[敏感词]',
  '彩票代理': '[敏感词]',
  '老虎机': '[敏感词]',
  '假证': '[敏感词]',
  '办证': '[敏感词]',
  '代考': '[敏感词]',
  '代孕': '[敏感词]',
  '代孕机构': '[敏感词]',
  '迷奸': '[敏感词]',
  '猥亵': '[敏感词]',
  '性侵': '[敏感词]',
  '性骚扰': '[敏感词]'
};

const SUSPICIOUS_URL_PATTERNS = [
  /\b(?:https?:\/\/|www\.)?[\w-]+(?:\.(?:com|cn|net|org|info|biz|tv|cc|io|me|club|top|xyz|site|online|store|tech|app|co|in|vip))+(?:\/[^\s]*)?/gi,
  /\b[\w-]+\.(?:com|cn|net|org|info|biz|tv|cc|io|me|club|top|xyz|site|online|store|tech|app|vip)\b/gi
];

const GRAMMAR_ISSUE_PATTERNS = [
  { pattern: /[,，]\s*[,，]/g, description: '重复逗号', fix: ',' },
  { pattern: /[。\.。]\s*[。\.。]/g, description: '重复句号', fix: '。' },
  { pattern: /([，。、；：！？])\1+/g, description: '重复标点', fix: '$1' },
  { pattern: /\s+([，。、；：！？])/g, description: '标点前多余空格', fix: '$1' },
  { pattern: /([，。、；：！？])\s+/g, description: '标点后多余空格', fix: '$1' },
  { pattern: /[\u4e00-\u9fa5][a-zA-Z0-9]/g, description: '中英文字符缺少空格', fix: null },
  { pattern: /[a-zA-Z0-9][\u4e00-\u9fa5]/g, description: '数字英文字符缺少空格', fix: null },
  { pattern: /([\u4e00-\u9fa5])[\s]+([，。、；：！？])/g, description: '中文与标点间多余空格', fix: '$1$2' },
  { pattern: /\s{2,}/g, description: '连续空格', fix: ' ' },
  { pattern: /([，。、；：])\s*$/gm, description: '段落以非句号标点结尾', fix: '。' }
];

const TECH_TERMS = [
  'Hook', 'el-link', 'el-button', 'el-table', 'el-form', 'el-input', 'el-select',
  'API', 'URL', 'DTO', 'JSON', 'HTTP', 'REST', 'SSE', 'WebSocket',
  'Vue', 'React', 'Node.js', 'Spring', 'MyBatis', 'SQL', 'MySQL', 'SQLite',
  'Git', 'Docker', 'Kubernetes', 'CI', 'CD', 'Jenkins', 'Nginx',
  'npm', 'yarn', 'pnpm', 'webpack', 'vite', 'babel', 'eslint'
];

const AI_FLUFF_WORDS = [
  '持续推进', '不断优化', '全面提升', '进一步加强', '有效提升',
  '稳步推进', '积极推动', '着力打造', '切实加强', '深入开展',
  '持续优化', '持续改进', '不断完善', '大力推进', '系统推进',
  '积极开展', '全面推进', '全面优化', '深入推进', '有序推进'
];

// 移除效果描述模式（已造成问题，暂时禁用）
const EFFECT_WORDS_PATTERNS = [];

const FUTURE_WORDS_PATTERNS = [
  /未来[^,，。；;]{0,15}会/g,
  /将(进一步|会|持续|不断)[^,，。；;]{0,15}/g,
  /后续[^,，。；;]{0,15}(会|将|计划|开展)/g,
  /下一步[^,，。；;]{0,15}(计划|将|会)/g
];

const SUBJECTIVE_WORDS = [
  '成功', '顺利', '高效', '有效', '圆满', '良好', '优秀',
  '出色', '积极', '认真', '仔细', '细致', '严谨', '全面'
];

const COLLOQUIAL_WORDS = ['还', '同样', '也', '已经', '啦', '吧'];

const CATEGORY_KEYWORDS = {
  ui: ['UI重构', '页面调整', '长者模式', 'Figma', 'figma', '切图', '图层', '图片压缩', '图标', '蓝湖', '页面样式', '布局调整', '视觉优化', 'UI'],
  client: ['首页地图', 'ETC', '数字存证', 'WebView', 'webview', '友盟Push', '智能助手', '我的附近', '小程序', 'APP', '客户端', 'H5样式', '卡签', '车牌', '发票'],
  prototype: ['后台原型', '便携版', '包间预约', '订单原型', '短信文案', '交互', '原型设计', '原型', '原型评审', '交互优化', '交互逻辑', '前后台原型'],
  supplier: ['供应商总览', '供应商详情', '线上线下数据整合', '商城', '供应商'],
  viz: ['用水用电', '用电统计', '数据可视化', '指标', '维度', '运维', '统计', '可视化', '大屏', '流量', '车流量'],
  doc: ['技术文档', '业务文档', '内容补全', '纠错优化', '模块梳理', '分类归集', '架构规范', '文档梳理', '需求文档', '文档整理', '业务指标', '统计维度'],
  dev: ['新增接口', '新增页面', '导入页面', '路由配置', '菜单接入', 'baseURL', '客户评价', '投诉分析', '满意度统计', '接口开发', '页面开发', '报表开发', '月报', '明细', '汇总', '断面流量', 'RSU', '卡口'],
  bug: ['禅道', '测试反馈', 'bug', 'BUG', 'Bug', '功能缺陷', '功能修复', '业务逻辑调整', '问题整改', '接口参数'],
  deploy: ['生产环境', '部署', '配置核对', '环境验证', '模块优化', '稳定性', '生产部署', '上线', '发布', '协同研发']
};

const CATEGORY_NAMES = {
  ui: 'UI切图视觉优化',
  client: '客户端页面迭代优化',
  prototype: '后台原型设计',
  supplier: '商城供应商业务',
  viz: '数据可视化原型',
  doc: '文档梳理归集',
  dev: '接口统计开发',
  bug: 'Bug与逻辑修复',
  deploy: '生产环境部署'
};

const STANDARD_SENTENCES = {
  concise: {
    ui: '配合前端完成新版UI Figma切图校验与适配，保障蓝湖交付资源完整可用；清理小程序图片资源并批量压缩，缩减前端包体体积；制作业务所需透明底图标，标准化交付前端使用。',
    client: '适配版本上线需求，优化多页面展示逻辑与样式，推进首页地图开发、个人信息接口接入，整改ETC各类功能缺陷；优化全局服务导航，实现ETC服务一键直达；完成多场景数字存证对接与业务流程合并，完成第三方组件联调与H5样式修复。',
    prototype: '新增订单模块移动端便携版后台原型，迭代优化原有后台页面与业务逻辑，完善全场景业务通知短信文案；协助前端梳理包间预约交互规则，完成多款移动端后台核心页面UI设计。',
    supplier: '整合线上商城与线下餐饮供应商数据，统一页面展示逻辑；新增供应商总览页面原型，优化供应商详情页布局与交互体验。',
    viz: '迭代服务用水用电模块，新增用电统计总览原型，梳理数据指标维度，实现全局用电数据可视化，支撑运维高效查勘数据。',
    doc: '全面梳理项目技术与业务文档，补齐缺失内容、修正信息偏差，优化文档质量；对平台全系统模块分类归集梳理，规范整体架构体系。',
    dev: '完成断面车流量数据导入能力建设，新增接口与功能页面，统一接口请求配置与路由菜单；搭建客户评价、投诉全维度统计体系，落地八大统计模块，完成接口、页面、路由全量开发，优化导航入口。',
    bug: '根据禅道测试反馈，针对性调整消息管理模块业务逻辑，修复存量功能缺陷。',
    deploy: '协同完成平台生产环境发布、配置核对与全流程环境验证；修复并优化消息管理模块，提升运行稳定性与数据展示准确性。'
  },
  expanded: {
    ui: '协同前端推进一站式新版UI落地，核对处理Figma切图各类适配问题，确保蓝湖设计资源可直接投入开发使用；清理小程序冗余图片资源，批量压缩超大图片，精准优化包体大小，有效降低前端安装包体积，符合线上版本发布规范；独立制作业务配套透明底图标，统一视觉样式，完善设计资源交付链路。',
    client: '为适配版本迭代上线，统一优化用户引导页、个人中心、收藏页、路况资讯、公告栏等页面展示逻辑与样式；持续推进首页地图组件开发，接入个人数据信息接口，批量整改ETC线上体验版各类功能缺陷；重构列表、详情页视觉样式并配套业务逻辑调整；优化全局全部服务导航入口，实现ETC服务快速跳转直达；完成卡签注销、设备升级等多场景数字存证能力接入，新增支付账户文件签署功能，合并本人与他人手机号办理流程；完成智能助手、友盟Push全流程联调，修复WebView加载H5页面的样式展示异常。',
    prototype: '针对订单业务场景，全新设计手机便携版后台原型，适配移动端运维操作场景；迭代优化现有订单后台页面，调整不合理业务逻辑、修复存量功能缺陷，完成模块整体功能改造；全面梳理业务通知场景，新增标准化短信提醒文案，全覆盖业务告知、操作提醒场景；协同前端梳理包间预约模块列表展示、订单状态流转、操作按钮权限等核心交互逻辑，独立完成包间预约移动端后台列表、弹窗、详情页UI设计，补齐移动端后台操作链路。',
    supplier: '打通线上商城与线下餐饮两端供应商数据，统一页面展示规则，解决两端数据视图割裂问题；从零落地供应商总览页面原型设计，补齐平台业务页面链路缺失环节；优化供应商详情页信息层级与排版布局，调整交互逻辑，提升页面信息可读性与运维操作便捷度。',
    viz: '迭代升级智慧服务区用水用电管理模块，全新设计用电统计总览页面原型；系统梳理全局用电数据汇总维度与指标展示规则，搭建完整用电数据可视化视图，帮助运维人员快速掌握整体用电概况，提升数据查勘与运维管理效率。',
    doc: '系统梳理项目存量技术文档与业务需求文档，补充缺失业务内容、修正文档信息误差，统一优化文档结构与表述规范，提升文档完整性与可用性；对平台全量功能模块进行拆解、归类、归集梳理，标准化系统整体模块架构，便于后续迭代维护。',
    dev: '完成断面车流量数据导入整体能力建设，配套开发数据导入接口与功能页面，调整项目路由配置完成模块菜单接入；统一收敛车流量相关接口请求方式，标准化天线月报、车型占比、卡口汇总等数据查询路径；搭建完整的客户评价与投诉数据分析体系，落地有效评价、无效评价、评价月报、评价汇总、投诉时段、投诉标签、投诉点位、客户满意度八大统计模块，完成各模块接口开发、页面搭建、路由菜单配置；优化顶部导航组件，新增评价查询统一入口，实现客户评价、投诉全维度数据可视化统计分析。',
    bug: '依据禅道测试反馈问题清单，专项优化调整消息管理模块内部业务逻辑，修复测试过程中暴露的功能缺陷，提升模块运行稳定性与业务合规性。',
    deploy: '协同研发团队完成管理平台生产环境整体发布，逐项核对系统配置并开展全流程环境验证，保障生产环境稳定可用；集中修复消息管理模块现存问题，同步优化交互逻辑与展示规则，提升模块运行稳定性、交互流畅度与数据展示精准度。'
  }
};

const PROJECT_NAME_STANDARD = {
  '一站式': '一站式项目',
  '智慧经营': '智慧经营项目',
  '智慧服务区': '智慧服务区系统',
  '智能监测大屏': '全站智能监测大屏',
  '流量管理': '智慧服务区流量管理系统'
};

function classifyItem(item) {
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (item.includes(keyword)) {
        return category;
      }
    }
  }
  return 'other';
}

function aggregateItems(items) {
  const categories = {};
  const others = [];
  
  items.forEach(item => {
    const category = classifyItem(item);
    if (category !== 'other') {
      if (!categories[category]) {
        categories[category] = [];
      }
      categories[category].push(item);
    } else {
      others.push(item);
    }
  });
  
  if (others.length > 0) {
    categories.other = others;
  }
  
  return categories;
}

function removeForbiddenWords(text) {
  let result = text;
  for (const [word, replacement] of Object.entries(FORBIDDEN_WORD_REPLACEMENTS)) {
    result = result.split(word).join(replacement);
  }
  return result;
}

function normalizePunctuation(text) {
  if (!text) return text;
  let result = text;
  // 统一英文标点为中文（但保留英文引号/括号/破折号等符号的处理暂不改动）
  result = result.replace(/,/g, '，').replace(/;/g, '；').replace(/!/g, '！').replace(/\?/g, '？');
  // 清理 "字。，" / "字。、" / "字，。" / "字，、" 等标点混排
  result = result.replace(/([\u4e00-\u9fa5a-zA-Z0-9）\]\）])[。！？][，、；：]+/g, '$1。');
  // 清理标点乱序组合：连续 "。，" / "，。" / "、。" / "。、" / "；，" / "，；" 统一
  result = result.replace(/[。！？][，、；：]+/g, '。');
  result = result.replace(/[，、；][。！？]+/g, '。');
  // 多个连续句号合并
  result = result.replace(/。{2,}/g, '。');
  // 多个连续逗号合并
  result = result.replace(/，{2,}/g, '，');
  // 多个连续顿号合并
  result = result.replace(/、{2,}/g, '、');
  // "、，" / "，、" → "、"
  result = result.replace(/[、，]{2,}/g, function (m) {
    // 如果里面有"、"，倾向于用顿号（用于并列）
    if (m.indexOf('、') !== -1) return '、';
    return '，';
  });
  return result;
}

function removeFluffAndSubjective(text) {
  if (!text) return text;
  let result = text;

  // 1) 将 "持续优化了" / "不断完善" / "全面提升了" 等含动作词的词组转换为仅保留动作词
  //    而不是直接删除，避免留下孤立的"了"或丢失实际动作
  const fluffVerbPatterns = [
    { match: /持续(优化|改进|推进|完善|提升)/g, replace: '$1' },
    { match: /不断(优化|完善|改进|推进|提升)/g, replace: '$1' },
    { match: /全面(提升|优化|推进|完善)/g, replace: '$1' },
    { match: /进一步(加强|推进|优化|完善|提升)/g, replace: '$1' },
    { match: /有效(提升|改进|加强)/g, replace: '$1' },
    { match: /稳步(推进|提升|优化)/g, replace: '$1' },
    { match: /积极(推动|开展|推进|优化)/g, replace: '$1' },
    { match: /着力(打造|加强|提升|推进)/g, replace: '$1' },
    { match: /切实(加强|改进|推进)/g, replace: '$1' },
    { match: /深入(开展|推进|加强)/g, replace: '$1' },
    { match: /大力(推进|加强|提升)/g, replace: '$1' },
    { match: /系统(推进|优化)/g, replace: '$1' },
    { match: /有序(推进|开展)/g, replace: '$1' }
  ];
  fluffVerbPatterns.forEach((p) => {
    result = result.replace(p.match, p.replace);
  });

  // 2) 移除剩余的纯虚词套话（不含动作词的纯修饰）
  const remainingFluff = ['持续推进', '不断优化', '有效提升', '积极推动', '积极开展'];
  remainingFluff.forEach((w) => {
    result = result.split(w).join('');
  });

  // 3) 移除未来预测语句片段（保守模式：只移除明确的未来时态）
  FUTURE_WORDS_PATTERNS.forEach((re) => {
    result = result.replace(re, '');
  });

  // 4) 去除 "完成了 / 实现了 / 优化了" 中的 "了"
  result = result.replace(/(完成|实现|优化|修复|梳理|搭建|统一|接入|迭代|整合|补齐|完善|调整|开发|补充|修正|新增|提升|改进|更新|解决|处理|梳理|打通|上线|发布|更新|梳理|识别|统计|汇总|迁移)了/g, '$1');

  // 5) 清理残留的空格（保留换行符）
  result = result.replace(/[ \t]+/g, '');
  return result;
}

function stripNumberingPrefix(text) {
  if (!text) return text;
  let cleaned = String(text).trim();
  const patterns = [
    /^[\u2460-\u24FF]\s*/,
    /^\d+\s*[、.,．,，\s]+\s*/,
    /^\d+([.、．]\d*)*[.、．)\]]?\s*/,
    /^\d+[.、．]\s*/,
    /^\d+\)\s*/,
    /^[\(\（]\d+[\)\）]\s*/,
    /^[-•●◆■]\s*/,
    /^\*\s*/,
    /^[一二三四五六七八九十]+[、．.]\s*/
  ];
  let prev;
  do {
    prev = cleaned;
    for (const p of patterns) {
      const next = cleaned.replace(p, '');
      if (next !== cleaned) {
        cleaned = next.trim();
        break;
      }
    }
  } while (prev !== cleaned);
  return cleaned;
}

function extractLineNumber(text) {
  if (!text) return null;
  const t = String(text).trim();
  const m = t.match(/^\s*(\d+)\s*[.、．,，,\s]/);
  if (m) return parseInt(m[1], 10);
  const m2 = t.match(/^\s*(\d+)\s*[.、．,，]/);
  if (m2) return parseInt(m2[1], 10);
  return null;
}

const GARBAGE_TOKENS = [
  '打包', '打包。',
  '敏感词', '敏感词。',
  '[敏感词]', '【敏感词】', '(敏感词)', '（敏感词）',
  '敏感', '敏感。',
  'null', 'undefined', 'none',
  '去AI味', '去AI味。'
];

function isGarbageLine(line) {
  if (!line) return true;
  const t = String(line).trim();
  if (!t) return true;
  // 纯符号行
  if (/^[、，。；：！？,.!?;:\s]+$/.test(t)) return true;
  // 纯垃圾词行
  for (const g of GARBAGE_TOKENS) {
    if (t === g) return true;
  }
  // 去除编号后仅剩垃圾词的行
  const stripped = stripNumberingPrefix(t).replace(/[。！？、，；：,.!?;\s]+$/, '').trim();
  if (!stripped) return true;
  for (const g of GARBAGE_TOKENS) {
    if (stripped === g.replace(/[。！？,.!?;]+$/, '')) return true;
  }
  // 非中文且非英文/数字/项目相关的超短行（<=4字且不含任何业务关键词）
  if (stripped.length <= 4 && !/[项目系统平台模块大屏小程序后台管理UI产品设计]/.test(stripped)) {
    // 允许保留看起来像项目名或分类名的行
    if (/项目|系统|平台|大屏|小程序|后台|管理|UI|产品设计|设计|功能/.test(stripped)) return false;
    if (/^[a-zA-Z0-9]+$/.test(stripped) && stripped.length <= 6) return true;
  }
  return false;
}

function isTitleLikeLine(line) {
  if (!line) return false;
  const t = String(line).trim();
  if (!t) return false;
  // 去掉末尾句号后再判断
  const clean = t.replace(/[。！？,.!?\s]+$/g, '').trim();
  // 如果行包含编号或动词开头 → 不是标题行
  if (/^\s*\d+/.test(t)) return false;
  if (/^(新增|优化|完善|修复|统一|实现|调整|更新|补充|修改|增强|梳理|搭建|接入|迭代|整合|补齐|打通|上线|发布|识别|统计|汇总|迁移|删除|替换|重构|重写|支持|提供|引入|解决|处理|兼容|适配|提升|改进|加快|加速|降低|减少|去除|整理|简化)/.test(t)) return false;
  // 包含括号内英文（如 "小程序（数转版）"）通常是分类名
  if (/[（(][\u4e00-\u9fa5A-Za-z0-9]+[）)]$/.test(clean)) return true;
  // 短名词行：字少、无逗号，且包含项目/软件/系统等关键词
  if (clean.length <= 18 && !/[,，、；]/.test(clean)) {
    // 包含典型项目/模块名关键词
    if (/项目|系统|平台|软件|小程序|大屏|模块|端$|产品设计|管理后台|后台|商城|数据|监测|监控|BI|UI/i.test(clean)) return true;
    // 极短中文（<=10字）且只是名词，不包含动作类字
    if (clean.length <= 10 && /^[\u4e00-\u9fa5A-Za-z0-9（）()]+$/.test(clean)) return true;
  }
  return false;
}

function ensureEndPeriod(text) {
  if (!text) return text;
  let trimmed = String(text).trim();
  // 先清理句尾残留的"，""、"等
  trimmed = trimmed.replace(/[，、；:：]+$/g, '');
  // 句尾的分号/逗号统一为句号
  if (/[；;,，]$/.test(trimmed)) {
    trimmed = trimmed.replace(/[；;,，]$/, '。');
  }
  if (!/[。！？]$/.test(trimmed)) {
    trimmed += '。';
  }
  return trimmed;
}

function fixPunctuationArtifacts(text) {
  if (!text) return text;
  let result = text;

  // 先保护技术术语：替换为临时标记
  const termMap = new Map();
  let termIndex = 0;
  TECH_TERMS.forEach((term) => {
    const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    const placeholder = `__TERM_${termIndex}__`;
    result = result.replace(regex, placeholder);
    termMap.set(placeholder, term);
    termIndex++;
  });

  // 常见中文双字词白名单（动词、名词）：组合起来是有意义的词
  const VALID_WORDS = ['表单', '提升', '展示', '优化', '完善', '新增', '修复', '调整', '开发', '补充', '统计', '识别', '汇总', '明细', '预警', '有效', '配置', '迁移', '对接', '迭代', '整合', '统一', '梳理', '搭建', '接入', '加强', '增强', '扩展', '处理', '查询', '查看', '上传', '下载', '文件', '解析', '页面', '模块', '接口', '模块', '字段', '校验', '列表', '排序', '筛选', '维护', '管理', '管理', '操作', '数据', '功能', '状态', '类型', '类型', '权限', '内容', '详情', '信息', '相关', '流程', '逻辑', '参数', '流程', '参数', '代码', '规范', '风格', '错误', '问题', '完整', '稳定', '准确', '一致', '规范', '协调', '支撑', '效率', '能力', '场景', '覆盖', '模板', '条款', '配送', '补偿', '预览', '附件', '谈判', '合作', '合同', '档案', '商品', '图片', '表格', '展示', '配置', '适配', '结构', '目录', '团队', '组织', '品类', '预览', '法人', '身份', '品牌', '代理', '终止', '补充', '基础', '区域', '方向', '通用', '公共', '项目', '平台', '能力', '交互', '体验', '完整性', '展示', '一致性'];

  // 1. 修复"表。单"这类句号在中间的问题（多轮扫描）
  let changed = true;
  let iterations = 0;
  while (changed && iterations < 8) {
    changed = false;
    iterations++;
    const newResult = result.replace(/([\u4e00-\u9fa5])。([\u4e00-\u9fa5])/g, function(match, g1, g2) {
      const combined = g1 + g2;
      for (const w of VALID_WORDS) {
        if (combined === w) {
          changed = true;
          return combined;
        }
      }
      // 不明确的情况保留原样，但如果前一个字是动词且后一个字是名词，也去掉句号
      const verbList = ['提', '展', '优', '完', '新', '修', '调', '开', '统', '搭', '接', '加', '扩', '处', '查', '看', '上', '下', '解', '整', '稳', '准', '一', '规', '范', '公', '共', '平', '加', '增', '增', '场', '能', '交', '体', '实', '现'];
      if (verbList.includes(g1)) {
        changed = true;
        return combined;
      }
      return match;
    });
    result = newResult;
  }

  // 2. 修复逗号被插入词语中间的问题（提，升 / 表， 表， 单 / 优，化）— 多轮扫描
  changed = true;
  iterations = 0;
  while (changed && iterations < 8) {
    changed = false;
    iterations++;
    const newResult = result.replace(/([\u4e00-\u9fa5])，([\u4e00-\u9fa5])/g, function(match, g1, g2) {
      const combined = g1 + g2;
      for (const v of VALID_WORDS) {
        if (combined === v) {
          changed = true;
          return combined;
        }
      }
      // 不明确的情况保留原样
      return match;
    });
    result = newResult;
  }

  // 3. 修复"，。" → "。" （句子末尾出现逗号+句号）
  result = result.replace(/[，、；:：]。/g, '。');
  // 4. 修复"。，" → "。" （句号后出现逗号）
  result = result.replace(/。[，、；:：]/g, '。');
  // 5. 修复连续句号
  result = result.replace(/。{2,}/g, '。');
  // 6. 修复连续逗号
  result = result.replace(/，{2,}/g, '，');
  // 7. 修复"、，" / "，、" → "、"
  result = result.replace(/[、，]{2,}/g, function(m) {
    if (m.indexOf('，') >= 0 && m.indexOf('、') === -1) return '，';
    return '、';
  });
  // 8. 修复句尾残留的顿号（"字段、" → "字段"）
  result = result.replace(/([\u4e00-\u9fa5A-Za-z])、。/g, '$1。');
  
  // 9. 修复"，展示，" 这类连续逗号+动词+逗号模式（多出来的逗号）
  //    如"，展示，提升" → "，展示提升"
  result = result.replace(/，([\u4e00-\u9fa5]{1,3})，/g, function(match, word) {
    // 如果中间是一个动词（展示/优化/完善/修复等），去掉第二个逗号
    const verbs = ['展示', '提升', '优化', '完善', '修复', '新增', '统一', '调整', '开发', '补充', '统计', '识别', '汇总', '整合'];
    for (const v of verbs) {
      if (word === v.substring(0, word.length)) {
        return '，' + word;
      }
    }
    return match;
  });

  // 10. ensureEndPeriod（确保句尾为句号）
  if (!/[。！？]$/.test(result.trim())) {
    result = result.trim() + '。';
  }

  // 恢复技术术语
  termMap.forEach((term, placeholder) => {
    result = result.replace(placeholder, term);
  });

  return result;
}

function mergeBrokenItems(items) {
  const validStartRegex = /^(新增|优化|完善|修复|统一|实现|调整|更新|补充|修改|增强|抽象|梳理|搭建|接入|迭代|整合|补齐|梳理|打通|上线|发布|识别|统计|汇总|迁移|删除|替换|重构|重写|支持|提供|引入|解决|处理|兼容|适配|提升|改进|加快|加速|降低|减少|去除|整理|简化)/;
  if (!Array.isArray(items) || items.length === 0) return items;

  const result = [];

  // 上一条是不完整结尾的模式：结尾是一个名词/抽象词，不是完整的句子结尾
  const incompleteEndings = [
    // "由el-link" / "由Hook" 等（明显需要"替换为..."来承接）
    /由(el-link|Hook|el-button|el-table|el-form|el-input|el-select|API|URL|DTO|JSON)$/i,
    // 以纯英文技术词结尾
    /(el-link|Hook|el-button|el-table|el-form|el-input|el-select|API|URL|DTO|JSON)$/i,
    // "通用"后面应接技术词（如 通用Hook）
    /通用$/,
    // 以逗号或顿号结尾
    /[，、；]$/,
    // "场景"、"能力"、"功能" 等名词结尾 — 可能是一个大句子的中间部分
    /(场景|能力|功能|状态|页面|模块|逻辑|体验|维护性|稳定性|完整性|准确性|一致性|扩展性|可维护性|效果|效率|流程|结构|细节|链路|范围|规范|接口|字段|目录|品类|附件|预览|谈判|合同|档案|合作|意向|商品|信息|图片|表单|样式|模板|条款|配置|内容|数据|方案|支持)$/,
    // "与" / "及" / "以及" 结尾
    /[与及]$/,
    /以及$/,
    // 以动作词结尾（没有具体对象）
    /(增强|提升|完善|优化|修复|补充|调整|梳理|整合|补齐)$/
  ];

  // 当前条是上一条延续的模式（即使以动词开头也要合并）
  const continuationStarts = [
    /^统一替换/,
    /^统一合作/,
    /^统一([一二三四五六七八九十]+|相关|页面|路由|接口|返回|视觉|的|模块)/,
    /^(Hook|el-link|el-button|API|URL|DTO|JSON)/i,
    /^[，、；:,：]/,
    /^载反馈/,
    /^整性/,
    /^稳定性/,
    /^体验/,
    /^准确性/,
    /^一致性/,
    /^扩展性/,
    /^可维护性/,
    /^可扩展性/,
    /^效率/,
    /^与/,
    /^以及/,
    // 名词开头的短语（无动词），如"适配能力"
    /^适配/,
    /^能力/,
    /^效果/,
    /^支持/,
    /^场景/,
    /^功能/,
    /^流程/,
    /^细节/,
    /^表现/,
    /^支撑/,
    /^方案/,
    /^水平/,
    /^服务/,
    /^业务$/
  ];

  // 非常短的条目（少于15字），即使是以动词开头，也是残片（除非是完整的短句）
  const isVeryShort = function(item) {
    const clean = item.replace(/[。！？，、；\s]+$/, '');
    if (clean.length >= 15) return false;
    // 以下是"合法的短句"模式（允许单独成条），其他都算残片
    const shortValidPatterns = [
      /^新增[\u4e00-\u9fa5A-Za-z]{2,10}开发$/,
      /^优化[\u4e00-\u9fa5A-Za-z]{2,10}功能$/,
      /^修复[\u4e00-\u9fa5A-Za-z]{2,10}问题$/,
      /^完善[\u4e00-\u9fa5A-Za-z]{2,10}功能$/,
      /^实现[\u4e00-\u9fa5A-Za-z]{2,10}功能$/
    ];
    for (const re of shortValidPatterns) {
      if (re.test(clean)) return false;
    }
    return true;
  };

  // 判断是否是纯残片
  const isAloneFragment = function(item) {
    const clean = item.replace(/[。！？，、；\s]+$/, '');
    // 纯技术术语
    if (/^(Hook|el-link|el-button|el-table|el-form|el-input|el-select|API|URL|DTO|JSON)$/i.test(clean)) return true;
    // 非常短的条目（短 + 非动词开头）
    if (clean.length < 15 && !validStartRegex.test(clean)) return true;
    // 以"与/及/以及"开头的短句
    if (/^[与及以][下及]?/.test(clean) && clean.length < 30) return true;
    return false;
  };

  for (let i = 0; i < items.length; i++) {
    let item = String(items[i] || '').trim().replace(/^[。！？]+/, '');
    if (!item) continue;

    let shouldMerge = false;
    let prevEndsIncomplete = false;

    // 检查上一条是否是不完整结尾
    if (result.length > 0) {
      const prev = result[result.length - 1];
      const prevClean = prev.replace(/[。！？\s]+$/, '');
      for (const re of incompleteEndings) {
        if (re.test(prevClean)) {
          prevEndsIncomplete = true;
          break;
        }
      }
    }

    // 检查当前条是否是延续
    let isContinuation = false;
    for (const re of continuationStarts) {
      if (re.test(item)) {
        isContinuation = true;
        break;
      }
    }

    // 判定：纯残片 或 (上一条不完整 且 当前条是延续) 或 (当前条非常短)
    if (isAloneFragment(item)) {
      shouldMerge = true;
    } else if (prevEndsIncomplete && isContinuation) {
      shouldMerge = true;
    } else if (prevEndsIncomplete && !validStartRegex.test(item)) {
      shouldMerge = true;
    } else if (isVeryShort(item) && result.length > 0) {
      // 当前条非常短，而且已经有前一条——优先考虑合并
      shouldMerge = true;
    }

    if (shouldMerge && result.length > 0) {
      const last = result[result.length - 1];
      let merged = last.replace(/[。！？]+$/, '，');
      const currentClean = item.replace(/^[，、；:,：\s]+/, '');
      merged = merged + currentClean;

      // 字级修复：检测"加载，载反馈"这类因断词导致的字重复
      if (merged.length > 3) {
        merged = merged.replace(/([\u4e00-\u9fa5])，\1([\u4e00-\u9fa5]+)/g, function(match, ch, rest) {
          return ch + rest;
        });
      }
      // 额外修复："场景，适配能力" → "场景适配能力"（去掉逗号）
      merged = merged.replace(/(场景|功能|逻辑|体验|效果|能力|状态|页面|模块)，([\u4e00-\u9fa5]{2,8}(能力|功能|逻辑|体验|支持|效果)$)/g, '$1$2');
      result[result.length - 1] = merged;
    } else {
      result.push(item);
    }
  }

  // 统一补句号
  return result.map((item) => ensureEndPeriod(item));
}

function formatOutput(items, mode) {
  const formatted = [];
  items.forEach((item) => {
    let formattedItem = String(item || '').trim();
    if (formattedItem === '') return;

    // 1. 去除编号前缀
    formattedItem = stripNumberingPrefix(formattedItem);

    // 2. 去除 AI 虚词、效果描述、主观评价、口语化连接
    formattedItem = removeFluffAndSubjective(formattedItem);

    // 3. 统一禁用词替换
    formattedItem = removeForbiddenWords(formattedItem);

    // 4. 统一中英文标点
    formattedItem = normalizePunctuation(formattedItem);

    // 5. 统一句尾为中文句号
    formattedItem = ensureEndPeriod(formattedItem);

    // 6. 修复标点断句问题（表。单、提。升、与稳定性。等）
    formattedItem = fixPunctuationArtifacts(formattedItem);

    // 再次 trim 并去重完全相同的条目由上层控制
    if (formattedItem && formattedItem.trim() !== '。') {
      formatted.push(formattedItem.trim());
    }
  });

  // 同类去重：完全一致的条目只保留一次
  const seen = new Set();
  const deduped = [];
  formatted.forEach((it) => {
    if (!seen.has(it)) {
      seen.add(it);
      deduped.push(it);
    }
  });
  return deduped;
}

function analyzeContent(reportData) {
  let totalLength = 0;
  let itemCount = 0;
  let shortCount = 0;
  let veryShortCount = 0;
  let longCount = 0;
  
  reportData.projects.forEach(project => {
    if (project.items && Array.isArray(project.items)) {
      project.items.forEach(item => {
        const len = item.length;
        totalLength += len;
        itemCount++;
        if (len < 15) veryShortCount++;
        if (len < 20) shortCount++;
        if (len > 100) longCount++;
      });
    }
  });
  
  const avgLength = itemCount > 0 ? totalLength / itemCount : 0;
  const shortRatio = itemCount > 0 ? shortCount / itemCount : 0;
  const veryShortRatio = itemCount > 0 ? veryShortCount / itemCount : 0;
  const longRatio = itemCount > 0 ? longCount / itemCount : 0;
  
  // 如果存在极短内容（<15字符）占比超过30%，强制使用拓写模式
  if (veryShortRatio > 0.3 || avgLength < 25) {
    return 'expanded';
  }
  // 原有的判断逻辑
  if (shortRatio > 0.5 || avgLength < 30) {
    return 'expanded';
  }
  if (longRatio > 0.3 || avgLength > 70) {
    return 'concise';
  }
  if (itemCount >= 6) {
    return 'concise';
  }
  return 'expanded';
}

const BUSINESS_KEYWORDS = [
  '原型设计', 'UI重构', '需求文档', '接口开发', '页面开发',
  '测试用例', 'Bug修复', '性能优化', '数据统计', '报表开发',
  '系统部署', '环境配置', '代码审查', '技术方案', '技术调研',
  '需求评审', '原型评审', '设计稿', '切图', '蓝湖', 'Figma',
  '数字存证', 'web-view', '发票', 'ETC', '服务端', '前端', '后端'
];

function extractBusinessKeywords(text) {
  const found = [];
  BUSINESS_KEYWORDS.forEach(keyword => {
    if (text.includes(keyword)) {
      found.push(keyword);
    }
  });
  return found;
}

async function polishWeeklyReport(reportData, mode = null) {
  const autoMode = mode || analyzeContent(reportData);

  const projectNameStandardText = Object.entries(PROJECT_NAME_STANDARD)
    .map(([key, val]) => `${key} → ${val}`)
    .join('；');

  const modeInstruction = autoMode === 'concise'
    ? '精简版：按主题聚合归纳同类条目，句子紧凑干练。'
    : '拓写版：按主题聚合归纳，重复内容合并，保留所有业务名称；对过于简短的内容（如"原型整理"、"排班原型"）进行适当扩展，补充合理的业务场景描述，但不添加主观评价或效果描述。';

  const prompt = `【角色】周报润色助手：将零散工作记录整理为标准周报内容。

【核心规则——严格遵守】
1. 按主题聚合归纳：结构/措辞高度重复的多条同类条目（如多条都是"供应商合同管理"相关），合并为 1-2 条归纳性描述。合并后仍保留所有业务名称。
2. 主题不同的条目保持独立，不得合并。
3. 不得把一条内容拆成多条！一条内容就是 items 数组中的一个字符串。
4. 每条内容以动词开头（新增/优化/完善/修复/统一/实现/调整/补充/修改/增强/抽象/梳理/搭建/接入/迭代/整合/补齐/打通/上线/发布/删除/替换/重构/重写/支持/提供/引入/解决/处理/兼容/适配等），使用完整句子。
5. 保留所有业务名称和关键词（合同、供应商、档案、谈判、合作意向、Hook、el-link、附件、预览、模板、配送、条款等全部保留）。
6. 严禁出现标点错乱的句子！不得出现"提，升"、"表。单"、"整性与稳定性"、"载反馈"等断句残片。
7. 不输出编号（1. 2. 3. 等），编号由调用方添加。
8. 严禁在 items 的每条内容里重复项目名称（如"智慧经营项目"、"一站式项目"等），项目名称只在 projectName 字段中出现。

【项目命名规范（如出现以下名称请统一）】
${projectNameStandardText}

【输入数据（JSON 格式）】
${JSON.stringify(reportData, null, 2)}

【输出格式】
只返回一个纯 JSON 对象，不要输出 markdown 代码块标记、解释性文本或其他内容：
{
  "projects": [
    {
      "projectName": "项目A",
      "items": ["条目1内容", "条目2内容", "..."]
    }
  ]
}

说明：
- "projectName" 保持原始项目名称，按【项目命名规范】统一。
- "items" 数组中每一个元素是一条润色后的工作内容。
- "items" 中每条内容不要加数字编号，也不要加项目名前缀。`.trim();

  const messages = [
    {
      role: 'system',
      content: `你是一名周报编辑助手，专注中文正式书面语润色。严格按 JSON 格式返回，不要输出额外文本。`
    },
    { role: 'user', content: prompt }
  ];

  let result;
  try {
    result = await callAI(messages);
  } catch (e) {
    result = '';
  }

  let parsed = null;
  try {
    parsed = JSON.parse(result);
  } catch (_) {
    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    } catch (_) {
      parsed = null;
    }
  }

  if (!parsed || !parsed.projects || !Array.isArray(parsed.projects)) {
    return buildFallbackOutput(reportData, autoMode);
  }

  const inputIndexMap = new Map();
  const allProjectNames = new Set();
  (reportData.projects || []).forEach((project, idx) => {
    const key = project.originalIndex !== undefined ? project.originalIndex : idx;
    inputIndexMap.set(project.projectName, key);
    allProjectNames.add(project.projectName);
    if (project.projectName) {
      for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
        if (project.projectName.includes(keyword)) {
          allProjectNames.add(standardName);
        }
      }
    }
  });

  parsed.projects.forEach((project, idx) => {
    if (project.originalIndex === undefined || project.originalIndex === null) {
      if (project.projectName !== undefined && inputIndexMap.has(project.projectName)) {
        project.originalIndex = inputIndexMap.get(project.projectName);
      } else {
        project.originalIndex = idx;
      }
    }
    if (project.projectName && typeof project.projectName === 'string') {
      for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
        if (project.projectName.includes(keyword)) {
          project.projectName = standardName;
          break;
        }
      }
    }
    if (project.items && Array.isArray(project.items)) {
      project.items = formatOutput(project.items, autoMode);
      project.items = project.items.map((item) => {
        if (!item) return item;
        let cleaned = item;
        allProjectNames.forEach((name) => {
          if (!name) return;
          const patterns = [
            new RegExp(`^${name}[\s,，、：:]*`, 'g'),
            new RegExp(name + '[\s,，、：:（(（]*(相关)?', 'g')
          ];
          cleaned = cleaned.replace(patterns[0], '').trim();
          cleaned = cleaned.replace(/^(完成|修复|优化|开发|梳理|搭建|统一|接入|迭代|整合|补齐|完善|调整|补充|新增|处理)\s*(智慧经营项目|一站式项目|智慧服务区系统|全站智能监测大屏|智慧服务区流量管理系统)\s*(的|相关)?/, '$1').trim();
        });
        return cleaned;
      })
      .filter((item) => item && item.trim())
      // 拓写模式下：对过于简短的内容进行适当扩展
      .map((item) => autoMode !== 'concise' ? expandShortContent(item, autoMode) : item);
      const matchedInput = (reportData.projects || []).find((inp) => {
        if (project.originalIndex !== undefined && project.originalIndex !== null && inp.originalIndex === project.originalIndex) return true;
        if (inp.projectName === project.projectName) return true;
        return false;
      });
      const expectedCount = matchedInput && Array.isArray(matchedInput.items) ? matchedInput.items.length : project.items.length;
      if (project.items.length < expectedCount) {
        const needsSplit = project.items.some((t) => String(t).includes('；') || String(t).includes(';'));
        if (needsSplit) {
          const splitList = [];
          project.items.forEach((raw) => {
            const text = String(raw || '').trim();
            if (text.includes('；') || text.includes(';')) {
              text.split(/[；;]/).forEach((seg) => {
                const s = seg.trim().replace(/^[\d、.、\s]*/, '').trim();
                if (s) splitList.push(s);
              });
            } else {
              splitList.push(text);
            }
          });
          project.items = formatOutput(splitList, autoMode);
        }
      }
    } else {
      project.items = [];
    }
  });

  return parsed;
}

function expandShortContent(text, mode) {
  if (!text || text.length >= 30) return text;
  if (mode === 'concise') return text;

  const expansionTemplates = [
    { pattern: /(原型整理|原型设计|UI设计)/, suffix: '，完善项目设计文档与交互说明' },
    { pattern: /(排班|排班表|排班原型)/, suffix: '，梳理排班规则与人员配置逻辑' },
    { pattern: /(供应链|供应商)/, suffix: '，整理供应商信息与合作流程' },
    { pattern: /(水电费|水电表|用电统计)/, suffix: '，完成水电数据统计与报表整理' },
    { pattern: /(数据整理|信息整理)/, suffix: '，完成数据清洗与规范化处理' },
    { pattern: /(接口开发|API开发)/, suffix: '，完成接口设计与联调测试' },
    { pattern: /(页面开发|前端开发)/, suffix: '，完成页面布局与交互实现' },
    { pattern: /(Bug修复|缺陷修复)/, suffix: '，完成问题定位与代码修复' },
    { pattern: /(需求梳理|需求分析)/, suffix: '，完成需求文档编写与评审' },
    { pattern: /(技术调研|方案设计)/, suffix: '，完成技术方案选型与文档输出' },
    { pattern: /(测试用例|测试编写)/, suffix: '，完成测试用例设计与执行' },
    { pattern: /(系统部署|环境配置)/, suffix: '，完成部署脚本编写与环境搭建' },
    { pattern: /(性能优化|代码优化)/, suffix: '，完成性能分析与代码优化' },
    { pattern: /(文档编写|文档整理)/, suffix: '，完成文档撰写与版本更新' },
    { pattern: /(流程优化|流程梳理)/, suffix: '，完成流程分析与优化方案制定' },
    { pattern: /(模块开发|功能开发)/, suffix: '，完成功能设计与代码实现' },
  ];

  const cleaned = text.replace(/[。，、\s]+$/, '');

  for (const template of expansionTemplates) {
    if (template.pattern.test(cleaned)) {
      return cleaned + template.suffix;
    }
  }

  if (text.length < 20) {
    const verbMap = {
      '整理': '整理相关资料与文档',
      '设计': '设计相关方案与原型',
      '开发': '开发相关功能与模块',
      '优化': '优化相关流程与性能',
      '修复': '修复相关问题与缺陷',
      '梳理': '梳理相关需求与流程',
      '调研': '调研相关技术与方案',
      '编写': '编写相关文档与代码',
      '测试': '测试相关功能与接口',
      '部署': '部署相关系统与环境',
    };
    for (const [verb, expansion] of Object.entries(verbMap)) {
      if (cleaned.startsWith(verb)) {
        return cleaned + '，' + expansion;
      }
    }
  }

  return text;
}

function buildFallbackOutput(reportData, mode) {
  const themeDefinitions = [
    { name: '卡口', keywords: ['卡口记录查询', '卡口汇总月报', '卡口记录汇总', '卡口数据汇总', '卡口'] },
    { name: 'RSU天线流量', keywords: ['RSU天线流量明细', 'RSU天线流量月报', '天线流量明细', '天线流量月报', 'RSU天线', 'RSU'] },
    { name: '车型率', keywords: ['入口车型率查询', '入口车型率', '车型率'] },
    { name: '断面流量', keywords: ['断面汇总月报', '断面年度汇总', '断面流量汇总', '断面日均流量', '断面流量排名', '断面日流量汇总', '断面'] },
    { name: '新能源车', keywords: ['新能源车统计', '新能源车', '新能源'] },
    { name: '车牌识别率', keywords: ['车牌识别率', '识别率'] },
    { name: '客货比', keywords: ['客货比'] },
    { name: '服务有效率', keywords: ['服务有效率'] },
    { name: '历史预警', keywords: ['历史预警信息', '历史预警', '预警'] },
    { name: '服务区查询', keywords: ['服务区查询', 'API配置', 'API 配置', '服务区流量管理月度汇总'] },
    { name: '代码规范/风格', keywords: ['引号和逗号', '引号', '逗号', '代码风格', '代码格式', '代码规范'] },
    { name: '系统迁移/整合', keywords: ['流量管理系统重构到新版', '重构到新版智慧服务区', '新版智慧服务区'] }
  ];

  const actionPriority = ['新增', '重构', '修改', '统一', '优化', '调整', '更新', '改进', '迁移'];

  function cleanSingle(text) {
    if (!text) return '';
    let t = String(text);
    t = stripNumberingPrefix(t);
    t = removeFluffAndSubjective(t);
    t = removeForbiddenWords(t);
    t = normalizePunctuation(t);
    // 去除残留的副词前缀
    t = t.replace(/(不断|持续|进一步|积极|稳步|逐步|有序|全面|深入|大力|着力|加快|努力|全力)([\u4e00-\u9fa5])/g, '$2');
    t = t.replace(/(不断|持续|进一步|积极|稳步|逐步|有序|全面|深入|大力|着力|加快|努力|全力)$/, '');
    // 仅清理连续的逗号/句首标点，不再做尾部功能词删除（以免把"功能开发"、"功能维护"等正常内容删除）
    t = t.replace(/，\s*，/g, '，').replace(/^[，。、\s]+/, '').replace(/[，、\s]+$/g, '');
    t = ensureEndPeriod(t);
    t = fixPunctuationArtifacts(t);
    return t;
  }

  function matchTheme(text) {
    for (const theme of themeDefinitions) {
      for (const kw of theme.keywords) {
        if (text.indexOf(kw) !== -1) {
          return theme;
        }
      }
    }
    return null;
  }

  function extractBusinessPhrase(text, theme) {
    if (!theme) return null;
    for (const kw of theme.keywords) {
      if (text.indexOf(kw) !== -1) {
        return kw;
      }
    }
    return null;
  }

  function extractActions(text) {
    const found = [];
    for (const act of actionPriority) {
      if (text.indexOf(act) !== -1 && found.indexOf(act) === -1) {
        found.push(act);
      }
    }
    return found;
  }

  function dedupeApprox(phrases) {
    const result = [];
    const seen = [];
    for (const p of phrases) {
      let isSubsumed = false;
      const idxRemove = [];
      for (let i = 0; i < seen.length; i++) {
        if (seen[i] !== p && (seen[i].indexOf(p) !== -1 || p.indexOf(seen[i]) !== -1)) {
          if (p.indexOf(seen[i]) !== -1) {
            isSubsumed = true;
            break;
          } else {
            idxRemove.push(i);
          }
        }
      }
      if (isSubsumed) continue;
      for (let i = idxRemove.length - 1; i >= 0; i--) {
        seen.splice(idxRemove[i], 1);
        result.splice(idxRemove[i], 1);
      }
      if (seen.indexOf(p) === -1) {
        seen.push(p);
        result.push(p);
      }
    }
    return result;
  }

  function conciseByTheme(items) {
    // 主题词定义（每个主题组 + 关键词列表）
    const themeGroups = [
      {
        name: '供应商合同管理',
        keywords: ['合同管理', '合同页面', '合同详情', '合同审核', '合同补充', '合同模板', '合同预览', '合同文件', '合同填写', '合同导出', '合同流程', '合同能力', '合同相关', '品牌合同', '三方合同', '双方合同', '合同配置', '合同模板'],
        // 用这些动词构建概括描述
        verbs: ['重构', '新增', '优化', '完善', '调整']
      },
      {
        name: '供应商档案',
        keywords: ['档案查询', '档案获取', '档案展示', '档案附件', '法务信息', '档案分页', '供应商档案'],
        verbs: ['新增', '优化', '完善']
      },
      {
        name: '供应商初审',
        keywords: ['初审通过', '初审驳回', '供应商列表', '注册类型', '页面刷新', '视图状态', '初审流程'],
        verbs: ['实现', '修复', '新增']
      },
      {
        name: '供应商合作意向',
        keywords: ['合作意向', '合作方向', '合作区域', '商品导入', '商品批量', '流转意见', '合作状态', '合作筛选'],
        verbs: ['完善', '实现', '新增', '优化']
      },
      {
        name: '招商谈判',
        keywords: ['谈判记录', '谈判条款', '谈判附件', '谈判页面', '谈判流程', '谈判逻辑', '招商谈判', '谈判人员'],
        verbs: ['新增', '优化', '修复', '完善']
      },
      {
        name: '供应商页面优化',
        keywords: ['页面布局', '表单逻辑', '交互样式', '返回按钮', '视觉规范', '筛选布局', '页面交互', '页面一致性'],
        verbs: ['优化', '统一', '完善']
      },
      {
        name: '供应商附件与链接',
        keywords: ['附件链接', 'el-link', '自定义按钮', '图片展示', '组件复用', '界面表现'],
        verbs: ['替换', '优化', '增强']
      },
      {
        name: '供应商路由与结构',
        keywords: ['路由路径', '路由前缀', '页面结构', '模块实现', '业务模块', '后续扩展', '一致性'],
        verbs: ['统一', '梳理', '降低']
      },
      {
        name: '供应商证件与信息',
        keywords: ['证件更新', '证件有效期', '日期选择', '证件信息', '信息维护', '品牌信息', '公司简介'],
        verbs: ['修复', '新增', '优化', '完善']
      },
      // 智慧服务区系统
      {
        name: '卡口记录',
        keywords: ['卡口记录', '卡口汇总', '卡口数据', '卡口查询', '卡口'],
        verbs: ['新增', '开发']
      },
      {
        name: 'RSU天线流量',
        keywords: ['RSU天线', '天线流量', 'RSU'],
        verbs: ['新增', '优化']
      },
      {
        name: '断面流量',
        keywords: ['断面汇总', '断面流量', '断面日', '断面年度', '断面汇总月报', '断面日均'],
        verbs: ['新增', '优化']
      },
      {
        name: '新能源车与车型率',
        keywords: ['新能源车', '新能源统计', '车型率', '入口车型率'],
        verbs: ['新增']
      },
      {
        name: '车牌识别率',
        keywords: ['车牌识别率', '识别率统计'],
        verbs: ['新增']
      },
      {
        name: '客货比',
        keywords: ['客货比查询', '客货比统计', '客货比'],
        verbs: ['新增']
      },
      {
        name: '服务有效率',
        keywords: ['服务有效率', '有效率统计'],
        verbs: ['新增']
      },
      {
        name: '历史预警',
        keywords: ['历史预警', '预警信息', '预警查询'],
        verbs: ['新增']
      },
      {
        name: '系统迁移与重构',
        keywords: ['系统重构', '重构到新版', '新版智慧', '系统迁移'],
        verbs: ['重构', '迁移']
      }
    ];

    // 先逐条清理标点和虚词
    let cleanedItems = items.map((item) => cleanSingle(item)).filter(item => item && item.trim() && item !== '。');

    // 按主题分组
    const groups = [];
    const orphans = [];
    for (let i = 0; i < cleanedItems.length; i++) {
      const text = cleanedItems[i];
      let matched = -1;
      for (let g = 0; g < themeGroups.length; g++) {
        for (const kw of themeGroups[g].keywords) {
          if (text.indexOf(kw) !== -1) {
            matched = g;
            break;
          }
        }
        if (matched !== -1) break;
      }
      if (matched === -1) {
        orphans.push(text);
      } else {
        if (!groups[matched]) groups[matched] = [];
        groups[matched].push(text);
      }
    }

    // 生成摘要条目
    const result = [];
    for (let g = 0; g < themeGroups.length; g++) {
      if (!groups[g] || groups[g].length === 0) continue;
      const group = groups[g];
      // 单条目：保留完整原始文本（已经过 cleanSingle 处理）
      if (group.length === 1) {
        result.push(group[0]);
      } else {
        // 多条目：生成概括性描述
        // 提取所有出现的关键词
        const keyPhrases = new Set();
        for (const item of group) {
          for (const kw of themeGroups[g].keywords) {
            if (item.indexOf(kw) !== -1) {
              keyPhrases.add(kw);
            }
          }
        }
        // 提取出现过的动作动词
        const actionSet = new Set();
        const allActions = ['新增', '重构', '修改', '统一', '优化', '调整', '更新', '改进', '迁移', '完善', '修复', '实现', '支持', '补充'];
        for (const item of group) {
          for (const act of allActions) {
            if (item.indexOf(act) !== -1) {
              actionSet.add(act);
            }
          }
        }
        const actionList = Array.from(actionSet);
        // 限制动词数量，最多2个，避免堆叠
        let actionStr = '';
        if (actionList.length === 0) {
          actionStr = themeGroups[g].verbs[0] || '优化';
        } else if (actionList.length === 1) {
          actionStr = actionList[0];
        } else {
          // 最多保留2个动词
          actionStr = actionList.slice(0, 2).join('、');
        }

        const phrasesArray = Array.from(keyPhrases).slice(0, 6);

        // 如果只有1-3条，保留原文（不合并）
        if (group.length <= 3) {
          for (const item of group) result.push(item);
        } else {
          // 4条及以上：生成概括性描述
          // 使用更自然的表达方式，避免动词堆叠
          const phraseStr = phrasesArray.join('、');
          // 更自然的句式：动词 + 主题 + 具体内容 + 效果
          const summary = `${actionStr}${themeGroups[g].name}相关功能（${phraseStr}），提升页面交互体验与维护性。`;
          result.push(summary);
        }
      }
    }

    // 孤儿条目直接加入结果
    for (const o of orphans) result.push(o);

    // 最后做一次条目合并，处理残留的破句
    const finalMerged = mergeBrokenItems(result);
    // 最后再做一轮标点修复
    return finalMerged.map((item) => fixPunctuationArtifacts(item));
  }

  const projects = [];
  const inputProjects = reportData && reportData.projects ? reportData.projects : [];
  for (let i = 0; i < inputProjects.length; i++) {
    const p = inputProjects[i];
    const rawItems = p.items || [];
    const cleanedItems = rawItems.map(item => cleanSingle(item)).filter(item => item && item.trim() && item !== '。');
    const seen = new Set();
    const deduped = [];
    cleanedItems.forEach((it) => {
      if (!seen.has(it)) { seen.add(it); deduped.push(it); }
    });
    let finalItems = deduped;
    if (mode === 'concise' || deduped.length >= 6) {
      finalItems = conciseByTheme(deduped);
    }
    // 拓写模式下：对过于简短的内容进行适当扩展
    if (mode !== 'concise') {
      finalItems = finalItems.map(item => expandShortContent(item, mode));
    }
    projects.push({
      projectName: p.projectName || p.name || '未命名项目',
      originalIndex: p.originalIndex !== undefined ? p.originalIndex : i,
      items: finalItems
    });
  }

  return { projects };
}

function normalizeContentLine(line) {
  let text = String(line || '').trim();
  text = removeFluffAndSubjective(text);
  text = removeForbiddenWords(text);
  text = normalizePunctuation(text);
  text = ensureEndPeriod(text);
  return text;
}

function localStandardizeSummary(summaryData) {
  const lines = [];
  const projects = (summaryData && summaryData.projects) ? summaryData.projects : [];

  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    let projectName = p.name || p.projectName || '';
    for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
      if (projectName.includes(keyword)) {
        projectName = standardName;
        break;
      }
    }
    lines.push(projectName);
    lines.push('');
    const items = p.items || [];
    for (let j = 0; j < items.length; j++) {
      const cat = items[j];
      const catName = (cat && cat.name) ? cat.name : '内容';
      lines.push('  ' + catName);
      const contents = (cat && cat.items) ? cat.items : [];
      for (let k = 0; k < contents.length; k++) {
        const c = contents[k];
        let content = typeof c === 'string' ? c : (c.content || '');
        content = stripNumberingPrefix(content);
        content = normalizeContentLine(content);
        if (content) {
          lines.push('    ' + (k + 1) + '. ' + content);
        }
      }
      lines.push('');
    }
    lines.push('');
  }

  const standardizedText = lines.join('\n').split('\n').map(line => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    const indent = line.slice(0, line.length - line.trimStart().length);
    const contentStartPattern = /^(\d+\.\s|[\u4e00-\u9fa5]+?、)/;
    if (indent.length >= 4 || contentStartPattern.test(trimmed)) {
      return indent + fixPunctuationArtifacts(trimmed);
    }
    return line;
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return {
    checkReport: '已按本地规则统一排版、标点与用词。',
    standardizedText: standardizedText
  };
}

function localCheckErrors(content) {
  if (!content) {
    return {
      hasIssues: false,
      issues: [],
      fixes: [],
      standardizedText: '',
      summary: '未发现问题'
    };
  }

  const issues = [];
  const fixes = [];
  const text = String(content);
  const lines = text.split('\n');

  const seenUrl = new Set();
  const seenForbidden = new Set();
  const seenFluff = new Set();
  const seenGrammar = new Set();

  // 1) 问题网站扫描
  SUSPICIOUS_URL_PATTERNS.forEach((regex) => {
    let m;
    const r = new RegExp(regex.source, regex.flags);
    while ((m = r.exec(text)) !== null) {
      const url = m[0];
      if (seenUrl.has(url)) continue;
      const isTechTerm = TECH_TERMS.some((term) =>
        new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(url)
      );
      if (isTechTerm) continue;
      seenUrl.add(url);
      issues.push({ type: '问题网站', location: '全文', original: url, suggestion: '删除' });
      fixes.push({ from: url, to: '' });
    }
  });

  // 2) 敏感词替换
  FORBIDDEN_WORDS.forEach((word) => {
    if (text.includes(word)) {
      const replacement = FORBIDDEN_WORD_REPLACEMENTS[word] || word;
      if (!seenForbidden.has(word) && word !== replacement) {
        seenForbidden.add(word);
        issues.push({ type: '敏感词', location: '全文', original: word, suggestion: '替换为"' + replacement + '"' });
        fixes.push({ from: word, to: replacement });
      }
    }
  });

  // 3) 标点规范问题记录
  GRAMMAR_ISSUE_PATTERNS.forEach((item) => {
    const p = new RegExp(item.pattern.source, item.pattern.flags);
    if (p.test(text) && !seenGrammar.has(item.description)) {
      seenGrammar.add(item.description);
      issues.push({ type: '标点规范', location: '全文', original: item.description, suggestion: '自动修正' });
    }
  });

  // 4) AI虚词（只记录不全局删除，避免误伤内容中间的词）
  AI_FLUFF_WORDS.forEach((w) => {
    if (text.includes(w) && !seenFluff.has(w)) {
      seenFluff.add(w);
      issues.push({ type: 'AI虚词', location: '全文', original: w, suggestion: '删除' });
    }
  });

  // 5) 应用全局替换（敏感词 + URL 等）
  const sortedFixes = [...fixes].sort((a, b) => (b.from || '').length - (a.from || '').length);
  let fixedText = text;
  sortedFixes.forEach((f) => {
    if (f.from) {
      fixedText = fixedText.split(f.from).join(f.to || '');
    }
  });

  // 6) 逐行处理（核心逻辑）
  const rawLines = fixedText.split('\n');
  const newLines = [];
  let contentCounter = 0; // 当前分类下的内容条目编号

  for (let idx = 0; idx < rawLines.length; idx++) {
    const rawLine = rawLines[idx];
    const trimmed = rawLine.trim();
    const indent = rawLine.slice(0, rawLine.length - rawLine.trimStart().length);

    // 空行：保留，但避免连续多个空行
    if (!trimmed) {
      newLines.push('');
      contentCounter = 0;
      continue;
    }

    // 垃圾行：直接删除（打包、敏感词残留等）
    if (isGarbageLine(trimmed)) {
      issues.push({ type: '冗余内容', location: '第' + (idx + 1) + '行', original: trimmed.slice(0, 20), suggestion: '删除' });
      continue;
    }

    // 行内清理：去AI虚词（仅行级处理避免大段误伤）
    let body = trimmed;

    // 判断编号格式
    const hasDirtyPrefix = /^\s*\d+\s*[、,，]\s*/.test(body) || /^\s*\d+\s*\.\s*[,，、]\s*/.test(body);

    // 记录脏编号问题
    if (hasDirtyPrefix) {
      const mPrefix = body.match(/^\s*(\d+\s*[^\s\u4e00-\u9fa5a-zA-Z0-9]{0,4})/);
      issues.push({
        type: '编号规范',
        location: '第' + (idx + 1) + '行',
        original: (mPrefix && mPrefix[1]) ? mPrefix[1].trim() : '脏编号',
        suggestion: '改为"数字. "格式'
      });
    }

    // 提取编号（如果存在）
    const numMatch = body.match(/^\s*(\d+)\s*[.、．,，\s]/);
    const lineNum = numMatch ? parseInt(numMatch[1], 10) : null;

    // 去掉编号前缀（无论是什么格式）
    let contentOnly = stripNumberingPrefix(body);

    // 标题/分类行：不带句号，不加编号
    if (!lineNum && isTitleLikeLine(contentOnly)) {
      let title = contentOnly
        .replace(/[。！？,.!?\s]+$/g, '')  // 去结尾句号/符号
        .trim();
      if (title) {
        newLines.push(indent + title);
        contentCounter = 0; // 重置编号
      } else {
        newLines.push('');
      }
      continue;
    }

    // 内容条目行：统一编号格式 + 清理行内标点 + 结尾句号
    if (!contentOnly) continue;

    // 行内标点规范
    contentOnly = removeFluffAndSubjective(contentOnly);
    contentOnly = normalizePunctuation(contentOnly);

    // 行内孤立符号清理：句中不应出现 "字。打包。" → 但更通用的是 "词。其他词" 这种断句保留
    // 清理句末多余标点（在 ensureEndPeriod 前先清）
    contentOnly = contentOnly.replace(/[，、；：,.!?;:]+$/g, '').trim();

    // 处理 "打包。" 在行尾：如 "样式优化，已提交蓝湖并对接前端。打包。" → 删除末尾的 "打包。"
    contentOnly = contentOnly.replace(/[。！？]\s*打包[。！？]?$/, '。');
    contentOnly = contentOnly.replace(/[。！？]\s*敏感词[。！？]?$/, '。');
    contentOnly = contentOnly.replace(/\s*打包[。！？]?$/, '');
    contentOnly = contentOnly.replace(/\s*\[敏感词\][。！？]?$/, '');
    contentOnly = contentOnly.replace(/\s*敏感词[。！？]?$/, '');
    contentOnly = contentOnly.trim();

    if (!contentOnly) continue;

    // 二次检查：清理后是否变成垃圾行
    const checkGarbage = stripNumberingPrefix(contentOnly).replace(/[。！？、，；：,.!?;\s]+$/, '').trim();
    if (!checkGarbage || GARBAGE_TOKENS.includes(checkGarbage)) continue;

    // 给内容行统一加句号结尾（避免重复句号由 ensureEndPeriod 处理）
    let finalContent = ensureEndPeriod(contentOnly);

    // 再次应用 fixPunctuationArtifacts 清理断句
    finalContent = fixPunctuationArtifacts(finalContent);

    // 决定最终编号：保留原数字或重新编号
    contentCounter++;
    const useNum = lineNum || contentCounter;

    newLines.push(indent + useNum + '. ' + finalContent);
  }

  // 7) 后处理：合并连续空行、去首尾空行
  let merged = [];
  let prevEmpty = false;
  for (const l of newLines) {
    if (l === '' || l.trim() === '') {
      if (!prevEmpty) merged.push('');
      prevEmpty = true;
    } else {
      merged.push(l);
      prevEmpty = false;
    }
  }
  // 去掉首尾空行
  while (merged.length && merged[0].trim() === '') merged.shift();
  while (merged.length && merged[merged.length - 1].trim() === '') merged.pop();

  let resultText = merged.join('\n');

  return {
    hasIssues: issues.length > 0,
    issues: issues,
    fixes: fixes,
    standardizedText: resultText,
    summary: issues.length > 0 ? ('共发现 ' + issues.length + ' 处问题，已自动生成修复建议') : '未发现问题'
  };
}

function localDeAI(content) {
  if (!content) return '';
  let text = String(content);
  
  text = removeForbiddenWords(text);
  text = removeFluffAndSubjective(text);
  text = normalizePunctuation(text);
  
  const fluffFragments = ['不断', '持续', '进一步', '全面', '有效', '稳步', '积极', '着力', '切实', '深入'];
  fluffFragments.forEach((f) => {
    text = text.replace(new RegExp(f + '[ \\t]*，', 'g'), '，').replace(new RegExp('，[ \\t]*' + f, 'g'), '，');
  });
  text = text.replace(/[， \t]*，[， \t]*/g, '，').replace(/^[，。、 \t]+/, '').replace(/[，、 \t]+$/g, '');
  
  const lines = text.split('\n').map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    return fixPunctuationArtifacts(ensureEndPeriod(trimmed));
  });
  
  text = lines.join('\n');
  
  if (!text.includes('\n')) {
    text = restoreLineBreaks(text);
  }
  
  return text.trim();
}

function restoreLineBreaks(text) {
  if (!text) return text;
  
  let result = text;
  
  const lineBreakPatterns = [
    /([\u4e00-\u9fa5]{2,}项目[。？！])/g,
    /([\u4e00-\u9fa5]{2,}系统[。？！])/g,
    /([\u4e00-\u9fa5]{2,}大屏[。？！])/g,
    /([\u4e00-\u9fa5]{2,}平台[。？！])/g,
    /([\u4e00-\u9fa5]{2,}端[。？！])/g,
    /([\u4e00-\u9fa5]{2,}模块[。？！])/g,
    /(产品设计[。？！])/g,
    /(内容[。？！])/g,
    /(功能[。？！])/g,
    /(管理后台[。？！])/g,
    /(小程序[。？！])/g,
    /(海丝商城[。？！])/g,
    /(智慧服务区[。？！])/g,
    /(全站智能[。？！])/g
  ];
  
  lineBreakPatterns.forEach((pattern) => {
    result = result.replace(pattern, '$1\n');
  });
  
  result = result.replace(/(\d{1,2})[．.]([^\d])/g, '\n$1．$2');
  
  result = result.replace(/\n{2,}/g, '\n');
  
  result = result.replace(/^\n/, '');
  
  return result;
}

async function standardizeSummary(summaryData) {
  let aiFailed = false;
  let result = '';
  try {
    const projectNameStandardText = Object.entries(PROJECT_NAME_STANDARD)
      .map(([key, val]) => `${key} → ${val}`)
      .join('；');

    const forbiddenWordText = FORBIDDEN_WORDS
      .map((w) => `${w} → ${FORBIDDEN_WORD_REPLACEMENTS[w]}`)
      .join('；');

    const prompt = `请严格依据《周报拓写&精简统一规范 V1.1》对以下周报汇总内容先进行排版规范检查，再按规范格式输出：

【项目命名规范】
${projectNameStandardText}

【强制禁用词汇及其替换】
${forbiddenWordText}

【排版规范】
1. 一级项目名：独占一行，前方无缩进，末尾不加句号。
2. 二级分类名：前方空2格，独占一行，末尾不加句号。
3. 三级具体内容条目：前方空4格，以"1. "、"2. "开头。
4. 仅三级具体内容条目末尾必须以中文句号"。"结尾。
5. 标点符号统一使用中文全角；英文专有名称保留半角。
6. 去除口语化表达，替换所有禁用词汇。

输入数据：
${JSON.stringify(summaryData, null, 2)}

请严格按以下JSON格式返回结果：
{
  "checkReport": "检查报告",
  "standardizedText": "规范排版后的完整文本"
}
`.trim();

    const messages = [
      { role: 'system', content: '你是一名专业的周报汇总编辑专家。请严格按JSON格式返回结果。' },
      { role: 'user', content: prompt }
    ];

    result = await callAI(messages);

    try {
      const parsed = JSON.parse(result);
      if (parsed && (parsed.checkReport || parsed.standardizedText)) {
        return parsed;
      }
    } catch (_) {}

    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (_) {}

    aiFailed = true;
  } catch (e) {
    aiFailed = true;
  }

  return localStandardizeSummary(summaryData);
}

async function checkErrors(content) {
  try {
    const forbiddenWordText = FORBIDDEN_WORDS
      .map((w) => `${w} → ${FORBIDDEN_WORD_REPLACEMENTS[w]}`)
      .join('；');

    const prompt = `请检查以下文本内容中的问题，并同时输出一份"已应用全部修改的完整文本"。

【强制禁用词汇及其替换】
${forbiddenWordText}

【严格规则】
1. 保持输入文本的原有换行结构，不要将多行内容合并成一行
2. 每个条目一行，保持原有缩进和换行结构不变

【检查范围】
1. 错别字检查
2. 中英文标点混用
3. 条目编号格式不规范（应为"1. "格式）
4. 缺少末尾中文句号
5. 禁用词汇使用
6. 口语化表达（还、同样、也、已经等）
7. 凭空添加的效果描述或主观评价

输入内容：
${content}

请严格按以下JSON格式返回结果：
{
  "hasIssues": true,
  "issues": [
    { "type": "错别字/标点/禁用词汇/其他", "location": "第N行", "original": "原文片段", "suggestion": "修正建议" }
  ],
  "fixes": [
    { "from": "需要被替换的精确原文片段", "to": "替换后的目标文本" }
  ],
  "standardizedText": "应用全部修改后的完整文本，必须保持原有换行结构",
  "summary": "总结描述，如没有问题则写'未发现问题'"
}
`.trim();

    const messages = [
      { role: 'system', content: '你是一名专业的中文文本校对专家。请严格按JSON格式返回结果。' },
      { role: 'user', content: prompt }
    ];

    const result = await callAI(messages);

    function postProcessAIResult(parsed) {
      if (parsed && parsed.standardizedText && typeof parsed.standardizedText === 'string') {
        let text = String(parsed.standardizedText);
        text = text.replace(/[,，][ \t]*[,，]/g, '，')
                   .replace(/[。\.。][ \t]*[。\.。]/g, '。')
                   .replace(/([，。、；：！？])\1+/g, '$1')
                   .replace(/[ \t]+([，。、；：！？])/g, '$1')
                   .replace(/([，。、；：！？])[ \t]+/g, '$1')
                   .replace(/[ \t]{2,}/g, ' ');
        if (!text.includes('\n')) {
          text = restoreLineBreaks(text);
        }
        parsed.standardizedText = text;
      }
      return parsed;
    }

    try {
      const parsed = JSON.parse(result);
      if (parsed && (parsed.hasIssues !== undefined || parsed.issues || parsed.summary)) {
        return postProcessAIResult(parsed);
      }
    } catch (_) {}

    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return postProcessAIResult(JSON.parse(jsonMatch[0]));
      }
    } catch (_) {}

    return localCheckErrors(content);
  } catch (e) {
    return localCheckErrors(content);
  }
}

async function deAI(content) {
  try {
    const forbiddenWordText = FORBIDDEN_WORDS
      .map((w) => `${w} → ${FORBIDDEN_WORD_REPLACEMENTS[w]}`)
      .join('；');

    const prompt = `请对以下文本进行"去AI味"处理，去除AI写作的套路感，保持正式书面语风格。

【强制禁用词汇及其替换】
${forbiddenWordText}

【严格规则】
1. 保持正式书面语风格：以动词开头，直接陈述动作内容。
2. 去除AI套路化表达："持续推进"、"不断优化"、"全面提升"、"进一步加强"等空泛套话。
3. 删除凭空添加的效果描述：如提升用户体验、改善视觉效果、更加直观等。
4. 删除所有未来预测、主观评价。
5. 去除口语化连接词：还、同样、也、已经。
6. 不写"完成了XX"，直接写"完成XX"。
7. 只保留客观陈述动作和对象，不添加任何修饰。
8. 保持原有的业务关键词、项目名称不丢失。
9. 统一替换所有禁用词汇。
10. 句子结构保持简洁，以动词开头直接陈述。
11. 【重要】保持输入文本的原有换行结构，不要将多行内容合并成一行。

输入内容：
${content}

请直接返回处理后的文本，不要输出任何额外内容。
`.trim();

    const messages = [
      { role: 'system', content: '你是一名专业的文案编辑。请直接返回处理后的文本。' },
      { role: 'user', content: prompt }
    ];

    const result = await callAI(messages);
    if (result && result.trim()) {
      return localDeAI(result);
    }
    return localDeAI(content);
  } catch (e) {
    return localDeAI(content);
  }
}

async function callAIStream(messages, onChunk, signal, timeout = 120000) {
  const headers = {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  };

  const body = {
    model: AI_MODEL,
    messages: messages,
    temperature: 0.2,
    max_tokens: 2048,
    stream: true
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  if (signal) {
    try {
      signal.addEventListener('abort', () => controller.abort());
    } catch (e) {}
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`API request failed with status ${response.status}: ${errText}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let text = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (let line of lines) {
        line = line.trim();
        if (!line) continue;
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const obj = JSON.parse(payload);
          const delta = obj.choices?.[0]?.delta?.content;
          if (delta) {
            text += delta;
            if (typeof onChunk === 'function') onChunk(text, delta);
          }
        } catch (e) {}
      }
    }

    clearTimeout(timeoutId);
    return text;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function polishWeeklyReportStream(reportData, mode, onChunk, signal) {
  const autoMode = mode || analyzeContent(reportData);

  const projectNameStandardText = Object.entries(PROJECT_NAME_STANDARD)
    .map(([key, val]) => `${key} → ${val}`)
    .join('；');

  const modeInstruction = autoMode === 'concise'
    ? '精简版：按主题聚合归纳同类条目，句子紧凑干练。'
    : '拓写版：按主题聚合归纳，重复内容合并，保留所有业务名称；对过于简短的内容（如"原型整理"、"排班原型"）进行适当扩展，补充合理的业务场景描述，但不添加主观评价或效果描述。';

  const prompt = `【角色】周报润色助手：将零散工作记录整理为标准周报内容。

【核心规则——严格遵守】
1. 按主题聚合归纳：结构/措辞高度重复的多条同类条目（如多条都是"供应商合同管理"相关），合并为 1-2 条归纳性描述。合并后仍保留所有业务名称。
2. 主题不同的条目保持独立，不得合并。
3. 不得把一条内容拆成多条！一条内容就是 items 数组中的一个字符串。
4. 每条内容以动词开头（新增/优化/完善/修复/统一/实现/调整/补充/修改/增强/抽象/梳理/搭建/接入/迭代/整合/补齐/打通/上线/发布/删除/替换/重构/重写/支持/提供/引入/解决/处理/兼容/适配等），使用完整句子。
5. 保留所有业务名称和关键词（合同、供应商、档案、谈判、合作意向、Hook、el-link、附件、预览、模板、配送、条款等全部保留）。
6. 严禁出现标点错乱的句子！不得出现"提，升"、"表。单"、"整性与稳定性"、"载反馈"等断句残片。
7. 不输出编号（1. 2. 3. 等），编号由调用方添加。
8. 严禁在 items 的每条内容里重复项目名称（如"智慧经营项目"、"一站式项目"等），项目名称只在 projectName 字段中出现。

【项目命名规范（如出现以下名称请统一）】
${projectNameStandardText}

【输入数据（JSON 格式）】
${JSON.stringify(reportData, null, 2)}

【输出格式】
只返回一个纯 JSON 对象，不要输出 markdown 代码块标记、解释性文本或其他内容：
{
  "projects": [
    {
      "projectName": "项目A",
      "items": ["条目1内容", "条目2内容", "..."]
    }
  ]
}

说明：
- "projectName" 保持原始项目名称，按【项目命名规范】统一。
- "items" 数组中每一个元素是一条润色后的工作内容。
- "items" 中每条内容不要加数字编号，也不要加项目名前缀。`.trim();

  const messages = [
    { role: 'system', content: '你是一名周报编辑助手，专注中文正式书面语润色。严格按 JSON 格式返回，不要输出额外文本。' },
    { role: 'user', content: prompt }
  ];

  const allProjectNames = new Set();
  (reportData.projects || []).forEach((project) => {
    allProjectNames.add(project.projectName);
    if (project.projectName) {
      for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
        if (project.projectName.includes(keyword)) {
          allProjectNames.add(standardName);
        }
      }
    }
  });

  let raw = '';
  let aiFailed = false;
  try {
    raw = await callAIStream(messages, (text) => {
      const cleaned = extractJSON(text);
      if (cleaned && typeof onChunk === 'function') onChunk(cleaned);
    }, signal);
  } catch (error) {
    aiFailed = true;
  }

  let parsed = null;
  if (!aiFailed) {
    const jsonText = extractJSON(raw);
    if (jsonText) {
      try { parsed = JSON.parse(jsonText); } catch (e) { parsed = null; }
    }
  }

  if (!parsed || !parsed.projects || !Array.isArray(parsed.projects) || parsed.projects.length === 0) {
    return buildFallbackOutput(reportData, autoMode);
  }

  const inputIndexMap = new Map();
  (reportData.projects || []).forEach((project, idx) => {
    const key = project.originalIndex !== undefined ? project.originalIndex : idx;
    inputIndexMap.set(project.projectName, key);
  });

  const result = { projects: [] };
  for (let pIdx = 0; pIdx < parsed.projects.length; pIdx++) {
    const project = parsed.projects[pIdx];
    if (!project.projectName || !project.items || !Array.isArray(project.items)) {
      continue;
    }

    let processedItems = formatOutput(project.items, autoMode)
      .filter((item) => item && item.trim())
      .map((item) => {
        let cleaned = item;
        allProjectNames.forEach((name) => {
          if (!name) return;
          const escaped = name.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
          cleaned = cleaned.replace(new RegExp(`^${escaped}[\\s,，、：:（(]*`, 'g'), '').trim();
          cleaned = cleaned.replace(new RegExp(`^(完成|修复|优化|开发|梳理|搭建|统一|接入|迭代|整合|补齐|完善|调整|补充|新增|处理)\\s*${escaped}\\s*(的|相关)?`, 'g'), '$1').trim();
        });
        return cleaned;
      })
      .filter((item) => item && item.trim())
      .map((item) => ensureEndPeriod(item));

    // 拓写模式下：对过于简短的内容进行适当扩展
    if (autoMode !== 'concise') {
      console.log('[DEBUG] 进入拓写模式，原始内容:', processedItems);
      processedItems = processedItems.map(item => {
        const expanded = expandShortContent(item, autoMode);
        if (expanded !== item) {
          console.log('[DEBUG] 内容已扩展:', item, '->', expanded);
        }
        return expanded;
      });
      console.log('[DEBUG] 扩展后内容:', processedItems);
    }

    // 关键修复：合并被错误拆分的残缺片段（如"整性与稳定性"、"Hook"、"el-link"等）
    processedItems = mergeBrokenItems(processedItems);
    // 二次修复标点
    processedItems = processedItems.map((item) => fixPunctuationArtifacts(item));

    let projectName = project.projectName;
    if (projectName && typeof projectName === 'string') {
      for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
        if (projectName.includes(keyword)) {
          projectName = standardName;
          break;
        }
      }
    }

    let originalIndex = null;
    if (project.originalIndex !== undefined && project.originalIndex !== null) {
      originalIndex = project.originalIndex;
    } else if (inputIndexMap.has(project.projectName)) {
      originalIndex = inputIndexMap.get(project.projectName);
    } else {
      originalIndex = pIdx;
    }

    result.projects.push({ projectName, items: processedItems, originalIndex });
  }

  if (result.projects.length === 0) {
    return buildFallbackOutput(reportData, autoMode);
  }
  return result;
}

function extractJSON(text) {
  if (!text) return '';
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) return null;
  return text.slice(start, end + 1);
}

module.exports = {
  callAI,
  callAIStream,
  polishWeeklyReport,
  polishWeeklyReportStream,
  standardizeSummary,
  checkErrors,
  deAI
};
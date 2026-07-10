const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const crypto = require('crypto');
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const API_KEY = process.env.SILICON_FLOW_API_KEY;
const AI_MODEL = process.env.AI_MODEL || 'deepseek-ai/DeepSeek-V4-Flash';
const AI_POLISH_MODEL = process.env.AI_POLISH_MODEL || AI_MODEL;
const SUMMARY_TOOL_TIMEOUT_MS = Number(process.env.SUMMARY_TOOL_TIMEOUT_MS || 45000);
const AI_POLISH_CONCURRENCY = Math.max(1, Math.min(4, Number(process.env.AI_POLISH_CONCURRENCY || 2)));
const AI_POLISH_TIMEOUT_MS = Number(process.env.AI_POLISH_TIMEOUT_MS || 120000);
const AI_POLISH_CACHE_TTL_MS = Number(process.env.AI_POLISH_CACHE_TTL_MS || 10 * 60 * 1000);
const AI_POLISH_CACHE_MAX = Number(process.env.AI_POLISH_CACHE_MAX || 100);
const AI_POLISH_PROMPT_VERSION = 'polish-project-v2';
const USE_REMOTE_SUMMARY_AI = process.env.USE_REMOTE_SUMMARY_AI === '1';
const USE_REMOTE_STANDARDIZE_AI = process.env.USE_REMOTE_STANDARDIZE_AI === '1' || USE_REMOTE_SUMMARY_AI;
const USE_REMOTE_CHECK_AI = process.env.USE_REMOTE_CHECK_AI === '1' || USE_REMOTE_SUMMARY_AI;
const USE_REMOTE_DEAI_AI = process.env.USE_REMOTE_DEAI_AI === '1' || USE_REMOTE_SUMMARY_AI;
const USE_REMOTE_COLLAPSE_AI = process.env.USE_REMOTE_COLLAPSE_AI === '1' || USE_REMOTE_SUMMARY_AI;

const polishCache = new Map();

function logAIEvent(event, detail = {}) {
  const safeDetail = Object.entries(detail)
    .map(([key, value]) => `${key}=${String(value).replace(/\s+/g, ' ').slice(0, 160)}`)
    .join(' ');
  console.log(`[AI] ${event}${safeDetail ? ' ' + safeDetail : ''}`);
}

async function callAI(messages, maxRetries = 2, timeout = 60000, model = AI_MODEL) {
  const startedAt = Date.now();
  const headers = {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  };

  const body = {
    model,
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
      const content = result.choices?.[0]?.message?.content || '';
      logAIEvent('call_success', {
        model,
        duration_ms: Date.now() - startedAt,
        chars: content.length
      });
      return content;
    } catch (error) {
      if (attempt === maxRetries) {
        logAIEvent('call_failed', {
          model,
          duration_ms: Date.now() - startedAt,
          error: error.message || error
        });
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
  '通用Hook', 'Hook', 'el-link', 'el-button', 'el-table', 'el-form', 'el-input', 'el-select',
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
    /^\d+\s*[、.．,，\s:：;；]+\s*/,
    /^\d+([.、．:：]\d*)*[.、．:：)\]]?\s*/,
    /^\d+[.、．:：]\s*/,
    /^\d+\)\s*/,
    /^[\(\（]\d+[\)\）]\s*/,
    /^[-•●◆■]\s*/,
    /^\*\s*/,
    /^[一二三四五六七八九十]+[、．.:：]\s*/,
    /^[、，。:：;；\-\s]+/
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
  result = result.replace(/通用[\s，、。；;:：]+Hook/g, '通用Hook');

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
  // 8.1 清理断词后残留的孤立字，避免出现"、表。"、"，表。"这类破句
  result = result.replace(/[、，]\s*表(?=。|$)/g, '');
  result = result.replace(/(^|。)\s*表。/g, '$1');
  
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
  result = result.replace(/通用[\s，、。；;:：]+Hook/g, '通用Hook');

  return result;
}

function mergeBrokenItems(items) {
  const validStartRegex = /^(新增|优化|完善|修复|统一|实现|调整|更新|补充|修改|增强|抽象|梳理|搭建|接入|迭代|整合|补齐|梳理|打通|上线|发布|识别|统计|汇总|迁移|删除|替换|重构|重写|支持|提供|引入|解决|处理|兼容|适配|提升|改进|加快|加速|降低|减少|去除|整理|简化|制作|规范|根据反馈)/;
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
    if (validStartRegex.test(clean) && /(页面|接口|联调|模拟|优化|重构|调整|开发|实现|处理|维护|体积|弹窗|详情页|实名认证|电子签约|签约流程)/.test(clean)) {
      return false;
    }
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
    } else if (isVeryShort(item) && result.length > 0 && !validStartRegex.test(item)) {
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

const POLISH_ACTION_RE = /^(完成|新增|优化|完善|修复|统一|实现|调整|更新|补充|修改|增强|抽象|梳理|搭建|接入|迭代|整合|补齐|打通|上线|发布|识别|统计|汇总|迁移|删除|替换|重构|重写|支持|提供|引入|解决|处理|兼容|适配|提升|改进|整理|设计|开发|制作|规范|根据反馈)/;

function repairVaguePolishSentence(text) {
  let result = String(text || '').trim();
  if (!result) return '';

  result = result.replace(/[、，]\s*表(?=。|$)/g, '');
  result = result.replace(/(^|。)\s*表。/g, '$1');
  result = result.replace(/通用[\s，、。；;:：]+Hook/g, '通用Hook');
  result = result.replace(/etc(?=申办|服务|激活|网点)/gi, 'ETC');
  result = result.replace(/对接智能客户/g, '对接智能客服');
  result = result.replace(/，提。(?=完成|$)/g, '。');
  result = result.replace(/完成升([^\n。]{2,30})/g, '提升$1');
  result = result.replace(/相关工作相关工作/g, '相关工作');
  result = result.replace(/UI页面页面/g, '页面');
  result = result.replace(/UI页面重构/g, '页面重构');
  result = result.replace(/页面页面重构/g, '页面重构');
  if (/^表[。！？]?$/.test(result)) return '';

  if (/^完成小程序线上版本[。！？]?$/.test(result)) {
    return '处理小程序线上版本问题，完善页面展示与交互细节。';
  }
  if (/^调整智慧能源后台页面[。！？]?$/.test(result)) {
    return '调整智慧能源后台页面，完善页面展示与配置逻辑。';
  }
  if (/^小程序线上版本，合并入发票服务[。！？]?$/.test(result)) {
    return '处理小程序线上版本问题，合并发票服务相关功能。';
  }
  if (/^完成小程序线上版本，合并入发票服务相关工作，补充页面流程与业务逻辑[。！？]?$/.test(result)) {
    return '处理小程序线上版本问题，合并发票服务相关功能。';
  }
  if (/^小程序线上版本，合并入车辆绑定[&＆]解绑[。！？]?$/.test(result)) {
    return '处理小程序线上版本问题，合并车辆绑定解绑相关功能。';
  }
  if (/^完成合并入车辆绑定[&＆]解绑相关工作，补充页面流程与业务逻辑[。！？]?$/.test(result)) {
    return '合并车辆绑定解绑相关功能，补充页面流程与业务逻辑。';
  }
  if (/^完成合并入发票服务相关工作，补充页面流程与业务逻辑[。！？]?$/.test(result)) {
    return '合并发票服务相关功能，补充页面流程与业务逻辑。';
  }
  if (/^详情页修改：开发出行服务详情页，ETC网点、加油站、收费站、充电站[。！？]?$/.test(result)) {
    return '开发出行服务详情页，覆盖ETC网点、加油站、收费站和充电站。';
  }
  if (/^完成规范界面导航，避免出现双导航相关工作，补充页面流程与业务逻辑[。！？]?$/.test(result)) {
    return '规范界面导航，避免出现双导航。';
  }
  if (/^对接完成契约锁视频拍摄上传流程[。！？]?$/.test(result)) {
    return '完成契约锁视频拍摄上传流程对接。';
  }
  if (/^完成对接完成契约锁视频拍摄上传流程相关工作，补充页面流程与业务逻辑[。！？]?$/.test(result)) {
    return '完成契约锁视频拍摄上传流程对接。';
  }
  if (/^对接智能客服，支持页面内框架跳转（还在联调中）[。！？]?$/.test(result)) {
    return '对接智能客服，支持页面内框架跳转，联调仍在推进。';
  }
  if (/^PDF文章，大文件异常崩溃[。！？]?$/.test(result)) {
    return '修复PDF文章大文件异常崩溃问题。';
  }
  if (/^完成PDF文章，大文件异常崩溃相关工作，补充页面流程与业务逻辑[。！？]?$/.test(result)) {
    return '修复PDF文章大文件异常崩溃问题。';
  }
  if (/^民宿、营地、场地需求进行产品原型迭代：?.*依据业务需求优化前台交互原型.*与开发沟通对应功能及需求内容[。！？]?$/.test(result)) {
    return '迭代民宿、营地、场地产品原型，调整前后台结构并与开发确认需求。';
  }
  if (/^完成民宿、营地、场地需求进行产品原型迭代.*依据业务需求优化前台交互原型.*与开发沟通对应功能及需求内容[。！？]?$/.test(result)) {
    return '迭代民宿、营地、场地产品原型，调整前后台结构并与开发确认需求。';
  }
  if (/^民宿、营地、场地需求进行产品原型迭代[。！？]?$/.test(result)) {
    return '迭代民宿、营地、场地产品原型。';
  }
  if (/^依据业务需求优化前台交互原型.*完成多业态产品前后台原型(落地|完成)[。！？]?$/.test(result)) {
    return '优化多业态前台交互原型，调整后台配套功能结构。';
  }
  if (/^完成与开发沟通对应功能及需求内容相关工作，补充页面流程与业务逻辑[。！？]?$/.test(result)) {
    return '与开发确认功能范围和需求内容。';
  }
  if (/^餐厅预约与套餐模块原型设计：?.*按需求调整原型.*预约、改约、取消全链路逻辑[。！？]?$/.test(result)) {
    return '完成餐厅预约与套餐模块原型设计，理顺预约、改约和取消流程。';
  }
  if (/^完成餐厅预约与套餐模块原型设计.*按需求调整原型.*预约、改约、取消全链路逻辑[。！？]?$/.test(result)) {
    return '完成餐厅预约与套餐模块原型设计，理顺预约、改约和取消流程。';
  }
  if (/^新增套餐餐品管理及餐品分类后台原型.*分类新增、编辑、下架、转移、复制等功能[。！？]?$/.test(result)) {
    return '完善套餐餐品管理及分类后台原型，覆盖录入、分类维护和上下架等功能。';
  }
  const pageRefactorTailMatch = result.match(/^完成(.{2,36}?)页面重构，调整页面结构与交互逻辑[。！？]?$/);
  if (pageRefactorTailMatch) {
    return `完成${pageRefactorTailMatch[1]}页面重构，优化页面展示。`;
  }

  if (/^增强供应商合作信息维护能力[。！？]?$/.test(result)) {
    return '完善供应商合作信息维护功能，补充合作状态、筛选项、品牌信息和补充材料展示逻辑。';
  }
  const invoiceDigitalRules = [
    {
      pattern: /^数字认证联调[。！？]?$/,
      value: '完成数字认证流程联调。'
    },
    {
      pattern: /^完成数字认证联调相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '完成数字认证流程联调。'
    },
    {
      pattern: /^ETC申办数字认证接入实名认证页面[。！？]?$/i,
      value: '接入ETC申办数字认证实名认证页面。'
    },
    {
      pattern: /^ETC申办数字认证创建签约流程接口[。！？]?$/i,
      value: '接入ETC申办数字认证创建签约流程接口。'
    },
    {
      pattern: /^ETC申办数字认证电子签约页面[。！？]?$/i,
      value: '接入ETC申办数字认证电子签约页面。'
    },
    {
      pattern: /^ETC申办数字认证签约流程本地模拟[。！？]?$/i,
      value: '搭建ETC申办数字认证签约流程本地模拟。'
    },
    {
      pattern: /^ETC服务接口联调[。！？]?$/i,
      value: '完成ETC服务接口联调。'
    },
    {
      pattern: /^完成ETC服务接口联调相关工作，补充页面流程与业务逻辑[。！？]?$/i,
      value: '完成ETC服务接口联调。'
    },
    {
      pattern: /^etc申办选择类型页面UI重构[。！？]?$/i,
      value: '完成ETC申办选择类型页面重构。'
    },
    {
      pattern: /^完成etc申办选择类型页面UI?重构相关工作，补充页面流程与业务逻辑[。！？]?$/i,
      value: '完成ETC申办选择类型页面重构。'
    },
    {
      pattern: /^etc申办上传身份证页面UI重构[。！？]?$/i,
      value: '完成ETC申办身份证上传页面重构。'
    },
    {
      pattern: /^完成etc申办上传身份证页面UI?重构相关工作，补充页面流程与业务逻辑[。！？]?$/i,
      value: '完成ETC申办身份证上传页面重构。'
    },
    {
      pattern: /^etc申办上传行驶证页面UI重构[。！？]?$/i,
      value: '完成ETC申办行驶证上传页面重构。'
    },
    {
      pattern: /^完成etc申办上传行驶证页面UI?重构相关工作，补充页面流程与业务逻辑[。！？]?$/i,
      value: '完成ETC申办行驶证上传页面重构。'
    },
    {
      pattern: /^etc申办绑定银行账户页面UI重构[。！？]?$/i,
      value: '完成ETC申办银行账户绑定页面重构。'
    },
    {
      pattern: /^完成etc申办绑定银行账户页面UI?重构相关工作，补充页面流程与业务逻辑[。！？]?$/i,
      value: '完成ETC申办银行账户绑定页面重构。'
    },
    {
      pattern: /^etc申办收货地址页面UI重构[。！？]?$/i,
      value: '完成ETC申办收货地址页面重构。'
    },
    {
      pattern: /^etc申办设备申请页面UI重构[。！？]?$/i,
      value: '完成ETC申办设备申请页面重构。'
    },
    {
      pattern: /^开票功能按业主要求调整[。！？]?$/,
      value: '按业主要求调整开票功能。'
    },
    {
      pattern: /^完成开票功能按业主要求调整相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '按业主要求调整开票功能。'
    },
    {
      pattern: /^etc服务状态名单详情[。！？]?$/i,
      value: '完善ETC服务状态名单详情页面。'
    },
    {
      pattern: /^完成etc服务状态名单详情相关工作，补充页面流程与业务逻辑[。！？]?$/i,
      value: '完善ETC服务状态名单详情页面。'
    },
    {
      pattern: /^开票页面，抬头管理页面模糊查询公司名称[。！？]?$/,
      value: '完善开票页和抬头管理页公司名称模糊查询。'
    },
    {
      pattern: /^发票服务并帮助中心、开票指南链接网页开发，web-view嵌套[。！？]?$/i,
      value: '开发发票服务、帮助中心和开票指南网页，完成web-view嵌套。'
    },
    {
      pattern: /^发票服务页面文字、文字布局样式修改[。！？]?$/,
      value: '调整发票服务页面文案和文字布局样式。'
    },
    {
      pattern: /^发票服务公司名模糊查询功能，样式交互重构[。！？]?$/,
      value: '重构发票服务公司名模糊查询功能和交互样式。'
    },
    {
      pattern: /^完成发票服务公司名模糊查询功能，样式交互页面重构，调整页面结构与交互逻辑[。！？]?$/,
      value: '重构发票服务公司名模糊查询功能和交互样式。'
    },
    {
      pattern: /^开发发票服务、帮助中心和开票指南网页，完成web-view嵌套[。！？]?$/i,
      value: '开发发票服务、帮助中心和开票指南网页，完成web-view嵌套。'
    },
    {
      pattern: /^修复查看发票，在体验版无法正常预览[。！？]?$/,
      value: '修复体验版查看发票无法正常预览问题。'
    },
    {
      pattern: /^完成卡签补办接入数字存证相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '接入卡签补办数字存证，补充页面流程与业务逻辑。'
    },
    {
      pattern: /^完成开票列表，显示未开票之外的数据相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '调整开票列表数据展示，支持查看未开票之外的数据。'
    },
    {
      pattern: /^完成解除车牌占用数字存证接入相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '接入解除车牌占用数字存证，补充业务流程。'
    },
    {
      pattern: /^完成解除车牌占用数字存证相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '完善解除车牌占用数字存证流程。'
    },
    {
      pattern: /^完成挂失数字存证接入相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '接入挂失数字存证，补充业务流程。'
    },
    {
      pattern: /^完成etc激活数字存证相关工作，补充页面流程与业务逻辑[。！？]?$/i,
      value: '接入ETC激活数字存证，补充业务流程。'
    },
    {
      pattern: /^完成发票服务提出优化调整相关工作，补充页面流程与业务逻辑[。！？]?$/,
      value: '根据反馈优化发票服务提交页面，调整提交流程和交互细节。'
    },
    {
      pattern: /^发票服务提出优化调整[。！？]?$/,
      value: '根据反馈优化发票服务提交页面，调整提交流程和交互细节。'
    },
    {
      pattern: /^测试app端认证结束后跳转失败问题[。！？]?$/i,
      value: '测试APP端认证结束后跳转失败问题。'
    },
    {
      pattern: /^测试etc申办流程中，绑定银行卡、收货地址、设备申请页面[。！？]?$/i,
      value: '测试ETC申办流程，覆盖银行卡、收货地址和设备申请页面。'
    }
  ];
  for (const rule of invoiceDigitalRules) {
    if (rule.pattern.test(result)) return rule.value;
  }
  const prototypeRewriteRules = [
    {
      pattern: /^制作服务区包间、套餐预订页面原型设计，梳理预订流程与交互逻辑[。！？]?$/,
      value: '完成服务区包间及套餐预订页面原型，明确预订流程和关键交互逻辑。'
    },
    {
      pattern: /^制作民宿公寓展示原型，呈现房型、配套及入住相关信息板块[。！？]?$/,
      value: '完成民宿公寓展示原型，明确房型、配套和入住信息结构。'
    },
    {
      pattern: /^制作营地介绍原型，展示场地风貌、游玩项目与服务配套内容[。！？]?$/,
      value: '完成营地介绍原型，梳理场地风貌、游玩项目和服务配套。'
    },
    {
      pattern: /^制作服务区场地介绍原型，划分场地类型，明晰场地相关参数信息[。！？]?$/,
      value: '完成服务区场地介绍原型，划分场地类型并明确参数信息。'
    },
    {
      pattern: /^制作套餐维护后台原型搭建，规划套餐编辑、上架、管理操作界面[。！？]?$/,
      value: '完成套餐维护后台原型，规划套餐编辑、上架和管理操作界面。'
    }
  ];
  for (const rule of prototypeRewriteRules) {
    if (rule.pattern.test(result)) return rule.value;
  }

  const webOnlineRules = [
    {
      pattern: /^web线上优化，高速路况地图默认缩放等级调整到县级[。！？]?$/i,
      value: '调整高速路况地图默认缩放等级至县级。'
    },
    {
      pattern: /^web线上优化，高速路况图层默认显示事件和路况[。！？]?$/i,
      value: '优化高速路况图层默认显示规则。'
    },
    {
      pattern: /^web线上优化，高速路况事件详情弹窗，详情内容字体颜色调整[。！？]?$/i,
      value: '调整高速路况事件详情弹窗字体颜色。'
    }
  ];
  for (const rule of webOnlineRules) {
    if (rule.pattern.test(result)) return rule.value;
  }

  const uiRewriteRules = [
    { pattern: /^欠费补缴UI重构：?完成欠费补缴页面的UI[。！？]?$/, value: '完成欠费补缴页面重构，优化页面展示。' },
    { pattern: /^完成欠费补缴页面的UI[。！？]?$/, value: '完成欠费补缴页面重构，优化页面展示。' },
    { pattern: /^为他人代缴UI重构[。！？]?$/, value: '完成为他人代缴页面重构。' },
    { pattern: /^完成为他人代缴UI?重构相关工作，补充页面流程与业务逻辑[。！？]?$/, value: '完成为他人代缴页面重构。' },
    { pattern: /^账单查询UI重构[。！？]?$/, value: '完成账单查询页面重构。' },
    { pattern: /^完成账单查询UI?重构相关工作，补充页面流程与业务逻辑[。！？]?$/, value: '完成账单查询页面重构。' },
    { pattern: /^首页修改：?调整首页布局页面样式及模块展示逻辑[。！？]?$/, value: '调整首页布局样式和模块展示逻辑。' },
    { pattern: /^长者模式UI调整[。！？]?$/, value: '调整长者模式页面样式。' },
    { pattern: /^完成长者模式UI调整相关工作，补充页面流程与业务逻辑[。！？]?$/, value: '调整长者模式页面样式。' },
    { pattern: /^车辆管理UI页面重构[。！？]?$/, value: '完成车辆管理页面重构。' },
    { pattern: /^客户信息变更UI页面重构[。！？]?$/, value: '完成客户信息变更页面重构。' },
    { pattern: /^变更支付信息UI页面重构[。！？]?$/, value: '完成变更支付信息页面重构。' },
    { pattern: /^进度查询修改UI页面重构[。！？]?$/, value: '完成进度查询页面重构。' },
    { pattern: /^首页地图：?完成首页地图组件的50%开发（进行中）[。！？]?$/, value: '推进首页地图组件开发，完成约50%功能。' },
    { pattern: /^首页调整[。！？]?$/, value: '调整首页页面展示。' },
    { pattern: /^完成首页调整相关工作，补充页面流程与业务逻辑[。！？]?$/, value: '调整首页页面展示。' },
    { pattern: /^ETC网点详情调整[。！？]?$/i, value: '调整ETC网点详情页面展示。' }
    ,
    { pattern: /^完成ETC网点详情调整相关工作，补充页面流程与业务逻辑[。！？]?$/i, value: '调整ETC网点详情页面展示。' }
  ];
  for (const rule of uiRewriteRules) {
    if (rule.pattern.test(result)) return rule.value;
  }

  const uiGenericMatch = result.match(/^(.+?)UI(?:页面)?重构[：:]?完成(.+?)页面的UI[。！？]?$/);
  if (uiGenericMatch) {
    const object = uiGenericMatch[2].trim() || uiGenericMatch[1].trim();
    return `完成${object}页面重构，优化页面展示。`;
  }
  const uiPageMatch = result.match(/^(.{2,30}?)UI页面重构[。！？]?$/);
  if (uiPageMatch) {
    return `完成${uiPageMatch[1].trim()}页面重构。`;
  }
  const uiSimpleMatch = result.match(/^(.{2,30}?)UI重构[。！？]?$/);
  if (uiSimpleMatch) {
    return `完成${uiSimpleMatch[1].trim()}页面重构。`;
  }
  const prototypeReviewMatch = result.match(/^完成?(.+?原型)、原型评审会相关工作，补充页面流程与业务逻辑[。！？]?$/);
  if (prototypeReviewMatch) {
    return `完成${prototypeReviewMatch[1]}、原型评审会相关工作，补充页面流程与业务逻辑。`;
  }

  const vagueMatch = result.match(/^增强(.{2,40}?)(能力|体验|效果)[。！？]?$/);
  if (vagueMatch) {
    const object = vagueMatch[1]
      .replace(/相关$/, '')
      .replace(/维护$/, '维护功能')
      .trim();
    return `完善${object}，补充页面流程与业务逻辑。`;
  }

  return result;
}

function cleanPolishItem(text) {
  if (!text) return '';
  let result = stripNumberingPrefix(String(text));
  result = result.replace(/U调整/g, 'UI调整');
  result = result.replace(/通用[\s，、。；;:：]+Hook/g, '通用Hook');
  result = removeFluffAndSubjective(result);
  result = removeForbiddenWords(result);
  result = normalizePunctuation(result);
  result = result.replace(/重构了/g, '重构');
  result = result.replace(/统一修调整/g, '统一调整');
  result = result.replace(/修调整/g, '调整');
  result = result.replace(/，完成功能设计与代码实现/g, '');
  result = result.replace(/(，整理供应商信息与合作流程){2,}/g, '，整理供应商信息与合作流程');
  result = result.replace(/(不断|持续|进一步|积极|稳步|逐步|有序|全面|深入|大力|着力|加快|努力|全力)([\u4e00-\u9fa5])/g, '$2');
  result = result.replace(/^[，。、；：\s]+/, '').replace(/[，、；：\s]+$/g, '');
  result = repairVaguePolishSentence(result);
  result = ensureEndPeriod(result);
  result = fixPunctuationArtifacts(result);
  result = repairVaguePolishSentence(result);
  result = result.replace(/通用[\s，、。；;:：]+Hook/g, '通用Hook');
  return result && result !== '。' ? result : '';
}

function splitColonPolishItem(text) {
  const normalized = String(text || '').trim().replace(/U调整/g, 'UI调整');
  const match = normalized.match(/^([^：:]{2,24})[：:]\s*(.+)$/);
  if (!match) return null;

  const scope = match[1].trim();
  let body = match[2].trim();
  if (!body) return null;

  if (/附近优化/.test(scope) && /我的附近详情页/.test(body)) {
    return '优化我的附近详情页逻辑与UI。';
  }
  if (/Web首页|web首页|首页/.test(scope) && /消息弹窗/.test(body)) {
    body = body.replace(/^完成?/, '');
    return `完成${body}`;
  }
  if (/线上优化/.test(scope)) {
    return `优化${scope.replace(/优化$/, '')}线上问题，处理页面展示与交互细节。`;
  }
  if (!POLISH_ACTION_RE.test(body)) {
    if (/优化/.test(scope)) return `优化${body}`;
    if (/新增|创建/.test(scope)) return `完成${body}`;
    return `完成${scope}${body}`;
  }
  return body;
}

function splitCompoundPolishItem(text) {
  let source = stripNumberingPrefix(String(text || '').trim());
  if (!source) return [];
  source = source.replace(/U调整/g, 'UI调整');

  if (/ETC申办数字认证/.test(source) && /实名认证页面/.test(source) && /创建签约流程接口/.test(source)) {
    const parts = [];
    if (/实名认证页面/.test(source)) parts.push('接入ETC申办数字认证实名认证页面。');
    if (/创建签约流程接口/.test(source)) parts.push('接入ETC申办数字认证创建签约流程接口。');
    if (/电子签约页面/.test(source)) parts.push('接入ETC申办数字认证电子签约页面。');
    if (/本地模拟/.test(source)) parts.push('搭建ETC申办数字认证签约流程本地模拟。');
    if (/ETC服务接口联调/.test(source)) parts.push('完成ETC服务接口联调。');
    return parts;
  }

  const sentenceParts = source
    .split(/[。；;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const result = [];
  const boundaryRe = /^(Web首页|web首页|首页|附近优化|ETC|小程序|Web端|web端|管理后台|个人中心|供应链|收费政策|车辆绑定|绑定类型|他人手机号|本人手机号|实名认证页面|电子签约页面|创建签约流程接口)/;

  sentenceParts.forEach((part) => {
    if (/开发出行服务详情页/.test(part) && /ETC网点、加油站、收费站、充电站/.test(part)) {
      result.push(part);
      return;
    }
    const commaParts = part.split(/[，,]/).map((seg) => seg.trim()).filter(Boolean);
    const shouldSplitByComma = commaParts.length > 1 && commaParts.slice(1).some((seg) => boundaryRe.test(seg) || /^[^：:]{2,24}[：:]/.test(seg));
    const parts = shouldSplitByComma ? commaParts : [part];
    parts.forEach((seg) => {
      const colonResult = splitColonPolishItem(seg);
      result.push(colonResult || seg);
    });
  });

  return result;
}

function expandAmbiguousPolishItem(text) {
  const clean = String(text || '').replace(/[。！？\s]+$/g, '').trim();
  if (!clean) return '';

  const exactRules = [
    { pattern: /^完成?原型细节调整$/, value: '完成原型页面细节调整，补充交互逻辑与功能说明。' },
    { pattern: /^调整各前台页面视觉与交互规范$/, value: '统一调整各前台页面视觉与交互规范，保持页面风格一致。' },
    { pattern: /^供应链新增需求原型$/, value: '完成供应链新增需求原型设计，梳理页面流程与交互逻辑。' },
    { pattern: /^个人中心重构$/, value: '完成个人中心页面重构，调整页面结构与交互逻辑。' },
    { pattern: /^web线上优化$/i, value: '优化Web端线上问题，处理页面展示与交互细节。' },
    { pattern: /^小程序线上版本$/, value: '处理小程序线上版本问题，完善页面展示与交互细节。' }
  ];
  for (const rule of exactRules) {
    if (rule.pattern.test(clean)) return rule.value;
  }

  const prototypeReviewMatch = clean.match(/^(.+?原型)[，,、]\s*原型评审会$/);
  if (prototypeReviewMatch) {
    return `完成${prototypeReviewMatch[1]}、原型评审会相关工作，补充页面流程与业务逻辑。`;
  }

  if (/^[\u4e00-\u9fa5A-Za-z0-9（）()]+原型$/.test(clean) && !POLISH_ACTION_RE.test(clean)) {
    return `完成${clean}设计，梳理页面流程与交互逻辑。`;
  }
  if (/重构$/.test(clean) && !POLISH_ACTION_RE.test(clean)) {
    return `完成${clean.replace(/重构$/, '')}页面重构，调整页面结构与交互逻辑。`;
  }
  if (/线上优化$/i.test(clean) && !POLISH_ACTION_RE.test(clean)) {
    return `优化${clean.replace(/线上优化$/i, '')}线上问题，处理页面展示与交互细节。`;
  }
  if (clean.length < 16 && !POLISH_ACTION_RE.test(clean)) {
    return `完成${clean}相关工作，补充页面流程与业务逻辑。`;
  }
  return ensureEndPeriod(clean);
}

function mergeRelatedPolishItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const used = new Set();
  const result = [];
  let uiSummary = null;
  let policySummary = null;

  const uiGroupIndexes = [];
  source.forEach((item, idx) => {
    if (/(车辆绑定.*UI.*重构|绑定类型.*UI.*重构|他人手机号.*绑.*卡.*UI.*重构|本人手机号.*绑.*卡.*UI.*重构)/.test(item)) {
      uiGroupIndexes.push(idx);
    }
  });
  if (uiGroupIndexes.length >= 3) {
    uiGroupIndexes.forEach((idx) => used.add(idx));
    uiSummary = '完成车辆绑定与手机号绑卡相关页面UI重构，覆盖车辆绑定解绑、绑定类型、他人手机号绑卡和本人手机号绑卡页面。';
  }

  const policyIndexes = [];
  source.forEach((item, idx) => {
    if (!used.has(idx) && /收费政策/.test(item)) policyIndexes.push(idx);
  });
  if (policyIndexes.length >= 3) {
    policyIndexes.forEach((idx) => used.add(idx));
    policySummary = '梳理收费政策相关内容，合并处理政策配置、页面展示与说明维护。';
  }

  let emittedUi = false;
  let emittedPolicy = false;
  source.forEach((item, idx) => {
    if (uiSummary && uiGroupIndexes.includes(idx)) {
      if (!emittedUi) {
        result.push(uiSummary);
        emittedUi = true;
      }
      return;
    }
    if (policySummary && policyIndexes.includes(idx)) {
      if (!emittedPolicy) {
        result.push(policySummary);
        emittedPolicy = true;
      }
      return;
    }
    if (!used.has(idx)) result.push(item);
  });
  return result;
}

function splitAccidentallyMergedPolishItems(items) {
  const result = [];
  (items || []).forEach((item) => {
    let text = String(item || '').trim();
    const targetedSeparators = [
      /，(?=发票服务并帮助中心)/g,
      /，(?=发票服务页面文字)/g,
      /，(?=发票服务公司名模糊查询功能)/g,
      /，(?=完成发票服务公司名模糊查询功能)/g,
      /，(?=开发发票服务、帮助中心和开票指南网页)/g,
      /，(?=修复查看发票)/g,
      /，(?=测试app端认证结束后跳转失败问题)/gi,
      /，(?=测试etc申办流程)/gi,
      /，(?=对接智能客服)/g,
      /，(?=完成[^，。；]{2,40}数字存证(接入)?相关工作，补充页面流程与业务逻辑)/g,
      /，(?=完善[^，。；]{2,40}数字存证流程)/g,
      /，(?=完成开票列表，显示未开票之外的数据相关工作，补充页面流程与业务逻辑)/g,
      /，(?=完成发票服务提出优化调整相关工作，补充页面流程与业务逻辑)/g,
      /，(?=根据反馈优化发票服务提交页面)/g,
      /，(?=按业主要求调整开票功能)/g,
      /，(?=完成车辆管理、客户信息变更、支付信息变更和进度查询页面重构)/g,
      /，(?=完成[^，。；]{2,60}数字存证，补充业务流程)/g,
      /，(?=完成[^，。；]{2,60}相关工作，补充页面流程与业务逻辑)/g,
      /，(?=完成车辆绑定与手机号绑卡相关页面UI重构)/g,
      /，(?=完成个人中心页面重构)/g,
      /，(?=完成ETC服务接口联调)/g,
      /，(?=完成[^，。；]{2,24}原型、原型评审会相关工作，补充页面流程与业务逻辑)/g,
      /，(?=完成[^，。；]{2,24}原型设计，参与原型评审会)/g,
      /，(?=完成[^，。；]{2,50}原型，)/g,
      /，(?=完成[^，。；]{2,50}(设计|开发|重构|接入|联调|梳理|优化)，)/g,
      /，(?=制作[^，。；]{2,50}(原型|页面|后台|界面|模块))/g
    ];
    targetedSeparators.forEach((re) => {
      text = text.replace(re, '。|SPLIT|');
    });
    text.split('|SPLIT|').forEach((part) => {
      const clean = cleanPolishItem(part);
      if (clean) result.push(clean);
    });
  });
  return result;
}

function normalizeStructuredSubtopicItems(rawItems) {
  const normalized = [];
  (rawItems || []).forEach((raw) => {
    const text = String(raw || '').trim();
    if (!text || !/\n/.test(text) || !/^\s*\d+[.、]/m.test(text) || !/^\s*[①②③④⑤⑥]/m.test(text)) {
      normalized.push(raw);
      return;
    }

    const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    const blocks = [];
    let current = null;
    lines.forEach((line) => {
      const headingMatch = line.match(/^\s*\d+[.、]\s*(.+)$/);
      if (headingMatch) {
        if (current) blocks.push(current);
        current = { title: headingMatch[1].replace(/[；;。]+$/g, '').trim(), details: [] };
        return;
      }
      if (!current) {
        normalized.push(line);
        return;
      }
      const detail = line.replace(/^[①②③④⑤⑥]\s*/, '').replace(/[；;。]+$/g, '').trim();
      if (detail) current.details.push(detail);
    });
    if (current) blocks.push(current);

    if (blocks.length === 0) {
      normalized.push(raw);
      return;
    }

    blocks.forEach((block) => {
      const detailText = block.details.join('，');
      if (!detailText) {
        normalized.push(block.title);
        return;
      }
      normalized.push(`${block.title}：${detailText}`);
    });
  });
  return normalized;
}

function extractDigitalEvidenceName(item) {
  const text = String(item || '');
  const patterns = [
    /接入(.+?)数字存证/,
    /完善(.+?)数字存证流程/,
    /完成(.+?)数字存证相关工作/,
    /完成(.+?)数字存证接入相关工作/
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1].replace(/^ETC/i, 'ETC').trim();
    }
  }
  return '';
}

function mergeDigitalEvidenceItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const mergeIndexes = [];
  const names = [];
  source.forEach((item, idx) => {
    const name = extractDigitalEvidenceName(item);
    if (!name) return;
    if (/卡签补办/.test(name)) return;
    if (/解除车牌占用|挂失|ETC激活|解除挂起|变更手机号/.test(name)) {
      mergeIndexes.push(idx);
      if (!names.includes(name)) names.push(name);
    }
  });

  if (mergeIndexes.length < 2) return source;

  const displayNames = names.length > 3 ? `${names.slice(0, 3).join('、')}等` : names.join('、');
  const summary = `完成${displayNames}数字存证，补充业务流程。`;
  const result = [];
  let emitted = false;
  source.forEach((item, idx) => {
    if (mergeIndexes.includes(idx)) {
      if (!emitted) {
        result.push(summary);
        emitted = true;
      }
      return;
    }
    result.push(item);
  });
  return result;
}

function mergeEtcApplicationItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const authIndexes = [];
  const pageIndexes = [];

  source.forEach((item, idx) => {
    const text = String(item || '');
    if (/ETC申办数字认证/.test(text) && /(实名认证页面|创建签约流程接口|电子签约页面|签约流程本地模拟)/.test(text)) {
      authIndexes.push(idx);
      return;
    }
    if (/ETC申办/i.test(text) && /(选择类型|身份证上传|上传身份证|行驶证上传|上传行驶证|银行账户绑定|绑定银行账户|收货地址|设备申请)/.test(text) && /页面重构/.test(text)) {
      pageIndexes.push(idx);
    }
  });

  if (authIndexes.length < 2 && pageIndexes.length < 2) return source;

  const result = [];
  let emittedAuth = false;
  let emittedPages = false;
  source.forEach((item, idx) => {
    if (authIndexes.includes(idx)) {
      if (!emittedAuth) {
        result.push('接入ETC申办数字认证流程，覆盖实名认证、签约接口、电子签约和本地模拟。');
        emittedAuth = true;
      }
      return;
    }
    if (pageIndexes.includes(idx)) {
      if (!emittedPages) {
        const hasDevice = pageIndexes.some((pageIdx) => /收货地址|设备申请/.test(source[pageIdx]));
        result.push(hasDevice
          ? '完成ETC申办银行卡、收货地址和设备申请页面重构。'
          : '完成ETC申办选择类型、证件上传和银行账户绑定页面重构。');
        emittedPages = true;
      }
      return;
    }
    result.push(item);
  });
  return result;
}

function mergeWebOnlineOptimizationItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const roadIndexes = [];

  source.forEach((item, idx) => {
    const text = String(item || '');
    if (/高速路况/.test(text) && /(地图默认缩放|图层默认显示|事件详情弹窗|字体颜色)/.test(text)) {
      roadIndexes.push(idx);
    }
  });

  if (roadIndexes.length < 2) return source;

  const result = [];
  let emitted = false;
  source.forEach((item, idx) => {
    if (roadIndexes.includes(idx)) {
      if (!emitted) {
        result.push('优化高速路况地图缩放、图层显示和事件详情弹窗样式。');
        emitted = true;
      }
      return;
    }
    result.push(item);
  });
  return result;
}

function mergeSupplierChainPlanningItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const contractIndexes = [];
  const scoreIndexes = [];
  let energyWasMerged = false;

  source.forEach((item, idx) => {
    const text = String(item || '');
    if (/供应链合同模块/.test(text)) {
      contractIndexes.push(idx);
      if (/智慧能源后台页面调整/.test(text)) energyWasMerged = true;
    }
    if (/供应链评分模块/.test(text)) scoreIndexes.push(idx);
  });

  if (contractIndexes.length === 0 || scoreIndexes.length === 0) return source;

  const result = [];
  let emitted = false;
  source.forEach((item, idx) => {
    if (contractIndexes.includes(idx) || scoreIndexes.includes(idx)) {
      if (!emitted) {
        if (energyWasMerged) result.push('调整智慧能源后台页面。');
        result.push('推进供应链合同模块原型调整及开发进度追踪，整理供应链评分模块需求。');
        emitted = true;
      }
      return;
    }
    result.push(item);
  });
  return result;
}

function mergeUiRefactorFamilies(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const paymentIndexes = [];
  const accountIndexes = [];

  source.forEach((item, idx) => {
    const text = String(item || '');
    if (/欠费补缴|为他人代缴|账单查询/.test(text) && /页面重构/.test(text)) {
      paymentIndexes.push(idx);
      return;
    }
    if (/车辆管理|客户信息变更|变更支付信息|进度查询/.test(text) && /页面重构/.test(text)) {
      accountIndexes.push(idx);
    }
  });

  if (paymentIndexes.length < 2 && accountIndexes.length < 2) return source;

  const result = [];
  let emittedPayment = false;
  let emittedAccount = false;
  source.forEach((item, idx) => {
    if (paymentIndexes.includes(idx)) {
      if (!emittedPayment) {
        result.push('完成欠费补缴、为他人代缴和账单查询页面重构。');
        emittedPayment = true;
      }
      return;
    }
    if (accountIndexes.includes(idx)) {
      if (!emittedAccount) {
        result.push('完成车辆管理、客户信息变更、支付信息变更和进度查询页面重构。');
        emittedAccount = true;
      }
      return;
    }
    result.push(item);
  });
  return result;
}

function mergeOnlineVersionItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const indexes = [];
  let hasInvoice = false;
  let hasVehicle = false;

  source.forEach((item, idx) => {
    const text = String(item || '');
    if (/小程序线上版本问题/.test(text) || /合并(发票服务|车辆绑定解绑)/.test(text)) {
      indexes.push(idx);
      if (/发票服务/.test(text)) hasInvoice = true;
      if (/车辆绑定解绑/.test(text)) hasVehicle = true;
    }
  });

  if (indexes.length < 2 || (!hasInvoice && !hasVehicle)) return source;

  const targets = [];
  if (hasInvoice) targets.push('发票服务');
  if (hasVehicle) targets.push('车辆绑定解绑');
  const summary = `处理小程序线上版本问题，合并${targets.join('和')}相关功能。`;

  const result = [];
  let emitted = false;
  source.forEach((item, idx) => {
    if (indexes.includes(idx)) {
      if (!emitted) {
        result.push(summary);
        emitted = true;
      }
      return;
    }
    result.push(item);
  });
  return result;
}

function mergeHospitalityPrototypeItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  const multiIndexes = [];
  const bookingIndexes = [];
  const mobileIndexes = [];
  const mealIndexes = [];

  source.forEach((item, idx) => {
    const text = String(item || '');
    if (/民宿、营地、场地|多业态|前台交互原型|开发确认功能范围/.test(text)) {
      multiIndexes.push(idx);
      return;
    }
    if (/餐厅预约与套餐模块|预约、改约和取消|包间预约业务/.test(text)) {
      bookingIndexes.push(idx);
      return;
    }
    if (/商家移动端便携版包间预约后台原型|手机端快捷操作场景/.test(text)) {
      mobileIndexes.push(idx);
      return;
    }
    if (/套餐餐品管理|餐品分类后台原型|分类新增、编辑、下架、转移、复制/.test(text)) {
      mealIndexes.push(idx);
    }
  });

  if (multiIndexes.length < 2 && bookingIndexes.length < 2 && mobileIndexes.length === 0 && mealIndexes.length === 0) {
    return source;
  }

  const result = [];
  const emitted = { multi: false, booking: false, mobile: false, meal: false };
  source.forEach((item, idx) => {
    if (multiIndexes.includes(idx)) {
      if (!emitted.multi) {
        result.push('迭代民宿、营地、场地产品原型，调整前后台结构并与开发确认需求。');
        emitted.multi = true;
      }
      return;
    }
    if (bookingIndexes.includes(idx)) {
      if (!emitted.booking) {
        result.push('完成餐厅预约与套餐模块原型设计，理顺预约、改约和取消流程。');
        emitted.booking = true;
      }
      return;
    }
    if (mobileIndexes.includes(idx)) {
      if (!emitted.mobile) {
        result.push('新增商家移动端包间预约后台原型，适配手机端快捷确认场景。');
        emitted.mobile = true;
      }
      return;
    }
    if (mealIndexes.includes(idx)) {
      if (!emitted.meal) {
        result.push('完善套餐餐品管理及分类后台原型，覆盖录入、分类维护和上下架等功能。');
        emitted.meal = true;
      }
      return;
    }
    result.push(item);
  });
  return result;
}

function enforcePolishQualityGate(items) {
  let current = Array.isArray(items) ? items.slice() : [];

  for (let pass = 0; pass < 3; pass++) {
    const before = current.join('\n');
    current = splitAccidentallyMergedPolishItems(current)
      .map((item) => {
        let text = cleanPolishItem(item);
        text = text.replace(/(，补充页面流程与业务逻辑){2,}/g, '，补充页面流程与业务逻辑');
        return cleanPolishItem(text);
      })
      .filter(Boolean);
    if (current.join('\n') === before) break;
  }

  const result = [];
  current.forEach((item) => {
    const clean = cleanPolishItem(item);
    if (!clean) return;
    if (clean.length > 55) {
      const split = splitAccidentallyMergedPolishItems([clean]);
      if (split.length > 1) {
        split.forEach((part) => {
          const fixed = cleanPolishItem(part);
          if (fixed) result.push(fixed);
        });
        return;
      }
    }
    result.push(clean);
  });

  let merged = mergeEtcApplicationItems(result);
  merged = mergeWebOnlineOptimizationItems(merged);
  merged = mergeSupplierChainPlanningItems(merged);
  merged = mergeHospitalityPrototypeItems(merged);
  merged = mergeUiRefactorFamilies(merged);
  merged = mergeOnlineVersionItems(merged);
  merged = mergeDigitalEvidenceItems(merged).map((item) => cleanPolishItem(item)).filter(Boolean);

  const seen = new Set();
  return merged.filter((item) => {
    if (seen.has(item)) return false;
    seen.add(item);
    return true;
  });
}

function condenseLongPolishItems(items, mode) {
  const source = Array.isArray(items) ? items.filter(Boolean) : [];
  if (source.length < 6 && mode !== 'concise') return source;

  const groups = [
    {
      key: 'tollGate',
      keywords: ['卡口记录查询', '卡口汇总月报', '卡口记录汇总', '卡口数据汇总', '卡口'],
      summary: '新增卡口记录查询、卡口汇总月报和卡口记录汇总页面，完成相关接口路由与查询功能开发。'
    },
    {
      key: 'serviceArea',
      keywords: ['服务区查询时间', 'API配置', 'API 配置', '服务区查询模块', '服务区查询'],
      summary: '重构服务区查询时间页面与API配置，优化服务区查询模块结构。'
    },
    {
      key: 'rsu',
      keywords: ['RSU天线流量明细', 'RSU天线流量月报', 'RSU天线', '天线流量明细', '天线流量月报'],
      summary: '新增RSU天线流量明细查询与月报页面，完成明细查询和月报统计功能开发。'
    },
    {
      key: 'codeStyle',
      keywords: ['引号和逗号', '代码风格', '代码格式', '代码规范'],
      summary: '统一调整项目代码引号和逗号格式，规范部分代码风格。'
    },
    {
      key: 'energyVehicle',
      keywords: ['新能源车统计', '新能源车', '新能源'],
      summary: '新增新能源车统计页面及相关接口，完成新能源车统计功能开发。'
    },
    {
      key: 'vehicleRate',
      keywords: ['入口车型率', '车型率'],
      summary: '新增月度和日度入口车型率查询页面，完成入口车型率统计功能开发。'
    },
    {
      key: 'sectionFlow',
      keywords: ['断面汇总', '断面年度', '断面流量', '断面日均', '断面日流量', '断面'],
      summary: '新增断面流量相关统计页面，覆盖月度汇总、年度汇总、日均流量和排名查询。'
    },
    {
      key: 'recognition',
      keywords: ['车牌识别率', '识别率'],
      summary: '新增车牌识别率统计页面，完成识别率查询与统计功能开发。'
    },
    {
      key: 'cargoRatio',
      keywords: ['客货比'],
      summary: '新增客货比查询页面，完成客货比统计功能开发。'
    },
    {
      key: 'serviceRate',
      keywords: ['服务有效率'],
      summary: '新增服务有效率统计页面，完成服务有效率查询功能开发。'
    },
    {
      key: 'warning',
      keywords: ['历史预警'],
      summary: '新增历史预警信息页面，完成预警数据查询功能开发。'
    }
  ];

  const used = new Set();
  const matched = new Map();
  source.forEach((item, idx) => {
    for (const group of groups) {
      if (group.keywords.some((kw) => item.includes(kw))) {
        if (!matched.has(group.key)) matched.set(group.key, []);
        matched.get(group.key).push(idx);
        break;
      }
    }
  });

  groups.forEach((group) => {
    const indexes = matched.get(group.key) || [];
    if (indexes.length >= 2) {
      indexes.forEach((idx) => used.add(idx));
    }
  });

  if (used.size === 0) return source;

  const result = [];
  const emitted = new Set();
  source.forEach((item, idx) => {
    let owner = null;
    for (const group of groups) {
      const indexes = matched.get(group.key) || [];
      if (indexes.includes(idx) && indexes.length >= 2) {
        owner = group;
        break;
      }
    }
    if (owner) {
      if (!emitted.has(owner.key)) {
        result.push(owner.summary);
        emitted.add(owner.key);
      }
      return;
    }
    result.push(item);
  });

  return result.map((item) => cleanPolishItem(item)).filter(Boolean);
}

function removeProjectNameFromItems(items, projectNames) {
  return items.map((item) => {
    let cleaned = String(item || '').trim();
    projectNames.forEach((name) => {
      if (!name) return;
      const escaped = String(name).replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      cleaned = cleaned.replace(new RegExp(`^${escaped}[\\s,，、：:（(]*`, 'g'), '').trim();
      cleaned = cleaned.replace(new RegExp(`^(完成|修复|优化|开发|梳理|搭建|统一|接入|迭代|整合|补齐|完善|调整|补充|新增|处理)\\s*${escaped}\\s*(的|相关)?`, 'g'), '$1').trim();
    });
    return cleaned;
  });
}

function restoreDroppedCriticalItems(rawItems, items) {
  const rawText = (rawItems || []).map((item) => String(item || '')).join('\n');
  const result = Array.isArray(items) ? items.slice() : [];

  const ensureItem = (pattern, output) => {
    if (!pattern.test(rawText)) return;
    const object = output.replace(/^[完成调整优化修复规范处理]+/, '').replace(/[。！？]$/g, '');
    if (result.some((item) => item.includes(object) || item.includes(output.replace(/[。！？]$/g, '')))) return;
    result.unshift(output);
  };

  ensureItem(/智慧能源后台页面调整/, '调整智慧能源后台页面，完善页面展示与配置逻辑。');
  return result;
}

function finalizePolishItems(rawItems, mode, projectNames = new Set()) {
  const expandedSource = [];
  normalizeStructuredSubtopicItems(rawItems || []).forEach((item) => {
    splitCompoundPolishItem(item).forEach((part) => expandedSource.push(part));
  });

  let items = formatOutput(expandedSource, mode)
    .map((item) => expandAmbiguousPolishItem(item))
    .map((item) => cleanPolishItem(item))
    .filter(Boolean);

  items = removeProjectNameFromItems(items, projectNames);
  if (mode !== 'concise') {
    items = items.map((item) => cleanPolishItem(expandShortContent(item, mode))).filter(Boolean);
  }
  items = mergeRelatedPolishItems(items);
  items = mergeBrokenItems(items).map((item) => cleanPolishItem(item)).filter(Boolean);
  items = splitAccidentallyMergedPolishItems(items);
  items = condenseLongPolishItems(items, mode);
  items = enforcePolishQualityGate(items);
  items = restoreDroppedCriticalItems(rawItems, items);

  const seen = new Set();
  const deduped = [];
  items.forEach((item) => {
    if (!seen.has(item)) {
      seen.add(item);
      deduped.push(item);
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

function cloneJSON(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeProjectName(projectName) {
  let name = String(projectName || '未知项目').trim() || '未知项目';
  for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
    if (name.includes(keyword)) {
      name = standardName;
      break;
    }
  }
  return name;
}

function normalizePolishProject(project, idx = 0) {
  return {
    projectName: String(project?.projectName || '未知项目').trim() || '未知项目',
    items: Array.isArray(project?.items)
      ? project.items.map(item => String(item || '').trim()).filter(Boolean)
      : [],
    originalIndex: project?.originalIndex !== undefined && project?.originalIndex !== null
      ? project.originalIndex
      : idx
  };
}

function getAllPolishProjectNames(projects) {
  const names = new Set();
  projects.forEach((project) => {
    names.add(project.projectName);
    names.add(normalizeProjectName(project.projectName));
  });
  return names;
}

function getRelevantProjectNameRules(projectName) {
  const name = String(projectName || '');
  return Object.entries(PROJECT_NAME_STANDARD)
    .filter(([keyword, standardName]) => name.includes(keyword) || name.includes(standardName))
    .map(([keyword, standardName]) => `${keyword}->${standardName}`)
    .join('；');
}

function buildPolishMessagesForProject(project, mode) {
  const modeInstruction = mode === 'concise'
    ? '精简：合并同类事项，删除重复表述，保留结果。'
    : '拓写：短句补足对象、动作和结果；长句拆到约50字。';
  const nameRules = getRelevantProjectNameRules(project.projectName);
  const compactInput = {
    projectName: project.projectName,
    items: project.items
  };

  const prompt = [
    '将单个项目的周报记录整理为项目经理口吻的正式周报。',
    `模式：${modeInstruction}`,
    '硬规则：',
    '1. 不照抄原文；同类事项先合并，再输出。',
    '2. 每条只说一个清晰结果；不要没头没尾。',
    '3. 单句约50字，过长要拆，过碎要合。',
    '4. 不破词、不破句，不造业务名，不丢关键对象。',
    '5. 条目以完成/新增/优化/修复/调整/梳理/接入等动词开头。',
    '6. items里不要编号，不要重复项目名。',
    nameRules ? `项目命名：${nameRules}` : '',
    `输入JSON：${JSON.stringify(compactInput)}`,
    '只返回JSON：{"projectName":"","items":[""]}'
  ].filter(Boolean).join('\n');

  return [
    { role: 'system', content: '你是中文周报润色助手。只返回合法JSON，不输出解释。' },
    { role: 'user', content: prompt }
  ];
}

function getPolishCacheKey(project, mode) {
  const payload = {
    version: AI_POLISH_PROMPT_VERSION,
    model: AI_POLISH_MODEL,
    mode,
    projectName: project.projectName,
    items: project.items
  };
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function getPolishCache(key) {
  const hit = polishCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.createdAt > AI_POLISH_CACHE_TTL_MS) {
    polishCache.delete(key);
    return null;
  }
  return cloneJSON(hit.value);
}

function setPolishCache(key, value) {
  if (AI_POLISH_CACHE_TTL_MS <= 0 || AI_POLISH_CACHE_MAX <= 0) return;
  while (polishCache.size >= AI_POLISH_CACHE_MAX) {
    const oldestKey = polishCache.keys().next().value;
    if (!oldestKey) break;
    polishCache.delete(oldestKey);
  }
  polishCache.set(key, { createdAt: Date.now(), value: cloneJSON(value) });
}

function buildPolishProjectFallback(project, autoMode) {
  const fallback = buildFallbackOutput({ projects: [project] }, autoMode);
  const fallbackProject = fallback.projects?.[0] || {
    projectName: project.projectName,
    originalIndex: project.originalIndex,
    items: project.items
  };
  return {
    projectName: normalizeProjectName(fallbackProject.projectName || project.projectName),
    items: Array.isArray(fallbackProject.items) ? fallbackProject.items : [],
    originalIndex: project.originalIndex,
    source: 'local_fallback'
  };
}

function parsePolishProject(raw, inputProject, autoMode, allProjectNames) {
  let parsed = null;
  const jsonText = extractJSON(raw);
  if (jsonText) {
    try { parsed = JSON.parse(jsonText); } catch (e) { parsed = null; }
  }
  if (!parsed && typeof raw === 'string') {
    try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
  }
  if (parsed?.projects && Array.isArray(parsed.projects)) {
    parsed = parsed.projects[0];
  }
  if (!parsed || !Array.isArray(parsed.items)) {
    throw new Error('LLM润色返回格式异常');
  }

  const projectName = normalizeProjectName(parsed.projectName || inputProject.projectName);
  let items = finalizePolishItems(parsed.items, autoMode, allProjectNames);
  items = restoreDroppedCriticalItems(inputProject.items, items);
  return {
    projectName,
    items,
    originalIndex: inputProject.originalIndex
  };
}

async function polishSingleProject(project, autoMode, allProjectNames, options = {}) {
  const cacheKey = getPolishCacheKey(project, autoMode);
  const cached = getPolishCache(cacheKey);
  if (cached) {
    logAIEvent('polish_cache_hit', {
      project: project.projectName,
      items: project.items.length
    });
    return { ...cached, source: 'cache' };
  }

  const messages = buildPolishMessagesForProject(project, autoMode);
  try {
    const raw = await callAI(messages, 0, AI_POLISH_TIMEOUT_MS, AI_POLISH_MODEL);
    const result = parsePolishProject(raw, project, autoMode, allProjectNames);
    setPolishCache(cacheKey, result);
    return { ...result, source: 'llm' };
  } catch (e) {
    logAIEvent('polish_project_fallback', {
      project: project.projectName,
      mode: autoMode,
      error: e.message || e
    });
    return buildPolishProjectFallback(project, autoMode);
  }
}

async function runWithConcurrency(tasks, limit) {
  const results = new Array(tasks.length);
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const current = cursor++;
      results[current] = await tasks[current]();
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, tasks.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

function buildPolishResult(projectResults) {
  const projects = projectResults
    .filter(Boolean)
    .sort((a, b) => Number(a.originalIndex || 0) - Number(b.originalIndex || 0))
    .map(({ source, ...project }) => project);
  const cacheCount = projectResults.filter(project => project?.source === 'cache').length;
  const fallbackCount = projectResults.filter(project => project?.source === 'local_fallback').length;
  let source = 'llm';
  if (fallbackCount === projectResults.length) {
    source = 'local_fallback';
  } else if (cacheCount === projectResults.length) {
    source = 'cache';
  } else if (fallbackCount > 0 && cacheCount > 0) {
    source = 'llm_cache_fallback';
  } else if (fallbackCount > 0) {
    source = 'llm_fallback';
  } else if (cacheCount > 0) {
    source = 'llm_cache';
  }
  return {
    projects,
    source,
    model: AI_POLISH_MODEL,
    cacheCount,
    fallbackCount
  };
}

async function polishWeeklyReport(reportData, mode = null) {
  const autoMode = mode || analyzeContent(reportData);
  const projects = (reportData.projects || [])
    .map((project, idx) => normalizePolishProject(project, idx))
    .filter(project => project.items.length > 0);

  if (projects.length === 0) {
    throw new Error('没有可润色的周报内容');
  }

  const allProjectNames = getAllPolishProjectNames(projects);
  const tasks = projects.map(project => async () => {
    try {
      return await polishSingleProject(project, autoMode, allProjectNames, { stream: false });
    } catch (e) {
      logAIEvent('polish_project_failed', {
        project: project.projectName,
        mode: autoMode,
        error: e.message || e
      });
      throw new Error(`项目「${project.projectName}」润色失败，请稍后重试`);
    }
  });

  const projectResults = await runWithConcurrency(tasks, AI_POLISH_CONCURRENCY);
  return buildPolishResult(projectResults);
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
  if (/原型、原型评审会相关工作，补充页面流程与业务逻辑/.test(cleaned) || /原型设计，参与原型评审会/.test(cleaned)) {
    return ensureEndPeriod(cleaned);
  }
  if (/供应商/.test(cleaned) && /(列表|页面|字段|状态|筛选|附件|品牌|合作信息|档案|合同|谈判|合作意向)/.test(cleaned)) {
    return ensureEndPeriod(cleaned);
  }
  if (/(原型设计，梳理页面流程|页面重构，调整页面结构|视觉与交互规范，保持页面风格|页面细节调整，补充交互逻辑)/.test(cleaned)) {
    return ensureEndPeriod(cleaned);
  }

  for (const template of expansionTemplates) {
    if (template.pattern.test(cleaned)) {
      return cleaned + template.suffix;
    }
  }

  if (text.length < 20) {
    if (/(页面|接口|UI|Web|小程序|体积|联调|模拟|弹窗|详情页|实名认证|电子签约|签约流程)/i.test(cleaned)) {
      return ensureEndPeriod(cleaned);
    }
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
    const projectNames = new Set([p.projectName, p.name]);
    if (p.projectName) {
      for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
        if (p.projectName.includes(keyword)) projectNames.add(standardName);
      }
    }
    const cleanedItems = finalizePolishItems(rawItems, mode, projectNames)
      .map(item => cleanSingle(item))
      .filter(item => item && item.trim() && item !== '。');
    const seen = new Set();
    const deduped = [];
    cleanedItems.forEach((it) => {
      if (!seen.has(it)) { seen.add(it); deduped.push(it); }
    });
    let finalItems = deduped;
    if (mode === 'concise') {
      finalItems = conciseByTheme(deduped);
    }
    // 拓写模式下：对过于简短的内容进行适当扩展
    if (mode !== 'concise') {
      finalItems = finalItems.map(item => expandShortContent(item, mode));
    }
    finalItems = finalizePolishItems(finalItems, mode, projectNames);
    finalItems = restoreDroppedCriticalItems(rawItems, finalItems);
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
  const currentText = summaryData && typeof summaryData.currentText === 'string'
    ? summaryData.currentText.trim()
    : '';
  if (currentText) {
    return {
      checkReport: '已按当前编辑器内容统一排版、编号、标点与用词。',
      standardizedText: standardizeCurrentEditorText(currentText)
    };
  }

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

function isEditorChromeLine(line) {
  const text = String(line || '').trim();
  if (!text) return true;
  if (/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+$/u.test(text)) return true;
  if (/^Copyright\s*©/i.test(text)) return true;
  if (/^\d+\s*\/\s*\d+\s*人已提交$/.test(text)) return true;
  if (/^项目工作周报[（(].*[）)]$/.test(text)) return true;
  if (/^(logo|周报管理系统|xHui Studio|我的周报|写周报|项目管理|我的|团队管理|周报汇总|报表分析|工作周：|提交情况：|AI 工具栏：|AI工具栏：|周报标题：|请选择|查看详情)$/.test(text)) return true;
  // 页面顶部登录用户名通常会以孤立短行混入编辑器内容。
  if (/^[\u4e00-\u9fa5]{2,3}$/.test(text) && !/(端|部|组|版|项目|系统|平台|产品|设计|商城|管理|后台|小程序|Web|Android|iOS)/i.test(text)) return true;
  return false;
}

function isFileArtifactLine(line) {
  const text = String(line || '').trim();
  if (!text) return true;
  if (/\.(zip|rar|7z|png|jpe?g|gif|svg|webp|psd|sketch|fig|apk|ipa|xlsx?|docx?|pdf)\b/i.test(text)) return true;
  if (/^(交付|附件|文件|压缩包|切图包|资源包).*(版|包|文件)[。.]?$/.test(text)) return true;
  return false;
}

function normalizeStandardizeTitle(text) {
  let title = stripNumberingPrefix(text)
    .replace(/[【】]/g, '')
    .replace(/[。！？；;,.，、\s]+$/g, '')
    .trim();
  title = title
    .replace(/^小序（数转版）$/, '小程序（数转版）')
    .replace(/^小序$/, '小程序');
  for (const [keyword, standardName] of Object.entries(PROJECT_NAME_STANDARD)) {
    if (title.includes(keyword)) return standardName;
  }
  return title;
}

function normalizeStandardizeItem(text) {
  let content = stripNumberingPrefix(text);
  content = content
    .replace(/[。！？]\s*\/+$/g, '。')
    .replace(/\/+$/g, '')
    .replace(/完成首页模块优化与迭代相关工作，?\s*补充页面流程与业务逻辑，?/g, '优化首页模块，')
    .replace(/完成详情页UI重构专项相关工作，?\s*补充页面流程与业务逻辑/g, '完成详情页UI重构')
    .replace(/完成路径规划沿途查询改为多选相关工作，?\s*补充页面流程与业务逻辑/g, '调整路径规划沿途查询为多选')
    .replace(/完成高速路况列表去掉相关工作，?\s*补充页面流程与业务逻辑，?\s*高速路况删除/g, '删除高速路况')
    .replace(/完成高速路况天气图例改为浅色相关工作，?\s*补充页面流程与业务逻辑，?/g, '调整高速路况天气图例为浅色，')
    .replace(/完成高速路况图层中去掉“封闭”图层/g, '移除高速路况“封闭”图层')
    .replace(/完成高速路况地图默认打开天气图层相关工作，?\s*补充页面流程与业务逻辑，?/g, '默认打开高速路况天气图层，')
    .replace(/完成点击气泡点弹框展示相关工作，?\s*补充页面流程与业务逻辑，?/g, '完善气泡点弹框展示，')
    .replace(/完成地图可下拉全屏相关工作，?\s*补充页面流程与业务逻辑，?/g, '支持地图下拉全屏，')
    .replace(/完成配合各版本测试相关工作，?\s*补充页面流程与业务逻辑，?/g, '配合各版本测试，')
    .replace(/完成展示，提升谈判记录链路完整性相关工作，?\s*补充页面流程与业务逻辑，?/g, '完善谈判记录链路，')
    .replace(/提升谈判资料展示准确性与稳定性相关工作，?\s*补充页面流程与业务逻辑/g, '提升谈判资料展示准确性与稳定性')
    .replace(/相关工作，?\s*补充页面流程与业务逻辑/g, '')
    .replace(/补充页面流程与业务逻辑/g, '')
    .replace(/完成首页整体UI的优化工作，?提升页面的视觉体验/g, '优化首页整体UI')
    .replace(/完成政策页面重构根据/g, '根据')
    .replace(/路径规划规划的所有路径/g, '路径规划所有路径')
    .replace(/高速路况中的事件列表/g, '高速路况事件列表')
    .replace(/单校验/g, '表单校验');
  content = normalizeContentLine(content);
  content = fixPunctuationArtifacts(content);
  content = cleanPolishItem(content);
  content = content
    .replace(/完成完成/g, '完成')
    .replace(/完成详情页页面重构/g, '完成详情页UI重构')
    .replace(/事件列表高速路况事件列表/g, '高速路况事件列表')
    .replace(/表表单/g, '表单');
  return content;
}

function finalCleanStandardizedItem(text) {
  return String(text || '')
    .replace(/完成完成/g, '完成')
    .replace(/完成详情页页面重构/g, '完成详情页UI重构')
    .replace(/事件列表高速路况事件列表/g, '高速路况事件列表')
    .replace(/表表单/g, '表单')
    .trim();
}

function standardizeCurrentEditorText(currentText) {
  const rawLines = String(currentText || '').split('\n');
  const projects = [];
  let currentProject = null;
  let currentCategory = null;

  const ensureProject = () => {
    if (!currentProject) {
      currentProject = { name: '一站式项目', categories: [] };
      projects.push(currentProject);
    }
    return currentProject;
  };

  const ensureCategory = () => {
    ensureProject();
    if (!currentCategory) {
      currentCategory = { name: '内容', items: [] };
      currentProject.categories.push(currentCategory);
    }
    return currentCategory;
  };

  const pushProject = (name) => {
    const title = normalizeStandardizeTitle(name);
    if (!title) return;
    currentProject = { name: title, categories: [] };
    projects.push(currentProject);
    currentCategory = null;
  };

  const pushCategory = (name) => {
    const title = normalizeStandardizeTitle(name);
    if (!title) return;
    ensureProject();
    currentCategory = { name: title, items: [] };
    currentProject.categories.push(currentCategory);
  };

  const shouldJoinPrevious = (raw, text, normalized, hasNumber) => {
    if (hasNumber) return false;
    if (!currentCategory || currentCategory.items.length === 0) return false;
    const previous = currentCategory.items[currentCategory.items.length - 1] || '';
    if (/[，、；：,;:]$/.test(previous)) return true;
    if (/^(补充|并|同时|以及|覆盖|统一上传|完成首页整体|提升页面|修正原有|根据|优化|减少|支持)/.test(text)) return true;
    if (!/^(完成|新增|优化|完善|修复|统一|实现|调整|更新|补充|修改|增强|梳理|搭建|接入|迭代|整合|补齐|打通|上线|发布|识别|统计|汇总|迁移|删除|替换|重构|支持|提供|引入|解决|处理|兼容|适配|提升|改进|配合|推进|开发|默认|移除)/.test(normalized)) {
      return raw.length - raw.trimStart().length > 0;
    }
    return false;
  };

  const pushItem = (raw, text, hasNumber = false) => {
    if (isFileArtifactLine(text)) return;
    const item = normalizeStandardizeItem(text);
    if (!item || isGarbageLine(item) || isFileArtifactLine(item)) return;
    const category = ensureCategory();
    if (shouldJoinPrevious(raw, text, item, hasNumber)) {
      const idx = category.items.length - 1;
      const joined = normalizeStandardizeItem(category.items[idx].replace(/[。！？]$/g, '') + '，' + stripNumberingPrefix(text));
      if (joined) category.items[idx] = joined;
      return;
    }
    category.items.push(item);
  };

  rawLines.forEach((rawLine) => {
    const raw = String(rawLine || '');
    let trimmed = raw.trim();
    if (!trimmed) return;
    trimmed = trimmed
      .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!trimmed || isEditorChromeLine(trimmed) || isGarbageLine(trimmed)) return;

    const indentLen = raw.length - raw.trimStart().length;
    const hasNumber = /^\d+\s*[.、．,，:：;；\s]/.test(trimmed);
    const noNumber = stripNumberingPrefix(trimmed);
    const titleCandidate = normalizeStandardizeTitle(noNumber);
    const actionLike = /^(完成|新增|优化|完善|修复|统一|实现|调整|更新|补充|修改|增强|梳理|搭建|接入|迭代|整合|补齐|打通|上线|发布|识别|统计|汇总|迁移|删除|替换|重构|支持|提供|引入|解决|处理|兼容|适配|提升|改进|配合|推进|开发|默认|移除)/.test(noNumber);
    const hasSentenceEnd = /[。！？]$/.test(trimmed);
    const titleLike = !hasNumber && !actionLike && !hasSentenceEnd && isTitleLikeLine(titleCandidate);

    if (titleLike && /项目$|系统$|平台$/.test(titleCandidate) && indentLen < 2) {
      pushProject(titleCandidate);
      return;
    }

    if (titleLike && titleCandidate.length <= 30 && !/[，,。；;]/.test(titleCandidate)) {
      pushCategory(titleCandidate);
      return;
    }

    pushItem(raw, trimmed, hasNumber);
  });

  const lines = [];
  projects.forEach((project) => {
    const categories = project.categories
      .map((category) => ({
        name: category.name,
        items: enforcePolishQualityGate(category.items.map((item) => normalizeStandardizeItem(item)).filter(Boolean))
          .map((item) => finalCleanStandardizedItem(item))
          .filter(Boolean)
      }))
      .filter((category) => category.items.length > 0);
    if (categories.length === 0) return;
    if (lines.length) lines.push('');
    lines.push(project.name);
    lines.push('');
    categories.forEach((category) => {
      lines.push('  ' + category.name);
      category.items.forEach((item, index) => {
        lines.push('    ' + (index + 1) + '. ' + item);
      });
      lines.push('');
    });
  });

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function parseStructuredSummaryText(text) {
  const normalized = standardizeCurrentEditorText(text);
  const projects = [];
  let currentProject = null;
  let currentCategory = null;

  const ensureProject = () => {
    if (!currentProject) {
      currentProject = { name: '一站式项目', categories: [] };
      projects.push(currentProject);
    }
    return currentProject;
  };

  const ensureCategory = () => {
    ensureProject();
    if (!currentCategory) {
      currentCategory = { name: '内容', items: [] };
      currentProject.categories.push(currentCategory);
    }
    return currentCategory;
  };

  String(normalized || '').split('\n').forEach((line) => {
    const raw = String(line || '');
    const trimmed = raw.trim();
    if (!trimmed) return;
    const indent = raw.length - raw.trimStart().length;
    if (indent === 0) {
      currentProject = { name: normalizeStandardizeTitle(trimmed), categories: [] };
      projects.push(currentProject);
      currentCategory = null;
      return;
    }
    if (indent <= 2 && !/^\d+\.\s/.test(trimmed)) {
      ensureProject();
      currentCategory = { name: normalizeStandardizeTitle(trimmed), items: [] };
      currentProject.categories.push(currentCategory);
      return;
    }
    const item = normalizeStandardizeItem(trimmed);
    if (item) ensureCategory().items.push(item);
  });

  return projects
    .map((project) => ({
      name: project.name,
      categories: project.categories
        .map((category) => ({
          name: category.name,
          items: category.items.filter(Boolean)
        }))
        .filter((category) => category.items.length > 0)
    }))
    .filter((project) => project.categories.length > 0);
}

function extractSummaryObject(item) {
  let text = stripNumberingPrefix(item)
    .replace(/[。！？]+$/g, '')
    .replace(/^(完成|调整|优化|重构|开发|梳理|接入|修复|完善|新增|测试|支持|配合)/, '')
    .trim();
  text = text
    .replace(/相关页面?/g, '')
    .replace(/相关工作/g, '')
    .replace(/功能(调整|优化|开发).*$/g, '')
    .replace(/样式(优化|调整).*$/g, '')
    .replace(/页面(重构|调整|优化|展示|样式|UI|ui).*$/i, '')
    .replace(/页(重构|调整|优化|展示|样式|UI|ui).*$/i, '')
    .replace(/原型(设计|调整|梳理).*$/, '')
    .replace(/需求(原型|设计|梳理).*$/, '需求')
    .replace(/流程与业务逻辑.*$/, '')
    .replace(/，.*$/, '')
    .replace(/\s+/g, '');
  return text
    .replace(/详情$/, '详情页')
    .replace(/等$/g, '')
    .replace(/[。！？；;，,、：:]+$/g, '')
    .trim();
}

function uniqueShortNames(names) {
  const result = [];
  const seen = new Set();
  names.forEach((name) => {
    String(name || '')
      .split(/[、，,]|和/g)
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((part) => {
        const clean = part.replace(/等$/g, '').trim();
        if (!clean || clean.length > 24 || seen.has(clean)) return;
        seen.add(clean);
        result.push(clean);
      });
  });
  return result;
}

function joinChineseList(items) {
  const list = uniqueShortNames(items);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return list[0] + '和' + list[1];
  return list.slice(0, -1).join('、') + '和' + list[list.length - 1];
}

function isIndependentSummaryItem(item) {
  const text = String(item || '');
  return /(测试|联调|修复|发布|部署|上线|故障|失败|问题|bug|Bug|BUG|接口|进行中|50%|申办流程中|绑定银行卡|收货地址|设备申请|首页地图功能开发)/.test(text);
}

function normalizeCollapseItem(item) {
  let text = normalizeStandardizeItem(item);
  text = text
    .replace(/^完成首页地图[。！？]?$/, '完成首页地图功能开发。')
    .replace(/^完成([^，。！？]{2,18})(调整|优化)[。！？]?$/, '完成$1功能$2。')
    .replace(/^我的附近-?各个列表页、详情页样式优化，业务调整[。！？]?$/, '优化我的附近列表页与详情页样式，调整相关业务逻辑。');
  return normalizeStandardizeItem(text);
}

function getCollapseCluster(item) {
  const text = String(item || '');
  if (isIndependentSummaryItem(text)) return '';
  if (/(车辆绑定|车辆解绑|绑定类型|手机号绑卡|手机号码绑卡|绑卡|解绑银行卡|绑定银行卡)/.test(text)) return 'binding';
  if (/(发票|开票|票据|卡签补办|解除车牌占用|挂失|ETC激活|数字存证|存证)/i.test(text)) return 'invoiceEtc';
  if (/(原型|需求|交互逻辑|页面流程|蓝湖|产品设计)/.test(text)) return 'prototype';
  if (/(我的附近|用户引导|公告栏|个人中心|收藏|路况资讯|列表页|详情页).*(页面|页|功能|调整|优化|样式|展示|业务)/.test(text)) return 'page';
  if (/(页面重构|页面调整|页面优化|页面展示|UI重构|ui重构|模块展示|布局页面|页面样式)/i.test(text)) return 'page';
  return '';
}

function makeCollapsedItem(cluster, items) {
  const objects = uniqueShortNames(items.map(extractSummaryObject));
  const objectText = joinChineseList(objects);
  if (!objectText) return items[0];

  if (cluster === 'binding') {
    return `完成${objectText}相关页面重构，优化页面展示与操作流程。`;
  }
  if (cluster === 'invoiceEtc') {
    return `完成${objectText}相关流程与页面调整，补充业务逻辑。`;
  }
  if (cluster === 'prototype') {
    return `完成${objectText}相关原型设计与流程梳理，补充页面交互逻辑。`;
  }
  if (cluster === 'page') {
    return `完成${objectText}等功能页面调整与展示优化，补充页面流程与业务逻辑。`;
  }
  return items[0];
}

function collapseCategoryItems(items) {
  const output = [];
  const groups = new Map();

  items.forEach((raw) => {
    const item = normalizeCollapseItem(raw);
    if (!item) return;
    const cluster = getCollapseCluster(item);
    if (!cluster) {
      output.push({ type: 'item', value: item });
      return;
    }
    if (!groups.has(cluster)) {
      groups.set(cluster, []);
      output.push({ type: 'group', value: cluster });
    }
    groups.get(cluster).push(item);
  });

  return output
    .map((entry) => {
      if (entry.type === 'item') return entry.value;
      const groupItems = groups.get(entry.value) || [];
      if (groupItems.length < 2) return groupItems[0] || '';
      return makeCollapsedItem(entry.value, groupItems);
    })
    .filter(Boolean)
    .map((item) => finalCleanStandardizedItem(normalizeStandardizeItem(item)));
}

function renderStructuredSummary(projects) {
  const lines = [];
  projects.forEach((project) => {
    const categories = (project.categories || []).filter((category) => category.items && category.items.length > 0);
    if (categories.length === 0) return;
    if (lines.length) lines.push('');
    lines.push(project.name);
    lines.push('');
    categories.forEach((category) => {
      lines.push('  ' + category.name);
      category.items.forEach((item, index) => {
        lines.push('    ' + (index + 1) + '. ' + item);
      });
      lines.push('');
    });
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function localCollapseSummary(content) {
  const projects = parseStructuredSummaryText(content);
  if (projects.length === 0) return String(content || '').trim();
  const collapsed = projects.map((project) => ({
    name: project.name,
    categories: project.categories.map((category) => ({
      name: category.name,
      items: collapseCategoryItems(category.items)
    }))
  }));
  return renderStructuredSummary(collapsed);
}

function ensureStandardizeResult(result, summaryData) {
  const currentText = summaryData && typeof summaryData.currentText === 'string'
    ? summaryData.currentText.trim()
    : '';
  if (!result || typeof result !== 'object') {
    return {
      checkReport: '已返回当前编辑内容。',
      standardizedText: currentText
    };
  }
  if (typeof result.standardizedText !== 'string' || !result.standardizedText.trim()) {
    result.standardizedText = currentText;
  }
  if (typeof result.checkReport !== 'string' || !result.checkReport.trim()) {
    result.checkReport = result.standardizedText ? '已按本地规则处理。' : '暂无可处理内容。';
  }
  return result;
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
  const qualityResult = applyCheckQualityGate(resultText, issues);
  resultText = qualityResult.text;

  return {
    hasIssues: qualityResult.issues.length > 0,
    issues: qualityResult.issues,
    fixes: fixes,
    standardizedText: resultText,
    summary: qualityResult.issues.length > 0 ? ('共发现 ' + qualityResult.issues.length + ' 处问题，已自动生成修复建议') : '未发现问题'
  };
}

function applyCheckQualityGate(text, sourceIssues = []) {
  const issues = Array.isArray(sourceIssues) ? sourceIssues.slice() : [];
  const seenIssue = new Set(issues.map((item) => [
    item && item.type,
    item && item.location,
    item && item.original,
    item && item.suggestion
  ].join('|')));

  const addIssue = (type, location, original, suggestion) => {
    const issue = {
      type,
      location,
      original: String(original || '').slice(0, 60),
      suggestion
    };
    const key = [issue.type, issue.location, issue.original, issue.suggestion].join('|');
    if (seenIssue.has(key)) return;
    seenIssue.add(key);
    issues.push(issue);
  };

  const replaceForbiddenWords = (line, location) => {
    let result = line;
    FORBIDDEN_WORDS.forEach((word) => {
      if (!word || !result.includes(word)) return;
      const replacement = FORBIDDEN_WORD_REPLACEMENTS[word] || '';
      addIssue('复检质量门-敏感词残留', location, word, replacement ? `替换为"${replacement}"` : '删除');
      result = result.split(word).join(replacement);
    });
    return result;
  };

  const removeSuspiciousUrls = (line, location) => {
    let result = line;
    SUSPICIOUS_URL_PATTERNS.forEach((regex) => {
      const r = new RegExp(regex.source, regex.flags);
      result = result.replace(r, (match) => {
        const isTechTerm = TECH_TERMS.some((term) =>
          new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(match)
        );
        if (isTechTerm) return match;
        addIssue('复检质量门-无关链接残留', location, match, '删除');
        return '';
      });
    });
    return result;
  };

  const cleanTitleLine = (line, location) => {
    const cleaned = stripNumberingPrefix(line)
      .replace(/[。！？,.!?；;：:\s]+$/g, '')
      .replace(/^小序（数转版）$/, '小程序（数转版）')
      .replace(/^小序$/, '小程序')
      .trim();
    if (cleaned !== line.trim()) {
      addIssue('复检质量门-标题格式', location, line.trim(), '标题不加编号和句号');
    }
    return cleaned;
  };

  const output = [];
  let contentCounter = 0;
  let previousEmpty = false;
  const actionLinePattern = /^(完成|新增|优化|完善|修复|统一|实现|调整|更新|补充|修改|增强|梳理|搭建|接入|迭代|整合|补齐|打通|上线|发布|识别|统计|汇总|迁移|删除|替换|重构|支持|提供|引入|解决|处理|兼容|适配|提升|改进|配合|推进|开发|默认|移除)/;
  const continuationFragmentPattern = /^(总、|年度汇总|月度汇总|日均流量|排名查询|以及|并|同时|其中|覆盖|包含|含|包间|套餐|选择页|订单|预定|预约|服务区|应用icon|车辆|客户|支付|进度|ETC网点|加油站|收费站|充电站|民宿|营地|场地|作逻辑|能（|新增合作|梳理页面流程)/;
  const incompleteEndPattern = /(月度汇|年度汇|日均流|排名查|页面流|业务逻|接口路|查询功|统计功|页面展|相关接|用户信|客户信|支付信|服务区选取页|包间|套餐|操|相关功|原型设计|界面优化（适配1024×768出口\+入口）)$/;
  const invalidPhrasePattern = /(吃屎的?|傻逼|操你妈|他妈的|滚蛋|去死|废物)/g;

  const hasUnclosedBracket = (value) => {
    const textValue = String(value || '');
    const pairs = [
      ['（', '）'],
      ['(', ')'],
      ['【', '】'],
      ['《', '》']
    ];
    return pairs.some(([open, close]) => {
      const openCount = (textValue.match(new RegExp(open.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      const closeCount = (textValue.match(new RegExp(close.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      return openCount > closeCount;
    });
  };

  const tryMergeWithPrevious = (contentOnly, location) => {
    if (output.length === 0) return false;
    if (!continuationFragmentPattern.test(contentOnly)) return false;
    let lastIndex = output.length - 1;
    while (lastIndex >= 0 && output[lastIndex].trim() === '') lastIndex--;
    if (lastIndex < 0) return false;
    const previous = output[lastIndex];
    const previousBody = stripNumberingPrefix(previous.trim()).replace(/[。！？]$/g, '');
    const shouldMergeSpecial = (
      (/^新增合作/.test(contentOnly) && previousBody.includes('合作意向补充功能')) ||
      (/^含/.test(contentOnly) && previousBody.includes('界面优化'))
    );
    if (!shouldMergeSpecial && !incompleteEndPattern.test(previousBody) && !hasUnclosedBracket(previousBody)) return false;
    const connector = hasUnclosedBracket(previousBody)
      ? (/[（(【《，、；：]$/.test(previousBody) || (previousBody.endsWith('套餐') && contentOnly.startsWith('选择页')) ? '' : '、')
      : (/[，、；：]$/.test(previousBody) ? '' : '，');
    const mergedBody = fixPunctuationArtifacts(ensureEndPeriod(previousBody + connector + contentOnly));
    output.splice(lastIndex + 1, output.length - lastIndex - 1);
    output[lastIndex] = previous.replace(/(\d+\.\s).+$/, '$1' + mergedBody);
    addIssue('复检质量门-断词合并', location, contentOnly, '合并到上一条');
    return true;
  };
  const rawLines = String(text || '').split('\n');

  for (let idx = 0; idx < rawLines.length; idx++) {
    const rawLine = rawLines[idx];
    const location = '第' + (idx + 1) + '行';
    const indent = rawLine.slice(0, rawLine.length - rawLine.trimStart().length);
    let trimmed = rawLine.trim();

    if (!trimmed) {
      if (!previousEmpty && output.length > 0) output.push('');
      previousEmpty = true;
      continue;
    }

    trimmed = replaceForbiddenWords(trimmed, location);
    trimmed = removeSuspiciousUrls(trimmed, location);
    trimmed = trimmed
      .replace(/[、，]\s*表(?=。|$)/g, '')
      .replace(/(^|。)\s*表。/g, '$1')
      .replace(/，\s*提。/g, '。')
      .replace(/完成升/g, '提升')
      .replace(/^基于[。！？]?$/g, '')
      .replace(invalidPhrasePattern, '')
      .replace(/\[敏感词\]/g, '')
      .replace(/（敏感词）/g, '')
      .replace(/\(敏感词\)/g, '')
      .replace(/[\/\\]+(?=[。！？,.!?]*$)/g, '')
      .trim();

    if (!trimmed || isGarbageLine(trimmed)) {
      addIssue('复检质量门-冗余内容', location, rawLine.trim(), '删除');
      continue;
    }

    const hasDirtyPrefix = /^\d+\s*[、,，:：;；]\s*/.test(trimmed) || /^\d+\s*\.\s*[,，、]\s*/.test(trimmed);
    const normalizedBody = stripNumberingPrefix(trimmed);
    const isNumberedLine = /^\d+\s*[.、．,，\s]/.test(trimmed);
    const isActionLine = actionLinePattern.test(normalizedBody);
    const looksLikeTitle = !isNumberedLine && !isActionLine && isTitleLikeLine(normalizedBody);

    if (looksLikeTitle) {
      const title = cleanTitleLine(normalizedBody, location);
      if (title) {
        output.push(indent + title);
        previousEmpty = false;
        contentCounter = 0;
      }
      continue;
    }

    let contentOnly = normalizedBody;
    if (hasDirtyPrefix) {
      addIssue('复检质量门-编号格式', location, trimmed.match(/^\d+\s*[^\s\u4e00-\u9fa5A-Za-z0-9]*/)?.[0] || '脏编号', '改为"数字. "格式');
    }

    if (tryMergeWithPrevious(contentOnly, location)) {
      previousEmpty = false;
      continue;
    }

    contentOnly = removeFluffAndSubjective(contentOnly);
    contentOnly = removeForbiddenWords(contentOnly);
    contentOnly = normalizePunctuation(contentOnly);
    contentOnly = contentOnly
      .replace(invalidPhrasePattern, '')
      .replace(/^基于[。！？]?$/g, '')
      .replace(/替，换/g, '替换')
      .replace(/页、面/g, '页面')
      .replace(/相关工作，补充页面流程与业务逻辑/g, '')
      .replace(/单校验/g, '表单校验')
      .replace(/；\s*数据展示/g, '与数据展示')
      .replace(/；\s*页面展示/g, '与页面展示')
      .replace(/；\s*接口联调/g, '与接口联调')
      .replace(/[\/\\]+(?=[。！？,.!?]*$)/g, '')
      .replace(/[，、；：,.!?;:]+$/g, '')
      .replace(/[。！？]\s*打包[。！？]?$/g, '。')
      .replace(/\s*打包[。！？]?$/g, '')
      .trim();
    contentOnly = fixPunctuationArtifacts(ensureEndPeriod(contentOnly));
    contentOnly = contentOnly
      .replace(/套餐、选择页/g, '套餐选择页')
      .replace(/完成智慧经营海丝商城。/g, '')
      .trim();

    if (!contentOnly || isGarbageLine(contentOnly)) {
      addIssue('复检质量门-空内容', location, rawLine.trim(), '删除');
      continue;
    }

    const contentIndent = indent.length >= 4 ? indent : '    ';
    contentCounter++;
    output.push(contentIndent + contentCounter + '. ' + contentOnly);
    previousEmpty = false;
  }

  while (output.length && output[0].trim() === '') output.shift();
  while (output.length && output[output.length - 1].trim() === '') output.pop();

  return {
    text: output.join('\n')
      .replace(/\n[ \t]*\n(?=\s*\d+\.\s)/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    issues
  };
}

function localDeAI(content) {
  if (!content) return '';
  const fluffFragments = ['不断', '持续', '进一步', '全面', '有效', '稳步', '积极', '着力', '切实', '深入'];

  const lines = String(content).split('\n').map((line) => {
    const indent = line.match(/^\s*/)[0] || '';
    const trimmed = line.trim();
    if (!trimmed) return line;

    const isNumberedItem = /^\d+[.、]\s*/.test(trimmed);
    const isIndentedItem = indent.length >= 4;
    const isHeading = !isNumberedItem && indent.length < 4 && !/[。！？]$/.test(trimmed);

    if (isHeading) {
      return indent + stripNumberingPrefix(trimmed).replace(/[。！？；：,，、\s]+$/, '').trim();
    }

    let contentOnly = stripNumberingPrefix(trimmed);
    contentOnly = removeForbiddenWords(contentOnly);
    contentOnly = removeFluffAndSubjective(contentOnly);
    contentOnly = normalizePunctuation(contentOnly);
    fluffFragments.forEach((f) => {
      contentOnly = contentOnly
        .replace(new RegExp(f + '[ \\t]*，', 'g'), '，')
        .replace(new RegExp('，[ \\t]*' + f, 'g'), '，');
    });
    contentOnly = contentOnly
      .replace(/[， \t]*，[， \t]*/g, '，')
      .replace(/^[，。、 \t]+/, '')
      .replace(/[，、 \t]+$/g, '');
    contentOnly = fixPunctuationArtifacts(ensureEndPeriod(contentOnly));
    if (isNumberedItem) {
      const num = trimmed.match(/^(\d+[.、])\s*/)[1].replace('、', '.');
      return indent + num + ' ' + contentOnly;
    }
    if (isIndentedItem) {
      return indent + contentOnly;
    }
    return indent + contentOnly;
  });

  let text = lines.join('\n');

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
  const currentText = summaryData && typeof summaryData.currentText === 'string'
    ? summaryData.currentText.trim()
    : '';
  if (currentText) {
    return { ...ensureStandardizeResult(localStandardizeSummary(summaryData), summaryData), source: 'local_rule' };
  }

  if (!USE_REMOTE_STANDARDIZE_AI) {
    return { ...ensureStandardizeResult(localStandardizeSummary(summaryData), summaryData), source: 'local_rule' };
  }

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

    result = await callAI(messages, 0, SUMMARY_TOOL_TIMEOUT_MS);

    try {
      const parsed = JSON.parse(result);
      if (parsed && (parsed.checkReport || parsed.standardizedText)) {
        return { ...ensureStandardizeResult(parsed, summaryData), source: 'llm', model: AI_MODEL };
      }
    } catch (_) {}

    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return { ...ensureStandardizeResult(JSON.parse(jsonMatch[0]), summaryData), source: 'llm', model: AI_MODEL };
      }
    } catch (_) {}

    aiFailed = true;
  } catch (e) {
    console.warn('AI standardize timeout/fallback:', e.message || e);
    aiFailed = true;
  }

  return { ...ensureStandardizeResult(localStandardizeSummary(summaryData), summaryData), source: 'local_fallback' };
}

async function checkErrors(content) {
  if (!USE_REMOTE_CHECK_AI) {
    return { ...localCheckErrors(content), source: 'local_rule' };
  }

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

    const result = await callAI(messages, 0, SUMMARY_TOOL_TIMEOUT_MS);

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
        const qualityResult = applyCheckQualityGate(text, Array.isArray(parsed.issues) ? parsed.issues : []);
        parsed.standardizedText = qualityResult.text;
        parsed.issues = qualityResult.issues;
        parsed.hasIssues = qualityResult.issues.length > 0;
        parsed.summary = qualityResult.issues.length > 0
          ? ('共发现 ' + qualityResult.issues.length + ' 处问题，已自动生成修复建议')
          : (parsed.summary || '未发现问题');
      }
      return parsed;
    }

    try {
      const parsed = JSON.parse(result);
      if (parsed && (parsed.hasIssues !== undefined || parsed.issues || parsed.summary)) {
        return { ...postProcessAIResult(parsed), source: 'llm', model: AI_MODEL };
      }
    } catch (_) {}

    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return { ...postProcessAIResult(JSON.parse(jsonMatch[0])), source: 'llm', model: AI_MODEL };
      }
    } catch (_) {}

    return { ...localCheckErrors(content), source: 'local_fallback' };
  } catch (e) {
    console.warn('AI check timeout/fallback:', e.message || e);
    return { ...localCheckErrors(content), source: 'local_fallback' };
  }
}

async function deAI(content) {
  if (!USE_REMOTE_DEAI_AI) {
    return { text: localDeAI(content), source: 'local_rule' };
  }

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

    const result = await callAI(messages, 0, SUMMARY_TOOL_TIMEOUT_MS);
    if (result && result.trim()) {
      return { text: localDeAI(result), source: 'llm', model: AI_MODEL };
    }
    return { text: localDeAI(content), source: 'local_fallback' };
  } catch (e) {
    console.warn('AI deAI timeout/fallback:', e.message || e);
    return { text: localDeAI(content), source: 'local_fallback' };
  }
}

async function collapseSummary(content) {
  const currentText = String(content || '').trim();
  if (!currentText) return { text: '', source: 'empty' };

  if (!USE_REMOTE_COLLAPSE_AI) {
    return { text: localCollapseSummary(currentText), source: 'local_rule' };
  }

  try {
    const prompt = `你是一名专业的周报汇总编辑，负责把多人提交后合并出的冗长周报压缩为更清晰的团队周报。

【任务目标】
对当前编辑区的周报文本进行“周报折叠”：在保留项目、分类、关键业务信息的前提下，将同类、重复、表达相近的事项合并概述，减少列表长度，提升阅读性。

【核心规则】
1. 只处理当前编辑区文本，不回读原始汇总数据。
2. 保护项目名称、一级分类、二级分类等结构标题，不得改写成正文。
3. 只在同一项目、同一分类内合并事项，禁止跨项目合并。
4. 合并页面重构、页面展示优化、流程补充、绑定/解绑、发票/开票、ETC、数字存证、原型设计、交互逻辑梳理等同类事项。
5. 合并后保留关键业务对象、页面范围、动作结果和状态，不得漏掉独立重要事项。
6. 删除“相关工作，补充页面流程与业务逻辑”等重复万能尾句，改为具体对象概述。
7. 不得编造新增事实，不得把进行中改为完成。
8. 独立测试、接口联调、线上修复、发布部署等事项不得被无关概述吞并。
9. “我的附近列表页/详情页样式优化、用户引导调整、公告栏调整”等短散事项可以合并为“某某功能、某某功能等页面调整”。
10. “完成首页地图。”这类没结果感短句必须补足为“完成首页地图功能开发。”。
11. 输出完整周报正文，不添加解释、Markdown 代码块或处理报告。

输入内容：
${currentText}

请直接返回折叠后的完整周报文本。`.trim();

    const messages = [
      { role: 'system', content: '你是一名专业的周报汇总编辑。请只返回处理后的完整周报正文。' },
      { role: 'user', content: prompt }
    ];

    const result = await callAI(messages, 0, SUMMARY_TOOL_TIMEOUT_MS);
    if (result && result.trim()) {
      return { text: standardizeCurrentEditorText(result), source: 'llm', model: AI_MODEL };
    }
    return { text: localCollapseSummary(currentText), source: 'local_fallback' };
  } catch (e) {
    console.warn('AI collapse timeout/fallback:', e.message || e);
    return { text: localCollapseSummary(currentText), source: 'local_fallback' };
  }
}

async function callAIStream(messages, onChunk, signal, timeout = 120000) {
  const startedAt = Date.now();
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

    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let text = '';

    for await (const value of response.body) {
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
    logAIEvent('stream_success', {
      model: AI_MODEL,
      duration_ms: Date.now() - startedAt,
      chars: text.length
    });
    return text;
  } catch (error) {
    clearTimeout(timeoutId);
    logAIEvent('stream_failed', {
      model: AI_MODEL,
      duration_ms: Date.now() - startedAt,
      error: error.message || error
    });
    throw error;
  }
}

async function polishWeeklyReportStream(reportData, mode, onChunk, signal) {
  const autoMode = mode || analyzeContent(reportData);
  const projects = (reportData.projects || [])
    .map((project, idx) => normalizePolishProject(project, idx))
    .filter(project => project.items.length > 0);

  if (projects.length === 0) {
    throw new Error('没有可润色的周报内容');
  }

  const allProjectNames = getAllPolishProjectNames(projects);
  const partialResults = new Array(projects.length);
  const tasks = projects.map((project, idx) => async () => {
    if (signal?.aborted) {
      throw new Error('请求已取消');
    }
    try {
      const cacheKey = getPolishCacheKey(project, autoMode);
      if (!getPolishCache(cacheKey)) {
        partialResults[idx] = buildPolishProjectFallback(project, autoMode);
        if (typeof onChunk === 'function') {
          onChunk(JSON.stringify(buildPolishResult(partialResults.filter(Boolean))));
        }
      }

      const result = await polishSingleProject(project, autoMode, allProjectNames, {
        stream: true,
        signal
      });
      partialResults[idx] = result;
      if (typeof onChunk === 'function') {
        onChunk(JSON.stringify(buildPolishResult(partialResults.filter(Boolean))));
      }
      return result;
    } catch (e) {
      logAIEvent('polish_stream_project_failed', {
        project: project.projectName,
        mode: autoMode,
        error: e.message || e
      });
      throw new Error(`项目「${project.projectName}」润色失败，请稍后重试`);
    }
  });

  const projectResults = await runWithConcurrency(tasks, AI_POLISH_CONCURRENCY);
  const result = buildPolishResult(projectResults);
  if (result.projects.length === 0) {
    logAIEvent('polish_stream_empty_result', { mode: autoMode });
    throw new Error('LLM润色返回内容为空，请重试');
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
  collapseSummary,
  deAI
};

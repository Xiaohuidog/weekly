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
    temperature: 0.7,
    max_tokens: 4096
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
  '落地', '闭环', '赋能', '打通链路', '生态', '抓手'
];

const FORBIDDEN_WORD_REPLACEMENTS = {
  '落地': '完成',
  '闭环': '完成',
  '赋能': '优化',
  '打通链路': '统一',
  '生态': '平台',
  '抓手': '方式'
};

const AI_FLUFF_WORDS = [
  '持续推进', '不断优化', '全面提升', '进一步加强', '有效提升',
  '稳步推进', '积极推动', '着力打造', '切实加强', '深入开展',
  '持续优化', '持续改进', '不断完善', '大力推进', '系统推进',
  '积极开展', '全面推进', '全面优化', '深入推进', '有序推进'
];

const EFFECT_WORDS_PATTERNS = [
  /提升[^,，。；;]{0,20}(体验|便捷性|便利性|效率|效果|清晰度|可读性|可用性|稳定度|精度|一致性|完整性|准确性)/g,
  /改善[^,，。；;]{0,20}(视觉|用户|页面|交互|展示|体验)/g,
  /使[^,，。；;]{0,20}(更加|更|更为|进一步)[^,，。；;]{0,10}(直观|清晰|便捷|高效|完善|统一)/g,
  /[^,，。；;]{0,8}更加[^,，。；;]{0,10}(直观|清晰|便捷|高效|完善|统一|准确|稳定|流畅)/g,
  /[^,，。；;]{0,8}更[^,，。；;]{0,5}(直观|清晰|便捷|高效|完善|统一|准确|稳定|流畅)/g,
  /信息(更|更加)[^,，。；;]{0,10}(易读|清晰|完整)/g,
  /得到(提升|加强|改善|优化)/g,
  /以(便|利于)[^,，。；;]{0,15}(操作|使用|查看|管理|查阅|分析|维护)/g
];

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
  // 统一英文标点为中文（保留英文名称相关的半角由 AI 自身控制）
  result = result.replace(/,/g, '，').replace(/;/g, '；').replace(/!/g, '！').replace(/\?/g, '？');
  // 修复重复的中文标点
  result = result.replace(/，{2,}/g, '，').replace(/。{2,}/g, '。').replace(/；{2,}/g, '；');
  return result;
}

function removeFluffAndSubjective(text) {
  if (!text) return text;
  let result = text;

  // 1) 移除 AI 虚词套话（持续推进 / 不断优化 等）
  AI_FLUFF_WORDS.forEach((w) => {
    result = result.split(w).join('');
  });

  // 2) 移除效果描述短句
  EFFECT_WORDS_PATTERNS.forEach((re) => {
    result = result.replace(re, '');
  });

  // 3) 移除未来预测语句片段
  FUTURE_WORDS_PATTERNS.forEach((re) => {
    result = result.replace(re, '');
  });

  // 4) 移除主观评价词（作为独立的修饰词出现时）
  SUBJECTIVE_WORDS.forEach((w) => {
    const re = new RegExp(`(^|[^一-龥A-Za-z])${w}(地|的|地)?`, 'g');
    result = result.replace(re, '$1');
  });

  // 5) 去除口语化连接词（还 / 同样 / 也 / 已经）——作为句首修饰时
  COLLOQUIAL_WORDS.forEach((w) => {
    const re = new RegExp(`(^|[，。；])${w}`, 'g');
    result = result.replace(re, '$1');
  });

  // 6) 去除 "完成了 / 实现了 / 优化了" 中的 "了"
  result = result.replace(/(完成|实现|优化|修复|梳理|搭建|统一|接入|迭代|整合|补齐|完善|调整|开发|补充|修正|新增)了/g, '$1');

  // 7) 清理残留的空格
  result = result.replace(/\s+/g, '');
  return result;
}

function stripNumberingPrefix(text) {
  if (!text) return text;
  let cleaned = String(text).trim();
  const patterns = [
    /^[\u2460-\u24FF]\s*/,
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

function ensureEndPeriod(text) {
  if (!text) return text;
  let trimmed = String(text).trim();
  // 句尾的分号/逗号统一为句号
  if (/[；;,，]$/.test(trimmed)) {
    trimmed = trimmed.replace(/[；;,，]$/, '。');
  }
  if (!/[。！？]$/.test(trimmed)) {
    trimmed += '。';
  }
  return trimmed;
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
  let longCount = 0;
  
  reportData.projects.forEach(project => {
    if (project.items && Array.isArray(project.items)) {
      project.items.forEach(item => {
        const len = item.length;
        totalLength += len;
        itemCount++;
        if (len < 20) shortCount++;
        if (len > 100) longCount++;
      });
    }
  });
  
  const avgLength = itemCount > 0 ? totalLength / itemCount : 0;
  const shortRatio = itemCount > 0 ? shortCount / itemCount : 0;
  const longRatio = itemCount > 0 ? longCount / itemCount : 0;
  
  if (shortRatio > 0.5 || avgLength < 30) {
    return 'expanded';
  }
  if (longRatio > 0.5 || avgLength > 80) {
    return 'concise';
  }
  if (itemCount > 8) {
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

  const categoryKeywordList = Object.entries(CATEGORY_KEYWORDS)
    .map(([key, keywords]) => `【${CATEGORY_NAMES[key]}】${keywords.join('、')}`)
    .join('\n');

  const conciseExamples = Object.entries(STANDARD_SENTENCES.concise)
    .map(([key, text]) => `【${CATEGORY_NAMES[key]}精简示例】${text}`)
    .join('\n');

  const expandedExamples = Object.entries(STANDARD_SENTENCES.expanded)
    .map(([key, text]) => `【${CATEGORY_NAMES[key]}拓写示例】${text}`)
    .join('\n');

  const projectNameStandardText = Object.entries(PROJECT_NAME_STANDARD)
    .map(([key, val]) => `${key} → ${val}`)
    .join('；');

  const modeDescriptionText = autoMode === 'concise'
    ? '精简版：同类工作自动聚合，去除冗余修饰与 AI 虚词，仅保留核心动作与业务对象，句式干练统一；同业务/同类型多条条目合并为一条。'
    : '拓写版：语句书面商务化，按业务场景扩展描述动作本身，补充相关页面名称、模块名称、接口名称等细节；不添加主观效果描述或业务价值评价。';

  const forbiddenWordText = FORBIDDEN_WORDS
    .map((w) => `${w} → ${FORBIDDEN_WORD_REPLACEMENTS[w]}`)
    .join('；');

  const prompt = `请严格依据《周报拓写&精简统一规范 V1.1》对以下周报内容进行润色处理，并严格遵守下方全部规则。

【处理模式】${modeDescriptionText}
当前模式标记：${autoMode}

【核心原则（必须遵守，否则输出不合格）】
1. 使用正式书面语；每条内容以动词开头（完成、优化、调整、开发、修复、梳理、搭建、统一、接入、迭代、整合、补齐、完善、新增、补充、修正等），仅客观陈述工作动作与业务对象，不写"完成了XX""还完成了XX""同样完成了XX""已经完成XX"，直接写"完成XX"。
2. 必须保留所有业务相关名称和关键词（原型设计、UI 重构、需求文档、接口开发、页面开发、数据统计、报表开发、系统部署、数字存证、ETC、Figma、切图、蓝湖、路由、菜单、供应商、用水用电、客户评价、投诉、禅道、生产环境等），不得随意省略或改写。
3. 严禁凭空添加效果描述或主观评价，例如：提升用户体验、提高便利性、改善视觉效果、效果更好、更加直观、信息更易读、得到提升、使操作更清晰、便于运维查阅等。
4. 严禁预测未来语句，例如：未来会更XX、将更加XX、后续会XX、下一步计划等。
5. 严禁使用 AI 虚词套话：持续推进、不断优化、全面提升、进一步加强、有效提升、稳步推进、积极推动、着力打造、系统推进等。
6. 严禁使用主观评价词：成功、顺利、高效、有效、圆满、良好、优秀、出色、积极、认真、仔细等。
7. 不使用口语化连接词：还、同样、也、已经、啦、吧等。
8. 多条同类内容可合并为一条，但必须保留各自原有的独立业务名称。
9. 严格禁止使用禁用词：落地、闭环、赋能、打通链路、生态、抓手；如出现必须按对应规则替换。

【双输出模式处理规则】
- 精简版（concise）：同类工作聚合去重，去除冗余修饰，保留核心动作与业务对象；同一业务/同一类型条目合并；每条内容尽量简短。
- 拓写版（expanded）：按业务场景扩展描述动作本身，补充相关页面名称、模块名称、接口名称等细节；不添加效果或价值描述。

【9 种工作类型关键词识别表（分类参考）】
${categoryKeywordList}

【标准句式参考 - 精简版】
${conciseExamples}

【标准句式参考 - 拓写版】
${expandedExamples}

【项目命名规范（如出现以下名称请统一）】
${projectNameStandardText}

【强制禁用词汇及其替换】
${forbiddenWordText}

【统一格式要求】
1. 条目以动词开头，末尾以中文句号"。"结尾。
2. 标点统一使用中文全角（逗号"，"句号"。"引号"\""括号"（）"分号"；"），但英文专有名称、接口名称保留半角（例如：Figma、WebView、baseURL、RSU、UI、ETC）。
3. 中英文混排：英文用半角，中文用全角，英文与中文之间不加空格。
4. 精简版/拓写版均不输出条目编号，编号由调用方统一添加。
5. 同一项目下，可按工作类型聚合条目，但不要输出分类标题，只输出条目文本列表。

【处理步骤（请严格执行）】
1. 文本分类识别：通过关键词匹配区分工作类型（UI切图/客户端/后台原型/供应商业务/数据可视化/文档梳理/接口开发/Bug修复/生产部署）。
2. 保留业务关键词：确保原型设计、UI 重构、需求文档、接口开发、数字存证、ETC 等业务名称不被删除或合并丢失。
3. 同类条目聚合：同一业务/同一类型条目合并，去除重复描述，但保留各自的业务名称。
4. 智能生成：按模式（${autoMode}）生成标准句式；精简版去冗余，拓写版补充动作细节（不添加价值评价）。
5. 后置统一过滤：剔除并替换禁用词汇；剔除 AI 虚词套话；剔除效果描述与主观评价；剔除未来预测语句；统一标点；统一项目命名。
6. 标准化分层输出：保持项目维度结构，不改变输入中项目的分组顺序。

【输入数据（JSON 格式）】
${JSON.stringify(reportData, null, 2)}

【返回格式要求】
请返回结构化的 JSON 格式结果，不输出任何额外文本（包括解释、备注、markdown 代码块等），不要输出 \`\`\`json 或 \`\`\` 标记，只返回一个纯 JSON 对象。
返回的 JSON 结构必须如下：
{
  "projects": [
    {
      "projectName": "项目A",
      "items": ["条目1内容（以动词开头，末尾句号）", "条目2内容", "..."]
    }
  ]
}

说明：
- "projectName" 保持原始项目名称；如项目名称包含"一站式""智慧经营""智慧服务区""智能监测大屏""流量管理"字样，请按【项目命名规范】统一。
- "items" 数组中每一个元素是一条润色后的工作内容；内容精简/拓写均由 AI 按模式自动判断，但必须遵守"核心原则"。
- "items" 中每条内容前面不要加数字编号，也不要加项目名前缀。
- 再次强调：不要输出 markdown 代码块标记，不要输出解释性文本。`.trim();

  const messages = [
    {
      role: 'system',
      content: `你是一名严格遵循统一规范的周报编辑助手，精通中文正式书面语与标点符号规范，擅长将零散工作记录整理为标准周报内容。处理时必须严格遵守给定的《周报拓写&精简统一规范 V1.1》，严禁凭空添加效果描述或主观评价，严禁使用禁用词汇与 AI 虚词套话。请严格按 JSON 格式返回结果，不要输出任何 markdown 代码块标记或解释性文本。`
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

  // 如果 AI 无法返回合法结构，则走本地规则 fallback：按类别做关键词聚合 + 句式拼接
  if (!parsed || !parsed.projects || !Array.isArray(parsed.projects)) {
    parsed = buildFallbackOutput(reportData, autoMode);
  }

  parsed.projects.forEach((project) => {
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
    } else {
      project.items = [];
    }
  });

  return parsed;
}

function buildFallbackOutput(reportData, mode) {
  const projects = (reportData.projects || []).map((project) => {
    const items = Array.isArray(project.items) ? project.items : [];
    const categorized = {};
    const others = [];
    items.forEach((raw) => {
      const item = removeFluffAndSubjective(removeForbiddenWords(String(raw || '').trim()));
      if (!item) return;
      const cat = classifyItem(item);
      if (cat !== 'other') {
        if (!categorized[cat]) categorized[cat] = [];
        categorized[cat].push(item);
      } else {
        others.push(item);
      }
    });

    const out = [];
    const pool = STANDARD_SENTENCES[mode] || STANDARD_SENTENCES.concise;
    Object.keys(categorized).forEach((cat) => {
      const poolText = pool[cat];
      const groupItems = categorized[cat];
      if (poolText && mode === 'concise') {
        out.push(poolText);
      } else if (poolText && groupItems.length <= 2) {
        out.push(poolText);
      } else {
        groupItems.forEach((it) => out.push(it));
      }
    });
    others.forEach((it) => out.push(it));

    return {
      projectName: project.projectName || '未分类项目',
      items: out
    };
  });
  return { projects };
}

async function standardizeSummary(summaryData) {
  const projectNameStandardText = Object.entries(PROJECT_NAME_STANDARD)
    .map(([key, val]) => `${key} → ${val}`)
    .join('；');

  const forbiddenWordText = FORBIDDEN_WORDS
    .map((w) => `${w} → ${FORBIDDEN_WORD_REPLACEMENTS[w]}`)
    .join('；');

  const prompt = `
请严格依据《周报拓写&精简统一规范 V1.1》对以下周报汇总内容先进行排版规范检查，再按规范格式输出：

【项目命名规范（如出现以下名称请统一）】
${projectNameStandardText}

【强制禁用词汇及其替换】
${forbiddenWordText}

【排版规范】
1. 一级项目名：独占一行，前方无缩进；如项目名称包含"一站式/智慧经营/智慧服务区/智能监测大屏/流量管理"，按项目命名规范统一。
2. 二级分类名（如"产品设计"、"技术研发"）：前方空2格，独占一行；分类名仅在一级项目下出现，不出现更深层级。
3. 三级具体内容条目：前方空4格，以"1. "、"2. "、"3. "开头（1位数字+英文点+空格）。
4. 每条内容末尾必须以中文句号"。"结尾。
5. 每条内容以动词开头（如：完成、优化、调整、开发、修复、梳理、搭建、处理、统一、接入、迭代、整合、补齐、完善等）。
6. 标点符号统一使用中文全角：逗号"，"、句号"。"、引号"\""、括号"（）"；英文专有名称保留半角。
7. 修正中英文混排格式问题（英文用半角，中文用全角，英文与中文之间不加空格）。
8. 去除口语化表达，改为书面语；去除"还、同样、也、已经、啦、吧"等虚词。
9. 合并同类内容，去除重复信息；保留所有业务相关关键词（原型设计、UI重构、需求文档、接口开发、数字存证、ETC等）。
10. 修正错别字；替换所有禁用词汇。
11. 项目名与分类之间空一行，分类与首条内容之间不空行，内容条目之间不空行，项目之间空两行。

【示例格式】
一站式项目

  产品设计
    1. 完成自驾营地模块全量UI设计，涵盖应用图标、营地列表、搜索列表、营地详情等页面，统一应用一站式新UI设计风格，规范列表卡片布局与详情页信息层级。
    2. 完成活动场地模块全量UI设计，涵盖应用图标、场地列表、搜索列表、场地详情等页面，参考一站式新UI组件规范，优化搜索筛选与场地展示布局。

  技术研发
    1. 完成营地预订接口开发与联调，覆盖前后台数据交互流程。
    2. 完成活动场地模块管理后台页面开发与路由配置。

输入数据：
${JSON.stringify(summaryData, null, 2)}

请严格按以下JSON格式返回结果（不要输出任何额外文本）：
{
  "checkReport": "检查报告内容，列出发现的排版/格式/错别字/禁用词汇问题，如没有问题则写'未发现排版规范问题'。",
  "standardizedText": "严格按上述规范排版后的完整周报文本内容，保持清晰的层级结构；项目名之间空两行，分类与首条内容之间不空行。"
}
  `.trim();

  const messages = [
    { role: 'system', content: '你是一名专业的周报汇总编辑专家，擅长检查中文排版规范并将多人提交的周报整理成规范统一的团队周报文档。处理时必须严格遵守《周报拓写&精简统一规范 V1.1》，严禁凭空添加效果描述或主观评价，严禁使用禁用词汇。请严格按JSON格式返回结果。' },
    { role: 'user', content: prompt }
  ];

  const result = await callAI(messages);

  try {
    const parsed = JSON.parse(result);
    if (parsed && (parsed.checkReport || parsed.standardizedText)) {
      return parsed;
    }
  } catch (_) {
    // 如果AI返回的不是严格JSON，尝试提取JSON部分
  }

  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (_) {
    // 继续
  }

  return {
    checkReport: 'AI返回格式异常，已跳过检查报告',
    standardizedText: result
  };
}

async function checkErrors(content) {
  const forbiddenWordText = FORBIDDEN_WORDS
    .map((w) => `${w} → ${FORBIDDEN_WORD_REPLACEMENTS[w]}`)
    .join('；');

  const prompt = `
请依据《周报拓写&精简统一规范 V1.1》检查以下文本内容中的问题：

【强制禁用词汇及其替换（需检查并在建议中指出）】
${forbiddenWordText}

【检查范围】
1. 错别字检查
2. 标点符号错误（中英文标点混用、中英文混排格式问题）
3. 引号、逗号书写格式统一
4. 语句不通顺修正
5. 排版缩进不规范
6. 条目编号格式不规范（应为"1. "格式）
7. 缺少末尾中文句号
8. 禁用词汇使用（落地、闭环、赋能、打通链路、生态、抓手等）
9. 口语化表达（还、同样、也、已经、啦、吧等）
10. 凭空添加的效果描述或主观评价（提升用户体验、提高便利性、改善视觉效果等）

输入内容：
${content}

请严格按以下JSON格式返回结果（不要输出任何额外文本）：
{
  "hasIssues": true,
  "issues": [
    { "type": "错别字/标点/禁用词汇/其他", "location": "第N行或大致位置", "original": "原文片段", "suggestion": "修正建议" }
  ],
  "summary": "总结描述，如没有问题则写'未发现问题'。"
}
  `.trim();

  const messages = [
    { role: 'system', content: '你是一名专业的中文文本校对专家，擅长检查中文文本中的错别字、标点符号错误、排版格式问题与禁用词汇。请严格按JSON格式返回结果。' },
    { role: 'user', content: prompt }
  ];

  const result = await callAI(messages);

  try {
    const parsed = JSON.parse(result);
    if (parsed && (parsed.hasIssues !== undefined || parsed.issues || parsed.summary)) {
      return parsed;
    }
  } catch (_) {}

  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (_) {}

  return {
    hasIssues: true,
    issues: [],
    summary: result || 'AI返回格式异常'
  };
}

async function deAI(content) {
  const forbiddenWordText = FORBIDDEN_WORDS
    .map((w) => `${w} → ${FORBIDDEN_WORD_REPLACEMENTS[w]}`)
    .join('；');

  const prompt = `
请严格依据《周报拓写&精简统一规范 V1.1》对以下文本进行"去AI味"处理，去除AI写作的套路感，但必须保持正式书面语风格。

【强制禁用词汇及其替换】
${forbiddenWordText}

【严格规则】
1. 保持正式书面语风格：以动词开头，直接陈述动作内容，不口语化。
2. 去除AI套路化表达：如"持续推进"、"不断优化"、"全面提升"、"进一步加强"等空泛套话。
3. 删除所有凭空添加的效果描述：如提升用户体验、提高便利性、改善视觉效果、效果更好、更加直观、信息更易读、得到提升等。
4. 删除所有未来预测：如未来会更XX、将更加XX、后续会XX等。
5. 删除所有主观评价：如高效、有效、成功、顺利等。
6. 去除口语化连接词：如还、同样、也、已经、啦、吧、之类的表达。
7. 不写"完成了XX"，直接写"完成XX"。
8. 只保留客观陈述动作和对象，不添加任何修饰。
9. 保持原有的业务关键词、项目名称、功能模块名称不丢失。
10. 去除重复的修饰词和不必要的副词。
11. 统一替换所有禁用词汇。
12. 句子结构保持简洁，以动词开头直接陈述。

【写作风格示例】
- "完成服务区排班原型设计、组织原型评审会"，不写"完成了服务区的排班原型设计，还组织了评审会"。
- "优化XX页面UI"，不写"优化了XX页面，改善了用户体验"。
- "开发XX接口"，不写"开发了XX接口，使数据更加准确"。

输入内容：
${content}

请直接返回处理后的文本，不要输出任何额外内容。
  `.trim();

  const messages = [
    { role: 'system', content: '你是一名专业的文案编辑，依据《周报拓写&精简统一规范 V1.1》将AI生成的周报内容修改为简洁、正式的书面语表达，去除空泛套话、效果描述与禁用词汇。请直接返回处理后的文本。' },
    { role: 'user', content: prompt }
  ];

  return await callAI(messages);
}

module.exports = {
  callAI,
  polishWeeklyReport,
  standardizeSummary,
  checkErrors,
  deAI
};
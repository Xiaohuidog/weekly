const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const API_KEY = process.env.SILICON_FLOW_API_KEY;
const AI_MODEL = process.env.AI_MODEL || 'Qwen/Qwen2.5-72B-Instruct';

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

const FORBIDDEN_WORDS = ['落地', '闭环', '赋能', '打通链路', '生态', '抓手'];
const REPLACEMENT_WORDS = ['完成', '实现', '优化', '补齐', '完善', '统一', '修复'];

const CATEGORY_KEYWORDS = {
  ui: ['UI', 'ui', 'Figma', 'figma', '切图', '图层', '蓝湖', '页面重构', '样式修改', '长者模式', '页面调整'],
  prototype: ['原型', '前后台', '交互', '套餐', '包间', '原型评审', '交互优化', '操作步骤优化'],
  requirement: ['需求文档', '完善文档', '业务指标', '统计维度'],
  development: ['新增页面', '接口', '月报', '明细', '汇总', '流量统计', '修复接口'],
  deployment: ['部署', '生产环境', '配置核对', '环境验证', '模块修复', '功能优化'],
  thirdParty: ['数字存证', 'web-view', 'webview', '发票', '预览异常', '内嵌网页', '接口调整']
};

const POLISH_PATTERNS = {
  concise: {
    ui: '完成 %pages% 页面UI重构，调整 %details% 布局样式；梳理Figma图层、补充切图资源，保障蓝湖交付完整。',
    prototype: '迭代优化 %business% 业务前后台原型，调整交互逻辑，精简操作流程；完成 %items% 原型设计并组织评审。',
    requirement: '梳理完善 %module% 模块需求文档，划分 %indicators% 核心业务统计指标。',
    development: '按业务板块新增 %pages% 统计页面及配套接口，实现数据查询、周期统计能力；修复 %issues% 接口参数异常问题。',
    deployment: '协同完成平台生产环境部署、配置核对与验证；修复并优化 %modules% 模块，提升运行稳定性。',
    thirdParty: '%scenarios% 业务流程接入数字存证；开发内嵌网页，优化 %features% 交互，修复 %issues% 问题。'
  },
  expanded: {
    ui: '完成 %pages% 等多页面UI重构工作，统一平台视觉规范；调整页面布局、表单结构、信息展示层级，优化交互样式，提升页面可读性与操作便捷度；同步梳理Figma图层结构，补充所需切图资源，配合前端完成蓝湖资源交付。',
    prototype: '针对 %business% 业务场景同步迭代前台用户端、后台管理端原型；结合业务方使用反馈，修正套餐选择、订单核销等交互逻辑；统一页面布局、按钮样式、弹窗提示文案，简化操作步骤，提升前后台操作一致性与易用性；输出完整业务原型，组织开展原型评审会议，确认整体方案可行性。',
    requirement: '聚焦 %system% 系统 %module% 模块，完成整套需求分析文档梳理与完善；梳理模块全部核心业务指标分类，明确营收数据、客流分析等各类统计维度定义。',
    development: '分业务板块搭建数据查询、周期统计、月报报表页面，配套开发相关接口路由，覆盖明细、日/月/年度汇总、流量排名等统计能力；修复模块接口调用参数问题，消除数据展示异常。',
    deployment: '协同研发团队完成管理平台生产环境整体发布，逐项核对环境配置并开展全流程环境验证；针对消息管理模块现存问题集中修复，同步优化交互逻辑，提升模块运行稳定性、交互流畅度与数据展示准确度。',
    thirdParty: '完成 %scenarios% 等业务流程的数字存证能力接入；开发发票服务、帮助中心、开票指南网页并适配内嵌展示，优化页面文字排版与企业名称模糊查询交互，修复体验版发票预览异常问题，扩充帮助中心业务指引内容，同步调整业务接口逻辑。'
  }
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
  FORBIDDEN_WORDS.forEach(word => {
    result = result.split(word).join(REPLACEMENT_WORDS[Math.floor(Math.random() * REPLACEMENT_WORDS.length)]);
  });
  return result;
}

function formatOutput(items, mode) {
  const formatted = [];
  items.forEach((item, index) => {
    let formattedItem = item.trim();
    if (!/[。！？!?.]$/.test(formattedItem)) {
      formattedItem += '。';
    }
    formattedItem = formattedItem.replace(/[；;,，]$/g, '。');
    formattedItem = removeForbiddenWords(formattedItem);
    formatted.push(`${index + 1}. ${formattedItem}`);
  });
  return formatted;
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

  const prompt = `
请对以下周报内容进行智能润色处理，严格参考以下规范：

【核心原则】
1. 使用正式书面语，每条以动词开头(完成、优化、调整、开发、修复、梳理、搭建、统一、调整等)，仅客观陈述工作内容
2. 必须保留所有业务相关名称和关键词，如：原型设计、UI重构、需求文档、接口开发、页面开发、测试用例、Bug修复、性能优化、数据统计、报表开发、系统部署、环境配置、代码审查、技术方案、技术调研、需求评审、原型评审、设计稿、切图、蓝湖、Figma、数字存证、ETC等
3. 严禁凭空添加效果描述或主观评价：如提升用户体验、提高便利性、改善视觉效果、效果更好、更加直观、信息更易读等
4. 严禁预测未来成果：如未来会更XX、将更加XX、后续会XX等
5. 严禁使用口语化连接词：如还、同样、也、已经、啦、吧、了(句末"了"可保留在动词内部)、之类的表达
6. 根据内容自动判断处理方式：内容简短时适当扩展描述动作本身；内容冗长时精简陈述动作，保留核心动作
7. 多条同类内容可以合并为一条，但必须保留每条原有的独立业务名称

【写作风格】
- 句式：以动词开头，直接陈述动作及对象，如"完成XX原型设计"、"优化XX页面UI"、"开发XX接口"
- 不写"完成了XX"、"还完成了XX"、"同样完成了XX"，直接写"完成XX"
- 不写"已经完成XX"，直接写"完成XX"
- 不添加任何未在原文中出现的效果、提升、改善、优化效果等描述

【分类处理规则】
1. UI/Figma切图工作：识别关键词(UI重构、页面调整、Figma、切图、蓝湖)，保留业务名称，${autoMode === 'concise' ? '同业务页面合并罗列' : '用正式书面语补充描述页面名称和调整内容'}
2. 产品原型设计：识别关键词(原型、前后台、交互、原型评审)，保留业务名称，${autoMode === 'concise' ? '前后台合并表述' : '用正式书面语补充原型相关业务模块名称'}
3. 需求文档梳理：识别关键词(需求文档、业务指标、统计维度)，保留业务名称，${autoMode === 'concise' ? '精简描述' : '用正式书面语明确梳理内容范围'}
4. 开发工作：识别关键词(新增页面、接口、月报、汇总、流量统计)，保留业务名称，${autoMode === 'concise' ? '按业务板块聚合' : '用正式书面语描述功能内容'}
5. 部署优化：识别关键词(部署、生产环境、配置验证、模块修复)，保留业务名称，${autoMode === 'concise' ? '精简描述' : '用正式书面语描述部署内容'}
6. 第三方对接：识别关键词(数字存证、web-view、发票、预览异常)，保留业务名称，${autoMode === 'concise' ? '聚合多场景' : '用正式书面语描述对接内容'}

【处理步骤】
1. 文本分类识别：通过关键词匹配区分工作类型
2. 保留业务关键词：确保原型设计、UI重构、需求文档等业务名称不被删除
3. 同类条目聚合：同一业务/同一类型条目合并，去除重复描述，但保留各自的业务名称
4. 智能生成：${autoMode === 'concise' ? '内容过长时进行精简，去除冗余修饰，仅保留核心动作和业务对象' : '内容过短时用正式书面语扩展描述，仅描述动作本身，不添加效果'}
5. 后置过滤：剔除禁用词汇(落地、闭环、赋能、打通链路、生态、抓手)，替换为(完成、实现、优化、补齐、完善、统一、修复)
6. 统一格式：使用"1. "格式编号，末尾加中文句号

【禁用词汇清单】
第一类禁用：落地、闭环、赋能、打通链路、生态、抓手(替换为：完成、实现、优化、补齐、完善、统一、修复)
第二类禁用：还、同样、也、已经、未来、后续、将、会、效果更好、更加、更直观、更便利、用户体验、得到提升、等表达

输入数据：
${JSON.stringify(reportData, null, 2)}

请返回结构化的JSON格式结果，包含项目名称和润色后的内容列表，例如：
{
  "projects": [
    {
      "projectName": "项目A",
      "items": ["1. 完成XX功能开发。", "2. 优化YY模块。"]
    }
  ]
}
  `.trim();

  const messages = [
    { role: 'system', content: `你是一名专业的周报编辑助手，擅长将口语化工作内容整理为规范的正式书面语，精通中文标点符号规范和错别字修正。处理时必须保留所有业务相关名称和关键词，严禁凭空添加效果描述。请严格按照规范格式输出JSON结果。` },
    { role: 'user', content: prompt }
  ];

  const result = await callAI(messages);

  try {
    const parsed = JSON.parse(result);
    if (parsed && parsed.projects && Array.isArray(parsed.projects)) {
      parsed.projects.forEach(project => {
        if (project.items && Array.isArray(project.items)) {
          project.items = formatOutput(project.items, autoMode);
        }
      });
      return parsed;
    }
    return reportData;
  } catch {
    return reportData;
  }
}

async function standardizeSummary(summaryData) {
  const prompt = `
请对以下周报汇总内容先进行排版规范检查，再按规范格式输出：

排版规范：
1. 一级项目名：独占一行，前方无缩进
2. 二级分类名（如"产品设计"）：前方空2格，独占一行
3. 三级具体内容条目：前方空4格，以"1. "、"2. "、"3. "开头（1位数字+英文点+空格）
4. 每条内容末尾必须以中文句号"。"结尾
5. 每条内容以动词开头（如：完成、优化、调整、开发、修复、梳理、搭建、处理、统一等）
6. 标点符号统一使用中文全角：逗号"，"、句号"。"、引号"\""、括号"（）"
7. 修正中英文混排格式问题（英文用半角，中文用全角）
8. 去除口语化表达，改为书面语
9. 合并同类内容，去除重复信息
10. 修正错别字
11. 项目名与分类之间空一行，分类与首条内容之间不空行，内容条目之间不空行，项目之间空两行

示例格式：
一站式项目

  产品设计
    1. 完成自驾游营地模块全量UI设计，涵盖应用图标、营地列表、搜索列表、营地详情、营地图片等页面，统一应用一站式新UI设计风格，规范列表卡片布局与详情页信息层级，提升模块视觉一致性。
    2. 完成活动场地模块全量UI设计，涵盖应用图标、场地列表、搜索列表、场地详情、场地图片等页面，参考一站式新UI组件规范，优化搜索筛选与场地展示布局，增强用户查找效率。

输入数据：
${JSON.stringify(summaryData, null, 2)}

请严格按以下JSON格式返回结果（不要输出任何额外文本）：
{
  "checkReport": "检查报告内容，列出发现的排版/格式/错别字问题，如没有问题则写'未发现排版规范问题'。",
  "standardizedText": "严格按上述规范排版后的完整周报文本内容，保持清晰的层级结构。"
}
  `.trim();

  const messages = [
    { role: 'system', content: '你是一名专业的周报汇总编辑专家，擅长检查中文排版规范并将多人提交的周报整理成规范统一的团队周报文档。请严格按JSON格式返回结果。' },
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
  const prompt = `
请检查以下文本内容中的问题：

检查范围：
1. 错别字检查
2. 标点符号错误（中英文标点混用）
3. 中英文混排格式问题（英文用半角，中文用全角）
4. 引号、逗号书写格式统一
5. 语句不通顺修正
6. 排版缩进不规范
7. 条目编号格式不规范（应为"1. "格式）
8. 缺少末尾中文句号

输入内容：
${content}

请严格按以下JSON格式返回结果（不要输出任何额外文本）：
{
  "hasIssues": true,
  "issues": [
    { "type": "错别字", "location": "第N行或大致位置", "original": "原文片段", "suggestion": "修正建议" }
  ],
  "summary": "总结描述，如没有问题则写'未发现问题'。"
}
  `.trim();

  const messages = [
    { role: 'system', content: '你是一名专业的中文文本校对专家，擅长检查中文文本中的错别字、标点符号错误、排版格式问题。请严格按JSON格式返回结果。' },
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
  const prompt = `
请对以下文本进行"去AI味"处理，去除AI写作的套路感，但必须保持正式书面语风格：

【严格规则】
1. 保持正式书面语风格：以动词开头，直接陈述动作内容，不口语化
2. 去除AI套路化表达：如"持续推进"、"不断优化"、"全面提升"、"进一步加强"等空泛套话
3. 删除所有凭空添加的效果描述：如提升用户体验、提高便利性、改善视觉效果、效果更好、更加直观、信息更易读、得到提升等
4. 删除所有未来预测：如未来会更XX、将更加XX、后续会XX等
5. 删除所有主观评价：如高效、有效、成功、顺利等
6. 去除口语化连接词：如还、同样、也、已经、啦、吧、之类的表达
7. 不写"完成了XX"，直接写"完成XX"
8. 只保留客观陈述动作和对象，不添加任何修饰
9. 保持原有的业务关键词、项目名称、功能模块名称不丢失
10. 去除重复的修饰词和不必要的副词
11. 句子结构保持简洁，以动词开头直接陈述

写作风格示例：
- "完成服务区排班原型设计、组织原型评审会"，不写"完成了服务区的排班原型设计，还组织了评审会"
- "优化XX页面UI"，不写"优化了XX页面，改善了用户体验"
- "开发XX接口"，不写"开发了XX接口，使数据更加准确"

输入内容：
${content}

请直接返回处理后的文本，不要输出任何额外内容。
  `.trim();

  const messages = [
    { role: 'system', content: '你是一名专业的文案编辑，擅长将AI生成的周报内容修改为简洁、正式的书面语表达，去除空泛套话和凭空添加的效果描述。请直接返回处理后的文本。' },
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
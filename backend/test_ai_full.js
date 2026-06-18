const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const API_KEY = 'sk-zgqyohorzwuezuooyewoqivznixddfxyvfhpwnyuemskvknx';

async function testAI() {
  const summaryData = {
    weekStart: '6.1',
    weekEnd: '6.5',
    projects: [
      {
        "id": 1,
        "name": "一站式项目",
        "items": [
          {
            "type": "category",
            "name": "产品设计",
            "items": [
              {"author": "设计师", "content": "完成自驾游营地模块全量UI设计，涵盖应用图标、营地列表、搜索列表、营地详情、营地图片等页面，统一应用一站式新UI设计风格，规范列表卡片布局与详情页信息层级，提升模块视觉一致性。"},
              {"author": "设计师", "content": "完成活动场地模块全量UI设计，涵盖应用图标、场地列表、搜索列表、场地详情、场地图片等页面，参考一站式新UI组件规范，优化搜索筛选与场地展示布局，增强用户查找效率。"}
            ]
          }
        ]
      }
    ],
    currentText: "一站式项目\n\n  产品设计\n    1. 完成自驾游营地模块全量UI设计...\n    2. 完成活动场地模块全量UI设计..."
  };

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

  const headers = {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  };

  const body = {
    model: 'Qwen/Qwen2.5-72B-Instruct',
    messages: messages,
    temperature: 0.7,
    max_tokens: 4096
  };

  try {
    console.log('正在调用AI API...');
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(body)
    });

    console.log('HTTP状态:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('API请求失败:', errorText);
      return;
    }

    const result = await response.json();
    console.log('AI返回结果:', JSON.stringify(result, null, 2));
    
    const content = result.choices?.[0]?.message?.content;
    if (content) {
      console.log('AI响应内容:', content);
      
      try {
        const parsed = JSON.parse(content);
        console.log('解析后的checkReport:', parsed.checkReport);
        console.log('解析后的standardizedText:', parsed.standardizedText);
      } catch (e) {
        console.error('JSON解析失败:', e);
        console.log('尝试提取JSON...');
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          console.log('提取到的JSON:', jsonMatch[0]);
          try {
            const parsed = JSON.parse(jsonMatch[0]);
            console.log('解析成功:', parsed);
          } catch (e2) {
            console.error('提取后解析仍然失败:', e2);
          }
        }
      }
    }
  } catch (error) {
    console.error('调用AI时出错:', error);
  }
}

testAI();
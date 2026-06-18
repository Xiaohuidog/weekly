const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const API_KEY = 'sk-zgqyohorzwuezuooyewoqivznixddfxyvfhpwnyuemskvknx';

async function testAI() {
  const prompt = `
请对以下周报汇总内容先进行排版规范检查，再按规范格式输出：

排版规范：
1. 一级项目名：独占一行，前方无缩进
2. 二级分类名（如"产品设计"）：前方空2格，独占一行
3. 三级具体内容条目：前方空4格，以"1. "、"2. "、"3. "开头（1位数字+英文点+空格）
4. 每条内容末尾必须以中文句号"。"结尾
5. 每条内容以动词开头（如：完成、优化、调整、开发、修复、梳理、搭建、处理、统一等）

输入数据：
{
  "projects": [
    {
      "name": "一站式项目",
      "items": [
        {
          "name": "产品设计",
          "items": [
            {"content": "完成自驾游营地模块UI设计"},
            {"content": "优化活动场地搜索页面"}
          ]
        }
      ]
    }
  ]
}

请严格按以下JSON格式返回结果（不要输出任何额外文本）：
{
  "checkReport": "检查报告内容",
  "standardizedText": "规范后的周报文本"
}
  `.trim();

  const messages = [
    { role: 'system', content: '你是一名专业的周报汇总编辑专家。请严格按JSON格式返回结果。' },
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
    }
  } catch (error) {
    console.error('调用AI时出错:', error);
  }
}

testAI();
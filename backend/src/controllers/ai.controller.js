const { polishWeeklyReport, standardizeSummary, checkErrors, deAI } = require('../services/ai.service');

async function polish(req, res) {
  try {
    const { reportData, mode } = req.body;
    
    if (!reportData || !reportData.projects || !Array.isArray(reportData.projects)) {
      return res.status(400).json({ error: '无效的输入数据' });
    }

    const result = await polishWeeklyReport(reportData, mode);
    res.json({ result });
  } catch (error) {
    console.error('AI polish error:', error);
    res.status(500).json({ error: 'AI 润色失败，请稍后重试' });
  }
}

async function standardize(req, res) {
  try {
    const { summaryData } = req.body;
    
    if (!summaryData) {
      return res.status(400).json({ error: '无效的输入数据' });
    }

    console.log('AI standardize input:', JSON.stringify(summaryData, null, 2));
    
    const result = await standardizeSummary(summaryData);
    
    console.log('AI standardize result:', JSON.stringify(result, null, 2));
    console.log('AI standardize result type:', typeof result);
    console.log('AI standardize has standardizedText:', 'standardizedText' in result);
    console.log('AI standardize standardizedText value:', result.standardizedText);
    
    res.json({ result });
  } catch (error) {
    console.error('AI standardize error:', error);
    res.status(500).json({ error: 'AI 规范处理失败，请稍后重试' });
  }
}

async function check(req, res) {
  try {
    const { content } = req.body;
    
    if (!content) {
      return res.status(400).json({ error: '无效的输入数据' });
    }

    const result = await checkErrors(content);
    res.json({ result });
  } catch (error) {
    console.error('AI check error:', error);
    res.status(500).json({ error: 'AI 查错失败，请稍后重试' });
  }
}

async function removeAI(req, res) {
  try {
    const { content } = req.body;
    
    if (!content) {
      return res.status(400).json({ error: '无效的输入数据' });
    }

    const result = await deAI(content);
    res.json({ result });
  } catch (error) {
    console.error('AI deAI error:', error);
    res.status(500).json({ error: '去AI味处理失败，请稍后重试' });
  }
}

module.exports = {
  polish,
  standardize,
  check,
  removeAI
};
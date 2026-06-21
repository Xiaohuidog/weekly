const { polishWeeklyReport, polishWeeklyReportStream, standardizeSummary, checkErrors, deAI } = require('../services/ai.service');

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

async function polishStream(req, res) {
  try {
    const { reportData, mode } = req.body;
    if (!reportData || !reportData.projects || !Array.isArray(reportData.projects)) {
      return res.status(400).json({ error: '无效的输入数据' });
    }

    // 禁用所有缓冲，确保 SSE 事件实时到达客户端
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform, must-revalidate');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.flushHeaders();

    // 心跳：每 15 秒发送一个空 data 事件，防止代理/负载均衡断开长连接
    const heartbeat = setInterval(() => {
      try {
        res.write('data: {"type":"heartbeat"}\n\n');
        if (typeof res.flush === 'function') res.flush();
      } catch (e) { clearInterval(heartbeat); }
    }, 5000);

    const abortController = new AbortController();
    req.on('close', () => {
      clearInterval(heartbeat);
      try { abortController.abort(); } catch (e) {}
    });

    // 立即发送 start，让前端知道"连接已建立，正在处理"
    res.write(`data: ${JSON.stringify({ type: 'start' })}\n\n`);
    if (typeof res.flush === 'function') res.flush();

    const result = await polishWeeklyReportStream(
      reportData,
      mode,
      (partialJSON) => {
        try {
          res.write(`data: ${JSON.stringify({ type: 'chunk', text: partialJSON })}\n\n`);
          if (typeof res.flush === 'function') res.flush();
        } catch (e) {}
      },
      abortController.signal
    );

    clearInterval(heartbeat);
    res.write(`data: ${JSON.stringify({ type: 'done', result })}\n\n`);
    if (typeof res.flush === 'function') res.flush();
    res.end();
  } catch (error) {
    console.error('AI polishStream error:', error);
    try {
      res.write(`data: ${JSON.stringify({ type: 'error', message: error.message || 'AI 润色失败，请稍后重试' })}\n\n`);
      if (typeof res.flush === 'function') res.flush();
    } catch (e) {}
    res.end();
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
  polishStream,
  standardize,
  check,
  removeAI
};
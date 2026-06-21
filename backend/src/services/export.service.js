const PDFDocument = require('pdfkit');
const fontkit = require('fontkit');
const { exec } = require('child_process');
const PizZip = require('pizzip');
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');

function escapeXml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function stripTrailingPunctuation(str) {
  return String(str || '').replace(/[。？！；：，,;:\s]+$/, '').trim();
}

function stripNumberingPrefix(str) {
  return String(str || '').replace(/^\s*\d+[.、\s]+/, '').trim();
}

function generateWordDocument(summaryData) {
  return new Promise((resolve, reject) => {
    try {
      const zip = new PizZip();

      zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`);

      zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`);

      zip.folder('word');
      zip.folder('word/_rels');
      zip.folder('docProps');

      zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);

      zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>周报</dc:title>
<dc:creator>Weekly Report System</dc:creator>
<cp:lastModifiedBy>Weekly Report System</dc:lastModifiedBy>
<dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:modified>
</cp:coreProperties>`);

      zip.file('docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
<Application>Weekly Report System</Application>
</Properties>`);

      zip.file('word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:style w:type="paragraph" w:default="1" w:styleId="Normal">
<w:name w:val="Normal"/>
<w:qFormat/>
<w:pPr><w:widowControl w:val="0"/><w:jc w:val="both"/></w:pPr>
<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:sz w:val="22"/></w:rPr>
</w:style>
<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont">
<w:name w:val="Default Paragraph Font"/>
<w:semiHidden/>
</w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal">
<w:name w:val="Normal Table"/>
<w:semiHidden/>
</w:style>
</w:styles>`);

      let docParts = [];

      // 主标题 - 加粗，sz=52 (26pt)
      const titleText = '项目工作周报(' + String(summaryData.weekStart || '').replace(/[；：,，。、\s]+/g, '') + '-' + String(summaryData.weekEnd || '').replace(/[；：,，。、\s]+/g, '') + ')';
      docParts.push(`<w:p><w:pPr><w:spacing w:before="480" w:after="480" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:jc w:val="left"/></w:pPr><w:r><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="52"/></w:rPr><w:t>${escapeXml(titleText)}</w:t></w:r></w:p>`);

      // 项目和内容
      summaryData.projects.forEach((project) => {
        // 一级项目名 - 加粗，sz=32 (16pt)，outlineLvl=1
        docParts.push(`<w:p><w:pPr><w:spacing w:before="320" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/></w:pPr><w:r><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">${escapeXml(stripTrailingPunctuation(project.name))}</w:t></w:r></w:p>`);

        const categories = project.items || project.categories || [];
        categories.forEach((category, cIdx) => {
          // 二级项目/分类名 - 加粗，sz=30 (15pt)，outlineLvl=2，带"1. "编号
          docParts.push(`<w:p><w:pPr><w:spacing w:before="300" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:jc w:val="left"/><w:outlineLvl w:val="2"/></w:pPr><w:r><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="30"/></w:rPr><w:t xml:space="preserve">${escapeXml((cIdx + 1) + '. ' + stripTrailingPunctuation(category.name))}</w:t></w:r></w:p>`);

          // 内容项 - 正常，sz=22 (11pt)，带缩进 left=635 hanging=425，spacing before=120 after=120
          (category.items || []).forEach((item, iIdx) => {
            let cleanContent = stripNumberingPrefix(String(item.content || ''));
            cleanContent = String(cleanContent).replace(/[。？！；：，,;\s]+$/, '').trim();
            if (cleanContent) cleanContent += '。';
            docParts.push(`<w:p><w:pPr><w:spacing w:before="120" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="635" w:hanging="425"/><w:jc w:val="left"/></w:pPr><w:r><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${escapeXml((iIdx + 1) + '. ' + cleanContent)}</w:t></w:r></w:p>`);
          });
        });
      });

      // 文档结尾
      const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
${docParts.join('\n')}
<w:sectPr><w:pgSz w:w="11905" w:h="16840"/><w:pgMar w:top="1440" w:right="1800" w:bottom="1440" w:left="1800" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>
</w:body>
</w:document>`;

      zip.file('word/document.xml', documentXml);

      const buffer = Buffer.from(zip.generate({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } }));
      resolve(buffer);
    } catch (error) {
      console.error('generateWordDocument error:', error);
      reject(error);
    }
  });
}

async function generatePDFDocument(summaryData) {
  const puppeteer = require('puppeteer');
  
  try {
    const titleText = '项目工作周报(' + (summaryData.weekStart || '') + '-' + (summaryData.weekEnd || '') + ')';
    
    let htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @font-face {
      font-family: 'PingFang SC';
      src: local('PingFang SC'), local('Microsoft YaHei'), local('SimHei');
    }
    body {
      font-family: 'PingFang SC', 'Microsoft YaHei', 'SimHei', sans-serif;
      font-size: 12px;
      line-height: 1.8;
      color: #333;
    }
    .title {
      font-size: 18px;
      font-weight: bold;
      text-align: center;
      margin-bottom: 20px;
      padding-bottom: 15px;
      border-bottom: 2px solid #333;
    }
    .project {
      font-size: 14px;
      font-weight: bold;
      margin-top: 20px;
      margin-bottom: 12px;
      color: #222;
    }
    .section {
      font-size: 12px;
      font-weight: bold;
      margin-top: 12px;
      margin-bottom: 6px;
      color: #444;
    }
    .item {
      font-size: 11px;
      margin-left: 24px;
      margin-bottom: 5px;
      text-align: justify;
      color: #555;
    }
  </style>
</head>
<body>
  <div class="title">${escapeHtml(titleText)}</div>`;

    summaryData.projects.forEach((project) => {
      htmlContent += `<div class="project">【${escapeHtml(stripTrailingPunctuation(project.name))}】</div>`;
      
      const sections = project.items || project.categories || [];
      sections.forEach((section, idx) => {
        htmlContent += `<div class="section">${idx + 1}. ${escapeHtml(stripTrailingPunctuation(section.name))}</div>`;
        
        (section.items || []).forEach((item, itemIdx) => {
          let cleanContent = stripNumberingPrefix(String(item.content || ''));
          if (cleanContent && !cleanContent.endsWith('。') && !cleanContent.endsWith('！') && !cleanContent.endsWith('？')) {
            cleanContent += '。';
          }
          htmlContent += `<div class="item">${itemIdx + 1}. ${escapeHtml(cleanContent)}</div>`;
        });
      });
    });

    htmlContent += `
</body>
</html>`;

    const browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--font-render-hinting=none',
        '--disable-features=VizDisplayCompositor'
      ],
      timeout: 30000
    });
    
    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'domcontentloaded', timeout: 10000 });
    
    const pdfBuffer = await page.pdf({
      format: 'A4',
      margin: {
        top: '20mm',
        bottom: '20mm',
        left: '15mm',
        right: '15mm'
      },
      printBackground: true
    });
    
    await browser.close();
    
    return pdfBuffer;
  } catch (error) {
    console.error('generatePDFDocument error:', error);
    throw error;
  }
}

module.exports = {
  generateWordDocument,
  generatePDFDocument
};

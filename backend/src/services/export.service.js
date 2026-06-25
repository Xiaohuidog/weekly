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

          // 内容项 - 使用制表位固定正文列，避免双位数编号导致正文起点不齐
          (category.items || []).forEach((item, iIdx) => {
            let cleanContent = stripNumberingPrefix(String(item.content || ''));
            cleanContent = String(cleanContent).replace(/[。？！；：，,;\s]+$/, '').trim();
            if (cleanContent) cleanContent += '。';
            docParts.push(`<w:p><w:pPr><w:spacing w:before="120" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="620" w:hanging="450"/><w:tabs><w:tab w:val="left" w:pos="620"/></w:tabs><w:jc w:val="left"/></w:pPr><w:r><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:sz w:val="22"/></w:rPr><w:t>${escapeXml((iIdx + 1) + '.')}</w:t><w:tab/><w:t xml:space="preserve">${escapeXml(cleanContent)}</w:t></w:r></w:p>`);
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
  return new Promise((resolve, reject) => {
    try {
      const chunks = [];
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        bufferPages: true,
        info: {
          Title: '项目工作周报',
          Creator: 'Weekly Report System'
        }
      });

      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const fontPath = path.join(__dirname, '..', '..', 'fonts', 'SourceHanSansSC.ttf');
      if (fs.existsSync(fontPath)) {
        doc.registerFont('SourceHanSansSC', fontPath);
        doc.font('SourceHanSansSC');
      }

      const titleText = '项目工作周报(' + (summaryData.weekStart || '') + '-' + (summaryData.weekEnd || '') + ')';
      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

      function pageBottom() {
        return doc.page.height - doc.page.margins.bottom;
      }

      function ensureSpace(requiredHeight) {
        const usableHeight = doc.page.height - doc.page.margins.top - doc.page.margins.bottom;
        const required = Math.min(requiredHeight, usableHeight);
        if (doc.y + required > pageBottom() && doc.y > doc.page.margins.top + 4) {
          doc.addPage();
        }
      }

      function cleanItemContent(item) {
        let cleanContent = typeof item === 'string' ? item : String(item.content || '');
        cleanContent = stripNumberingPrefix(cleanContent).replace(/[。？！；：，,;\s]+$/, '').trim();
        if (cleanContent) cleanContent += '。';
        return cleanContent;
      }

      function drawBoldText(text, options = {}, offset = 0.35) {
        const x = options.x ?? doc.x;
        const y = options.y ?? doc.y;
        const textOptions = { ...options };
        delete textOptions.x;
        delete textOptions.y;

        doc.text(text, x, y, textOptions);
        const endY = doc.y;
        doc.text(text, x + offset, y, textOptions);
        doc.y = endY;
        return doc;
      }

      function drawNumberedText(numberText, contentText) {
        const baseX = doc.page.margins.left + 22;
        const numberWidth = 20;
        const gap = 4;
        const contentX = baseX + numberWidth + gap;
        const contentWidth = pageWidth - 44;

        doc.fontSize(11).fillColor('#444');
        const contentHeight = doc.heightOfString(contentText, {
          width: contentWidth,
          lineGap: 4
        });
        ensureSpace(contentHeight + 8);

        const startY = doc.y;
        doc.text(numberText, baseX, startY, {
          width: numberWidth,
          lineBreak: false
        });
        doc.text(contentText, contentX, startY, {
          width: contentWidth,
          lineGap: 4
        });
        doc.moveDown(0.15);
      }

      doc.fontSize(18).fillColor('#111');
      drawBoldText(titleText, {
        x: doc.page.margins.left,
        y: doc.y,
        width: pageWidth,
        align: 'center'
      }, 0.45).moveDown(0.6);

      doc
        .moveTo(doc.page.margins.left, doc.y)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y)
        .strokeColor('#333')
        .lineWidth(1)
        .stroke()
        .moveDown(1);

      const projects = Array.isArray(summaryData.projects) ? summaryData.projects : [];
      if (projects.length === 0) {
        doc.fontSize(12).fillColor('#666').text('暂无可导出的周报内容。');
      }

      projects.forEach((project) => {
        const projectName = stripTrailingPunctuation(project.name || project.projectName || '未命名项目');
        doc.fontSize(15).fillColor('#111');
        ensureSpace(58);
        drawBoldText(projectName, {
          x: doc.page.margins.left,
          y: doc.y,
          width: pageWidth,
          continued: false
        }, 0.4).moveDown(0.4);

        const sections = Array.isArray(project.items) ? project.items : (Array.isArray(project.categories) ? project.categories : []);
        sections.forEach((section, idx) => {
          const sectionName = stripTrailingPunctuation(section.name || section.category || '内容');
          const items = (Array.isArray(section.items) ? section.items : [])
            .map(cleanItemContent)
            .filter(Boolean);

          doc.fontSize(12).fillColor('#222');
          const firstItemHeight = items[0]
            ? doc.heightOfString(items[0], { width: pageWidth - 44, lineGap: 4 })
            : 0;
          ensureSpace(34 + Math.min(firstItemHeight, 72));
          drawBoldText(`${idx + 1}. ${sectionName}`, {
            x: doc.page.margins.left,
            y: doc.y,
            width: pageWidth,
            indent: 12
          }, 0.35).moveDown(0.2);

          items.forEach((cleanContent, itemIdx) => {
            drawNumberedText(`${itemIdx + 1}.`, cleanContent);
          });

          doc.moveDown(0.2);
        });

        doc.moveDown(0.7);
      });

      doc.end();
    } catch (error) {
      console.error('generatePDFDocument error:', error);
      reject(error);
    }
  });
}

module.exports = {
  generateWordDocument,
  generatePDFDocument
};

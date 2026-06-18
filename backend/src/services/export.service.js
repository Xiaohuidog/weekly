const PDFDocument = require('pdfkit');
const PizZip = require('pizzip');
const { Buffer } = require('buffer');

function escapeXml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const RPR_TITLE = '<w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="52"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr>';
const PPR_TITLE = '<w:pPr><w:spacing w:before="480" w:after="480" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="52"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr>';

const RPR_PROJECT = '<w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="32"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr>';
const PPR_PROJECT = '<w:pPr><w:spacing w:before="320" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="32"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr>';

const RPR_CATEGORY = '<w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="30"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr>';
const PPR_CATEGORY = '<w:pPr><w:spacing w:before="300" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:jc w:val="left"/><w:outlineLvl w:val="2"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="30"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr>';

const RPR_CONTENT = '<w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:sz w:val="22"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr>';
const PPR_CONTENT = '<w:pPr><w:spacing w:before="200" w:after="200" w:line="288" w:lineRule="auto"/><w:ind w:left="0" w:firstLine="480"/><w:jc w:val="both"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:sz w:val="22"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr>';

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
<cp:lastModifiedBy>Weekly Report System</cp:lastModifiedBy>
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

      // 主标题 - 居左，加粗，26pt
      docParts.push(`<w:p><w:pPr><w:spacing w:before="480" w:after="480" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="52"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr><w:r>${RPR_TITLE}<w:t xml:space="preserve">${escapeXml('项目工作周报（' + summaryData.weekStart + '-' + summaryData.weekEnd + '）')}</w:t></w:r></w:p>`);

      // 项目和内容
      summaryData.projects.forEach((project, pIdx) => {
        // 项目名 - 加粗，16pt
        docParts.push(`<w:p><w:pPr><w:spacing w:before="320" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="32"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr><w:r>${RPR_PROJECT}<w:t xml:space="preserve">${escapeXml(project.name)}</w:t></w:r></w:p>`);

        const categories = project.items || project.categories || [];
        categories.forEach((category, cIdx) => {
          // 分类名 - 加粗，15pt
          docParts.push(`<w:p><w:pPr><w:spacing w:before="300" w:after="120" w:line="288" w:lineRule="auto"/><w:ind w:left="0"/><w:jc w:val="left"/><w:outlineLvl w:val="2"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:b/><w:sz w:val="30"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr><w:r>${RPR_CATEGORY}<w:t xml:space="preserve">${escapeXml((cIdx + 1) + '. ' + category.name)}</w:t></w:r></w:p>`);

          // 内容项 - 正常，11pt，带编号
          (category.items || []).forEach((item, iIdx) => {
            const cleanContent = String(item.content || '').replace(/^\s*\d+[.、\s]+/, '').trim();
            docParts.push(`<w:p><w:pPr><w:spacing w:before="200" w:after="200" w:line="288" w:lineRule="auto"/><w:ind w:left="480"/><w:jc w:val="left"/><w:rPr><w:rFonts w:hint="eastAsia" w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="等线" w:cs="Arial"/><w:sz w:val="22"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:pPr><w:r>${RPR_CONTENT}<w:t xml:space="preserve">${escapeXml((iIdx + 1) + '. ' + cleanContent)}</w:t></w:r></w:p>`);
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

function generatePDFDocument(summaryData) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50
      });

      const buffers = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(buffers);
        resolve(pdfBuffer);
      });
      doc.on('error', reject);

      // 使用支持中文的字体
      const cnFontPath = '/Library/Fonts/Arial Unicode.ttf';
      const cnFont = require('fs').existsSync(cnFontPath) ? cnFontPath : 'Helvetica';

      // 主标题 - 左对齐，26pt，加粗
      doc.fontSize(26).font('Helvetica-Bold');
      if (cnFont !== 'Helvetica') {
        doc.registerFont('cn-bold', cnFont);
        doc.font('cn-bold');
      }
      doc.text(`项目工作周报（${summaryData.weekStart}-${summaryData.weekEnd}）`);
      doc.moveDown(1.5);

      summaryData.projects.forEach((project, pIdx) => {
        // 项目名 - 16pt，加粗
        if (cnFont !== 'Helvetica') {
          doc.font('cn-bold');
        }
        doc.fontSize(16).text(project.name);
        doc.moveDown(0.5);

        const sections = project.items || project.categories || [];
        sections.forEach((section, idx) => {
          // 分类名 - 15pt，加粗
          doc.fontSize(15).text(`${idx + 1}. ${section.name}`);
          doc.moveDown(0.3);

          // 内容项 - 11pt，左缩进，带编号
          doc.fontSize(11);
          (section.items || []).forEach((item, itemIdx) => {
            const cleanContent = String(item.content || '').replace(/^\s*\d+[.、\s]+/, '').trim();
            doc.text(`${itemIdx + 1}. ${cleanContent}`, {
              indent: 20,
              align: 'left'
            });
          });

          doc.moveDown(1);
        });

        doc.moveDown(1);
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

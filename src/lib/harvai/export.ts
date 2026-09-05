import type { HarvDocument } from "./types";

export interface ExportOverrides {
  title?: string;
  sections?: { heading: string; body: string }[];
}

export function docxFileName(doc: HarvDocument, overrides: ExportOverrides = {}) {
  const title = overrides.title ?? doc.title;
  return `${doc.id}_v${doc.version}_${title.replace(/[^\w]+/g, "_")}.docx`;
}

/** Builds a real .docx (Open XML) file in the browser and triggers a download. */
export async function exportDocx(doc: HarvDocument, overrides: ExportOverrides = {}) {
  const { blob, fileName } = await buildDocxBlob(doc, overrides);
  downloadBlob(blob, fileName);
  return fileName;
}

/** Builds the .docx as a Blob without downloading it (used for email attachments). */
export async function buildDocxBlob(doc: HarvDocument, overrides: ExportOverrides = {}) {
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel,
    AlignmentType,
    Table,
    TableRow,
    TableCell,
    WidthType,
    BorderStyle,
    ShadingType,
    Header,
    Footer,
    PageNumber,
  } = await import("docx");

  const title = overrides.title ?? doc.title;
  const sections = (overrides.sections ?? doc.sections).map((s) => ({
    heading: s.heading,
    body: s.body,
  }));

  const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
  const borders = { top: border, bottom: border, left: border, right: border };

  const metaRow = (label: string, value: string) =>
    new TableRow({
      children: [
        new TableCell({
          borders,
          width: { size: 3000, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          shading: { fill: "F2F5F7", type: ShadingType.CLEAR },
          children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 18 })] })],
        }),
        new TableCell({
          borders,
          width: { size: 6360, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({ children: [new TextRun({ text: value || "—", size: 18 })] })],
        }),
      ],
    });

  const signatureBlock: InstanceType<typeof Paragraph>[] = [];
  if (doc.zsSignature) {
    signatureBlock.push(
      new Paragraph({ text: "", spacing: { before: 240 } }),
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("Execution")] }),
      new Paragraph({
        children: [
          new TextRun({ text: "Signed for and on behalf of ZS: ", size: 20 }),
          new TextRun({ text: doc.zsSignature.name, bold: true, size: 20 }),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `${doc.zsSignature.title} · ${doc.zsSignature.date} · ${doc.zsSignature.method} signature`,
            size: 18,
            italics: true,
          }),
        ],
      }),
    );
  }
  if (doc.clientCopy) {
    signatureBlock.push(
      new Paragraph({
        children: [
          new TextRun({ text: "Client-signed copy on file: ", size: 20 }),
          new TextRun({ text: doc.clientCopy.fileName, bold: true, size: 20 }),
        ],
      }),
    );
  }

  const wordDocument = new Document({
    styles: {
      default: { document: { run: { font: "Arial", size: 22 } } },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 30, bold: true, font: "Arial", color: "10243F" },
          paragraph: { spacing: { before: 240, after: 200 }, outlineLevel: 0 },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 24, bold: true, font: "Arial", color: "10243F" },
          paragraph: { spacing: { before: 200, after: 120 }, outlineLevel: 1 },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `HarvAI · ${doc.id} · ${doc.confidentiality}`,
                    size: 16,
                    color: "6B7A8C",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: "Page ", size: 16, color: "6B7A8C" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "6B7A8C" }),
                  new TextRun({ text: ` · Version ${doc.version} · ${doc.status}`, size: 16, color: "6B7A8C" }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun(title)],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: `${doc.docType} · ${doc.client} · ${doc.project} (${doc.projectCode})`,
                size: 18,
                color: "6B7A8C",
              }),
            ],
          }),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            columnWidths: [3000, 6360],
            rows: [
              metaRow("Document ID", doc.id),
              metaRow("Version", doc.version),
              metaRow("Status", doc.status),
              metaRow("Counterparty", doc.counterparty),
              metaRow("Jurisdiction", doc.jurisdiction),
              metaRow("Effective date", doc.effectiveDate),
              metaRow("Expiration date", doc.expirationDate),
              metaRow("Confidentiality", doc.confidentiality),
            ],
          }),
          new Paragraph({ text: "", spacing: { after: 240 } }),
          ...sections.flatMap((s) => [
            new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(s.heading)] }),
            ...s.body.split(/\n+/).map(
              (line) =>
                new Paragraph({
                  spacing: { after: 120, line: 300 },
                  children: [new TextRun({ text: line, size: 22 })],
                }),
            ),
          ]),
          ...signatureBlock,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(wordDocument);
  return { blob, fileName: docxFileName(doc, overrides) };
}

/** Base64 payload for server-side email attachments. */
export async function docxAttachment(doc: HarvDocument, overrides: ExportOverrides = {}) {
  const { blob, fileName } = await buildDocxBlob(doc, overrides);
  const buf = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < buf.length; i += 1) binary += String.fromCharCode(buf[i]!);
  return { fileName, contentBase64: btoa(binary) };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Simple PDF-substitute: exports the record summary as a printable HTML file. */
export function exportSummary(doc: HarvDocument) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${doc.id}</title>
<style>body{font-family:Arial,sans-serif;max-width:760px;margin:40px auto;color:#10243F}
h1{font-size:20px}h2{font-size:14px;margin-top:24px}td{padding:4px 10px;border:1px solid #ccd}
table{border-collapse:collapse;font-size:12px}p{font-size:13px;line-height:1.6}</style></head><body>
<h1>${doc.title}</h1><p>${doc.id} · ${doc.docType} · v${doc.version} · ${doc.status}</p>
<table><tbody>
<tr><td><b>Client</b></td><td>${doc.client}</td></tr>
<tr><td><b>Project</b></td><td>${doc.project} (${doc.projectCode})</td></tr>
<tr><td><b>Counterparty</b></td><td>${doc.counterparty}</td></tr>
<tr><td><b>Confidentiality</b></td><td>${doc.confidentiality}</td></tr>
</tbody></table>
${doc.sections.map((s) => `<h2>${s.heading}</h2><p>${s.body}</p>`).join("")}
</body></html>`;
  downloadBlob(new Blob([html], { type: "text/html" }), `${doc.id}_summary.html`);
}

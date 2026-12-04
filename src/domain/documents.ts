import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import type { DocumentKind, Employee, MasterData } from "./types";
import { isSalaryFilled } from "./salary";

export interface DocField {
  label: string;
  value: string;
}

export interface RiskGap {
  id: string;
  label: string;
  remedy: string;
}

/** 对照离职风控台载入主数据后的初始证据：情形仍是试用期不符合录用条件，只有录用条件确认书默认未勾选。 */
export const LOADED_RISK_GAPS: RiskGap[] = [
  {
    id: "offer_conditions",
    label: "录用条件确认书（员工签字）",
    remedy: "补齐员工签字的录用条件确认书，写明岗位、考核标准和不符合即解除。",
  },
];

export const DOCUMENTS: Array<{ kind: DocumentKind; title: string; attachments: string[] }> = [
  {
    kind: "offer_terms",
    title: "录用条件确认书",
    attachments: ["录用条件确认书（员工签字）"],
  },
  {
    kind: "pip",
    title: "绩效改进计划通知书",
    attachments: ["岗位职责与考核标准", "不能胜任的首次考核记录", "培训或调岗记录", "改进后的再次考核"],
  },
  {
    kind: "warning",
    title: "违纪书面警告",
    attachments: ["规章制度签收或培训记录", "违纪事实证据"],
  },
  {
    kind: "mutual",
    title: "协商一致解除劳动合同协议书",
    attachments: ["协商解除协议（员工本人签字）"],
  },
];

function blank(value: string | null | undefined): string {
  const text = value?.trim() ?? "";
  return text ? text : "未填";
}

function money(employee: Employee): string {
  if (!isSalaryFilled(employee.monthly_salary, employee.status)) return "未填";
  return `${employee.monthly_salary!.toFixed(2)} 元`;
}

export function documentFields(master: MasterData, employee: Employee): DocField[] {
  const dept = master.departments.find((item) => item.dept_id === employee.dept_id)?.name;
  const position = master.positions.find((item) => item.position_id === employee.position_id)?.name;
  return [
    { label: "姓名", value: blank(employee.name) },
    { label: "工号", value: blank(employee.emp_id) },
    { label: "部门", value: blank(dept) },
    { label: "岗位", value: blank(position) },
    { label: "用工主体", value: blank(employee.legal_entity_name) },
    { label: "入职日", value: blank(employee.hire_date) },
    { label: "月薪", value: money(employee) },
    { label: "试用期届满日", value: blank(employee.probation_end_date) },
  ];
}

export function fieldMap(fields: DocField[]): Record<string, string> {
  return Object.fromEntries(fields.map((field) => [field.label, field.value]));
}

function lineOf(fields: DocField[], label: string): string {
  return fields.find((field) => field.label === label)?.value ?? "未填";
}

export function documentBody(kind: DocumentKind, fields: DocField[], gaps: RiskGap[]): string[] {
  const name = lineOf(fields, "姓名");
  const empId = lineOf(fields, "工号");
  const dept = lineOf(fields, "部门");
  const position = lineOf(fields, "岗位");
  const entity = lineOf(fields, "用工主体");
  const hire = lineOf(fields, "入职日");
  const salary = lineOf(fields, "月薪");
  const probationEnd = lineOf(fields, "试用期届满日");
  const doc = DOCUMENTS.find((item) => item.kind === kind)!;
  const gapLines = gaps.map((gap) => `缺失：${gap.label}。${gap.remedy}`);
  const attach = doc.attachments.map((item) => `待核对材料：${item}`);
  const common = [
    entity,
    doc.title,
    `员工 ${name}，工号 ${empId}。`,
    `部门 ${dept}，岗位 ${position}。`,
    `入职日 ${hire}，月薪 ${salary}。`,
    `试用期届满日 ${probationEnd}。`,
  ];
  if (kind === "offer_terms") {
    return [
      ...common,
      "本人确认：已经阅读并理解本岗位的录用条件，包括岗位职责、考核标准和不符合录用条件时用人单位可以依法解除劳动合同。",
      "本确认书只用于留存告知和签收，不表示已经作出解除决定。",
      ...gapLines,
      ...attach,
    ];
  }
  if (kind === "pip") {
    return [
      ...common,
      "现通知你进入绩效改进。改进期间应完成岗位说明书中的工作标准。改进结束前会再次考核。",
      "本通知不表示已经认定不能胜任，也不表示已经解除劳动合同。",
      ...gapLines,
      ...attach,
    ];
  }
  if (kind === "warning") {
    return [
      ...common,
      "现就相关行为提出书面警告。请在收到本警告后按规章制度纠正。具体事实、时间和制度条款由经办人附在本警告之后，未附上的不要自行编造。",
      "本警告不是解除通知。",
      ...gapLines,
      ...attach,
    ];
  }
  return [
    ...common,
    "经双方协商，同意解除劳动合同。补偿金额、支付时间和交接安排以双方最终签字页为准。未填写的项目保持「未填」，不得写成 0。",
    "生成本协议稿不会办理解除，也不会清除保护标记。保护期内是否可以解除，须人工另行判断。",
    ...gapLines,
    ...attach,
    "员工签字：____________    用人单位盖章：____________",
  ];
}

export function documentPlainText(kind: DocumentKind, fields: DocField[], gaps: RiskGap[]): string {
  const doc = DOCUMENTS.find((item) => item.kind === kind)!;
  const entity = lineOf(fields, "用工主体");
  return [
    entity,
    doc.title,
    ...documentBody(kind, fields, gaps).slice(2),
    "页脚：本页由人事本地工作台在本机生成。著作权人李维天。仅供内部留痕。",
  ].join("\n");
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function paragraph(text: string, bold = false): string {
  const weight = bold ? "<w:b/>" : "";
  return `<w:p><w:pPr><w:spacing w:after="160"/></w:pPr><w:r><w:rPr>${weight}<w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

export function documentXml(kind: DocumentKind, fields: DocField[], gaps: RiskGap[]): string {
  const lines = documentPlainText(kind, fields, gaps).split("\n");
  const body = lines.map((line, index) => paragraph(line, index < 2)).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body>
</w:document>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let crc = index;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    table[index] = crc >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function u16(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >> 8) & 0xff]);
}

function u32(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff]);
}

export function zipStore(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = new TextEncoder().encode(file.name);
    const crc = crc32(file.data);
    const local = concat([
      u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
      u32(crc), u32(file.data.length), u32(file.data.length), u16(name.length), u16(0),
      name, file.data,
    ]);
    const central = concat([
      u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
      u32(crc), u32(file.data.length), u32(file.data.length), u16(name.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(offset), name,
    ]);
    offset += local.length;
    locals.push(local);
    centrals.push(central);
  }
  const central = concat(centrals);
  const end = concat([
    u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(central.length), u32(offset), u16(0),
  ]);
  return concat([...locals, central, end]);
}

function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

export function buildDocx(kind: DocumentKind, fields: DocField[], gaps: RiskGap[]): Uint8Array {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`;
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:creator>李维天</dc:creator>
  <dc:title>${escapeXml(DOCUMENTS.find((item) => item.kind === kind)?.title ?? "文书")}</dc:title>
</cp:coreProperties>`;
  return zipStore([
    { name: "[Content_Types].xml", data: utf8(contentTypes) },
    { name: "_rels/.rels", data: utf8(rels) },
    { name: "word/document.xml", data: utf8(documentXml(kind, fields, gaps)) },
    { name: "docProps/core.xml", data: utf8(core) },
  ]);
}

function wrapToWidth(text: string, font: { widthOfTextAtSize(value: string, size: number): number }, size: number, maxWidth: number): string[] {
  if (!text) return [""];
  const lines: string[] = [];
  let current = "";
  for (const char of text) {
    const next = current + char;
    if (current && font.widthOfTextAtSize(next, size) > maxWidth) {
      lines.push(current);
      current = char;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function buildPdf(kind: DocumentKind, fields: DocField[], gaps: RiskGap[], fontBytes: Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: true });
  const maxWidth = 499;
  let page = pdf.addPage([595, 842]);
  let y = 800;
  const draw = (line: string, size: number) => {
    for (const piece of wrapToWidth(line, font, size, maxWidth)) {
      if (y < 56) {
        page = pdf.addPage([595, 842]);
        y = 800;
      }
      if (piece) page.drawText(piece, { x: 48, y, size, font, color: rgb(0.12, 0.23, 0.37) });
      y -= size + 8;
    }
  };
  documentPlainText(kind, fields, gaps).split("\n").forEach((line, index) => draw(line, index < 2 ? 16 : 12));
  pdf.setTitle(DOCUMENTS.find((item) => item.kind === kind)?.title ?? "文书");
  pdf.setAuthor("李维天");
  return pdf.save();
}

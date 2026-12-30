import { strToU8, zipSync } from "fflate";
import type { Row } from "./analytics";
type Sheets = Record<string, Row[]>;
const xml = (v: unknown) =>
  String(v ?? "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function columns(rows: Row[]) {
  const keys = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) keys.add(k);
  return keys.size ? [...keys] : ["No rows · see Data Coverage"];
}
function csv(rows: Row[]) {
  const keys = columns(rows);
  const escape = (value: Row[string]) => {
    if (typeof value === "number") return String(value);
    const s = value ?? "";
    return (
      '"' +
      (/^[\s\uFEFF]*[=+@-]|^[\r\n\t]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  };
  return strToU8(
    "\uFEFF" +
      [
        keys.map(escape).join(","),
        ...rows.map((r) => keys.map((k) => escape(r[k])).join(",")),
      ].join("\r\n"),
  );
}
const ns =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function office(doc: boolean, main: string, parts: Record<string, string>) {
  const path = doc ? "word/document.xml" : "xl/workbook.xml";
  const mime =
    "application/vnd.openxmlformats-officedocument." +
    (doc ? "wordprocessingml.document" : "spreadsheetml.sheet") +
    ".main+xml";
  const files: Record<string, Uint8Array> = {};
  const add = (path: string, text: string) =>
    (files[path] = strToU8(declaration + text));
  const rels = (body: string) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    body +
    "</Relationships>";
  add(
    "_rels/.rels",
    rels(
      '<Relationship Id="rId1" Type="' +
        ns +
        '/officeDocument" Target="' +
        path +
        '"/>',
    ),
  );
  add(path, main);
  const names = Object.keys(parts);
  if (!doc)
    add(
      "xl/_rels/workbook.xml.rels",
      rels(
        names
          .map(
            (n, i) =>
              '<Relationship Id="rId' +
              (i + 1) +
              '" Type="' +
              ns +
              '/worksheet" Target="' +
              n +
              '"/>',
          )
          .join(""),
      ),
    );
  for (const name of names) add("xl/" + name, parts[name]);
  add(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/' +
      path +
      '" ContentType="' +
      mime +
      '"/>' +
      names
        .map(
          (n) =>
            '<Override PartName="/xl/' +
            n +
            '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
        )
        .join("") +
      "</Types>",
  );
  return zipSync(files, { level: 3 });
}
function column(i: number): string {
  return (
    (i >= 26 ? column(Math.floor(i / 26) - 1) : "") +
    String.fromCharCode(65 + (i % 26))
  );
}
function workbook(sheets: Sheets) {
  const base = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const parts: Record<string, string> = {};
  const tabs = Object.entries(sheets)
    .map(([name, rows], i) => {
      const keys = columns(rows);
      if (rows.length > 1048575) throw Error();
      const row = (cells: Row[string][], j: number) =>
        '<row r="' +
        j +
        '">' +
        cells
          .map((v, k) => {
            const ref = column(k) + j;
            return v == null
              ? ""
              : typeof v === "number"
                ? '<c r="' + ref + '"><v>' + v + "</v></c>"
                : '<c r="' +
                  ref +
                  '" t="inlineStr"><is><t xml:space="preserve">' +
                  xml(v.slice(0, 32767)) +
                  "</t></is></c>";
          })
          .join("") +
        "</row>";
      parts["worksheets/sheet" + (i + 1) + ".xml"] =
        '<worksheet xmlns="' +
        base +
        '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="' +
        keys.length +
        '" width="26" customWidth="1"/></cols><sheetData>' +
        row(keys, 1) +
        rows
          .map((r, j) =>
            row(
              keys.map((k) => r[k]),
              j + 2,
            ),
          )
          .join("") +
        '</sheetData><autoFilter ref="A1:' +
        column(keys.length - 1) +
        (rows.length + 1) +
        '"/></worksheet>';
      return (
        '<sheet name="' +
        xml(name) +
        '" sheetId="' +
        (i + 1) +
        '" r:id="rId' +
        (i + 1) +
        '"/>'
      );
    })
    .join("");
  return office(
    false,
    '<workbook xmlns="' +
      base +
      '" xmlns:r="' +
      ns +
      '"><sheets>' +
      tabs +
      "</sheets></workbook>",
    parts,
  );
}
function word(sheets: Sheets) {
  function para(text: string, size = 21) {
    return (
      '<w:p><w:r><w:rPr><w:sz w:val="' +
      size +
      '"/>' +
      (size > 21 ? '<w:b/><w:color w:val="683ADF"/>' : "") +
      "</w:rPr><w:t>" +
      xml(text) +
      "</w:t></w:r></w:p>"
    );
  }
  let body = para(
    String(sheets["Channel Summary"][0].channel) + "  /  Performance summary",
    36,
  );
  for (const name of [
    "Channel Summary",
    "Period Comparisons",
    "Video Performance",
    "Traffic Sources",
    "Audience Geography",
    "Data Coverage",
  ]) {
    body += para(name, 27);
    const rows = sheets[name] || [];
    if (!rows.length) body += para("Unavailable for this selection.");
    for (const r of rows.slice(0, name === "Data Coverage" ? 100 : 6))
      body += para(
        Object.entries(r)
          .filter(([, v]) => v != null)
          .slice(0, name === "Channel Summary" ? 80 : 6)
          .map(
            ([k, v]) =>
              k + " " + (typeof v === "number" ? Number(v.toFixed(4)) : v),
          )
          .join("  ·  "),
      );
  }
  return office(
    true,
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body +
      "<w:sectPr/></w:body></w:document>",
    {},
  );
}
export function encodeReport(sheets: Sheets, type: string) {
  return type === "xlsx"
    ? workbook(sheets)
    : type === "docx"
      ? word(sheets)
      : type === "csv"
        ? csv(sheets["All Videos"])
        : zipSync(
            Object.fromEntries(
              Object.entries(sheets).map(([k, v]) => [k + ".csv", csv(v)]),
            ),
          );
}
export function exportFile(bytes: Uint8Array, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)]));
  const a = document.createElement("a");
  a.href = url;
  a.download = name + "." + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

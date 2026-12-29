import { zipSync, strToU8 } from "fflate";

export function docx() {
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    "word/document.xml": strToU8(
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>First &amp; second</w:t></w:r></w:p><w:p><w:r><w:t>Next</w:t><w:br/><w:t>line</w:t></w:r></w:p></w:body></w:document>',
    ),
  });
}

export function pdf(blank = false) {
  const stream = (text) => {
    const data = blank ? "" : "BT /F1 12 Tf 36 250 Td (" + text + ") Tj ET";
    return "<< /Length " + data.length + " >>\nstream\n" + data + "\nendstream";
  };
  const page = (id) =>
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
    id +
    " 0 R >>";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 2 /Kids [4 0 R 6 0 R] >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    page(5),
    stream("First page"),
    page(7),
    stream("Second page"),
  ];
  let file = "%PDF-1.4\n";
  let index = "xref\n0 8\n0000000000 65535 f \n";
  objects.forEach((body, i) => {
    index += String(file.length).padStart(10, "0") + " 00000 n \n";
    file += i + 1 + " 0 obj\n" + body + "\nendobj\n";
  });
  return strToU8(
    file +
      index +
      "trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n" +
      file.length +
      "\n%%EOF\n",
  );
}

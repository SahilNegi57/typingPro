import { unzipSync } from "fflate";
import { decode } from "./text";
import { StudyError } from "./validation";

// Read just the WordprocessingML body. Never render HTML or follow relationships.
export function docxText(bytes: Uint8Array) {
  const path = "word/document.xml";
  let found = false;
  const files = unzipSync(bytes, {
    filter(entry) {
      if (entry.name !== path) return false;
      if (found) throw new StudyError("Invalid DOCX document.");
      found = true;
      if (Math.max(entry.size, entry.originalSize) > 4 * 1024 ** 2)
        throw new StudyError(
          "This DOCX is too complex. Try a shorter document.",
        );
      return true;
    },
  });
  if (!files[path]) throw new StudyError("This is not a valid DOCX file.");
  const source = decode(files[path]);
  // Escape the opening bracket so inline-script linters don't parse this
  // pattern as a declaration extending through the closing script tag.
  if (/\x3c!DOCTYPE/i.test(source))
    throw new StudyError("Unsupported DOCX content.");
  const xml = new DOMParser().parseFromString(source, "application/xml");
  const root = xml.documentElement;
  const ns = root.namespaceURI;
  if (
    root.localName !== "document" ||
    !ns ||
    ![
      "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
      "http://purl.oclc.org/ooxml/wordprocessingml/main",
    ].includes(ns) ||
    !xml.getElementsByTagNameNS(ns, "body").length
  )
    throw new StudyError("This DOCX could not be read.");
  const parts: string[] = [];
  for (const node of xml.getElementsByTagNameNS(ns, "*")) {
    switch (node.localName) {
      case "p":
        parts.push("\n\n");
        break;
      case "t":
        parts.push(node.textContent ?? "");
        break;
      case "tab":
        parts.push("\t");
        break;
      case "br":
      case "cr":
        parts.push("\n");
        break;
    }
  }
  return parts.join("").slice(2);
}

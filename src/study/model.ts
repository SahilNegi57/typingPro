export type Format = "pdf" | "docx" | "txt" | "md";
export type EditorMode = "Paste Text" | "Write Notes";

// Half-open UTF-16 offsets into originalText, excluding the page separator.
export interface StudyPage {
  number: number;
  start: number;
  end: number;
  text: string;
}

export interface Extraction {
  originalText: string;
  metadataTitle?: string;
  pages?: StudyPage[];
}

export interface StudyDocument extends Extraction {
  id: string;
  title: string;
  source: "file" | EditorMode;
  format: Format;
  originalFile?: File;
  filename?: string;
  fileSize?: number;
  pageCount?: number;
  wordCount: number;
  characterCount: number;
  createdAt: number;
  modifiedAt: number;
}

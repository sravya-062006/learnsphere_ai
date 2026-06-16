import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { pathToFileURL } from "url";
import path from "path";

const workerPath = path.join(
  process.cwd(),
  "node_modules",
  "pdfjs-dist",
  "legacy",
  "build",
  "pdf.worker.mjs"
);
pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).toString();

export interface PDFChunk {
  content: string;
  pageNumber: number;
}

/**
 * Parse a PDF buffer and extract text page-by-page.
 */
export async function parsePDF(buffer: ArrayBuffer): Promise<{
  text: string;
  chunks: PDFChunk[];
}> {
  const uint8Array = new Uint8Array(buffer);
  const loadingTask = pdfjs.getDocument({
    data: uint8Array,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;
  const chunks: PDFChunk[] = [];
  let text = "";

  for (let i = 1; i <= numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => item.str)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (pageText) {
      chunks.push({
        content: pageText,
        pageNumber: i,
      });
      text += `--- Page ${i} ---\n${pageText}\n\n`;
    }
  }

  return { text, chunks };
}

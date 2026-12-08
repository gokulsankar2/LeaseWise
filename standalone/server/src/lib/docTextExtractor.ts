// Ported from pkg2d5160e6/src/LeaseDocTextExtractor.py (pypdf/docx -> pdf-parse/mammoth)
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';

export interface ExtractResult {
  fullText: string;
  pageCount: number;
  ocrNeeded: boolean;
}

export async function extractFromBase64(base64Content: string, mimeType: string): Promise<ExtractResult> {
  const raw = Buffer.from(base64Content, 'base64');

  if (mimeType === 'application/pdf' || mimeType === 'application/x-pdf') {
    const pages: { pageNumber: number; text: string }[] = [];
    let ocrNeeded = false;
    // pdf-parse exposes a pagerender hook to capture per-page text; we use
    // its aggregate `text` + `numpages` and approximate per-page splitting
    // via the form-feed characters pdf-parse inserts between pages.
    const result = await pdfParse(raw);
    const rawPages = result.text.split('\f');
    const numPages = result.numpages || rawPages.length;
    for (let i = 0; i < numPages; i++) {
      const text = rawPages[i] || '';
      if (text.trim().length < 20) ocrNeeded = true;
      pages.push({ pageNumber: i + 1, text });
    }
    const fullText = pages.map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`).join('\n\n');
    return { fullText, pageCount: pages.length, ocrNeeded };
  }

  if (mimeType.includes('wordprocessingml') || mimeType === 'application/msword') {
    const result = await mammoth.extractRawText({ buffer: raw });
    const fullText = result.value;
    return { fullText: `[PAGE 1]\n${fullText}`, pageCount: 1, ocrNeeded: fullText.trim().length < 20 };
  }

  throw new Error(`Unsupported file type: ${mimeType}`);
}

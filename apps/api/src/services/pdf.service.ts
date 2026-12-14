
import fs from "fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export const extractPdfText = async (
  filePath: string
): Promise<ExtractedPage[]> => {
  const fileBuffer = await fs.readFile(filePath);

  const loadingTask = getDocument({
    data: new Uint8Array(fileBuffer),
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;

  const extractedPages: ExtractedPage[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();

      const pageText = textContent.items
        .map((item) => {
          if ("str" in item) {
            return item.str;
          }
          return "";
        })
        .join(" ")
        .trim();

      extractedPages.push({
        pageNumber,
        text: pageText,
      });

      page.cleanup();
    }

    return extractedPages;
  } finally {
    await pdf.destroy();
  }
};

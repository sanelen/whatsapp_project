let pdfParserPromise: Promise<typeof import('pdf-parse')> | undefined;

async function loadPdfParser() {
  pdfParserPromise ??= (async () => {
    // The Node worker installs DOMMatrix, Path2D, and ImageData before pdfjs
    // evaluates. Serverless runtimes do not provide these browser globals.
    await import('pdf-parse/worker');
    return import('pdf-parse');
  })();

  return pdfParserPromise;
}

export async function extractPdfText(buffer: Buffer, password?: string) {
  const { PDFParse } = await loadPdfParser();
  const parser = new PDFParse({ data: buffer, password });

  try {
    const parsed = await parser.getText();
    return parsed.text.trim();
  } finally {
    await parser.destroy();
  }
}

/** A small original-derived page image, generated only on demand and cached by the caller. */
export async function renderPdfPreview(buffer: Buffer, page = 1, password?: string) {
  const { PDFParse } = await loadPdfParser();
  const parser = new PDFParse({ data: buffer, password });
  try {
    const result = await parser.getScreenshot({ partial: [page], desiredWidth: 960, imageDataUrl: false, imageBuffer: true });
    if (!result.pages[0]?.data.length) throw new Error('The source page could not be rendered');
    return Buffer.from(result.pages[0].data);
  } finally { await parser.destroy(); }
}

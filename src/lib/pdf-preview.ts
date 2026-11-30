import { access } from 'node:fs/promises';
import path from 'node:path';
import { createCanvas } from '@napi-rs/canvas';

export class IncompletePreviewError extends Error {}
export type PreviewImages = { detail: Buffer; page: Buffer; cropped: boolean };

/** Paint the original PDF operators, including font outlines; never synthesize receipt text. */
export async function renderEvidencePreview(bytes: Buffer, pageNumber = 1, password?: string): Promise<PreviewImages> {
  await import('pdf-parse/worker');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const fonts = path.join(process.cwd(), 'node_modules/pdfjs-dist/standard_fonts/');
  // Fail closed if serverless tracing ever drops the standard fonts again.
  await access(path.join(fonts, 'LiberationSans-Regular.ttf'));
  const document = await pdfjs.getDocument({ data: new Uint8Array(bytes), password,
    standardFontDataUrl: fonts, useSystemFonts: false, disableFontFace: true, stopAtErrors: true }).promise;
  try {
    const page = await document.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 960 / page.getViewport({scale:1}).width });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const context = canvas.getContext('2d');
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement,
      canvasContext: context as unknown as CanvasRenderingContext2D, viewport, annotationMode: pdfjs.AnnotationMode.ENABLE }).promise;
    const content = await page.getTextContent();
    const boxes = content.items.flatMap(item => {
      if (!('str' in item) || item.str.trim().length < 3) return [];
      const transform = pdfjs.Util.transform(viewport.transform, item.transform);
      const height = Math.hypot(transform[2], transform[3]);
      if (!height || Math.abs(transform[1]) > 0.01) return [];
      const x = Math.max(0, Math.floor(transform[4]));
      const y = Math.max(0, Math.floor(transform[5] - height));
      return [{ text: item.str, x, y, width: Math.max(1,Math.min(canvas.width-x,Math.ceil(item.width*viewport.scale))),
        height: Math.max(1,Math.min(canvas.height-y,Math.ceil(height*1.3))) }];
    });
    // A successful PNG response is insufficient: text-bearing areas must contain painted ink.
    for (const box of boxes) {
      const pixels = context.getImageData(box.x,box.y,box.width,box.height).data;
      let ink=0;
      for(let i=0;i<pixels.length;i+=4) if(pixels[i]<160 && pixels[i+1]<160 && pixels[i+2]<160 && pixels[i+3]>128) ink++;
      if (ink < Math.min(8,box.text.trim().length)) throw new IncompletePreviewError('Source text did not render completely');
    }
    const text = boxes.map(box=>box.text).join(' ');
    // Only this recognized single-page transaction layout is cropped. Every source text item stays inside it.
    const cropped = document.numPages === 1 && ['Transaction Type','Date Time Actioned','Transaction ID','Account Paid To','Amount Received','Reference','Available Balance'].every(label=>text.includes(label)) && boxes.length > 6;
    let detail = canvas;
    if(cropped) {
      const footer = boxes.find(box => box.text === 'electronic' || box.text.startsWith('This electronic notification'));
      const transactionBoxes = footer ? boxes.filter(box => box.y < footer.y - 30) : boxes;
      const x=Math.max(0,Math.min(...transactionBoxes.map(b=>b.x))-20),y=Math.max(0,Math.min(...transactionBoxes.map(b=>b.y))-20);
      const right=Math.min(canvas.width,Math.max(...transactionBoxes.map(b=>b.x+b.width))+20),bottom=Math.min(canvas.height,Math.max(...transactionBoxes.map(b=>b.y+b.height))+20);
      detail=createCanvas(right-x,bottom-y); detail.getContext('2d').drawImage(canvas,x,y,right-x,bottom-y,0,0,right-x,bottom-y);
    }
    return {detail:await detail.encode('webp',90),page:await canvas.encode('webp',90),cropped};
  } finally { await document.destroy(); }
}

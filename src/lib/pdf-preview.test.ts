import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument,StandardFonts } from 'pdf-lib';
import { createCanvas,loadImage } from '@napi-rs/canvas';
import { renderEvidencePreview } from './pdf-preview';

test('unembedded transaction fonts paint without native/system text support',async()=>{
  const doc=await PDFDocument.create();const page=doc.addPage([420,595]);const font=await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Incoming Funds | 27/11/2026 | TEST-123',{x:30,y:480,size:14,font});
  page.drawText('Amount R 2,400.00 | Reference TEST ROOM 1',{x:30,y:440,size:14,font});
  page.drawText('Account ****6088 | Transaction ID 005188549',{x:30,y:400,size:14,font});
  const context=createCanvas(1,1).getContext('2d');const prototype=Object.getPrototypeOf(context);
  const originalFill=prototype.fillText,originalStroke=prototype.strokeText;
  // Reproduce a serverless host with no font painting; the original renderer silently lost these glyphs.
  prototype.fillText=()=>{};prototype.strokeText=()=>{};
  try {
    const rendered=await renderEvidencePreview(Buffer.from(await doc.save()));
    const img=await loadImage(rendered.page);const canvas=createCanvas(img.width,img.height),ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
    for(const y of [480,440,400]) {
      const pixels=ctx.getImageData(60,Math.floor((595-y-16)*960/420),850,45).data;let ink=0;
      for(let i=0;i<pixels.length;i+=4) if(pixels[i]<160&&pixels[i+1]<160&&pixels[i+2]<160)ink++;
      assert.ok(ink>100,`Transaction line at ${y} must contain visible glyphs`);
    }
    assert.equal(rendered.cropped,false,'Unrecognized documents keep their full page');
  } finally {prototype.fillText=originalFill;prototype.strokeText=originalStroke;}
});

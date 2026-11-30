import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
test('serverless evidence and background generation include standard PDF fonts',()=>{
  for(const route of ['api/monthly-payments/evidence','.well-known/workflow/v1/step']) {
    const trace=JSON.parse(fs.readFileSync(`.next/server/app/${route}/route.js.nft.json`,'utf8'));
    assert.ok(trace.files.some(file=>file.endsWith('/standard_fonts/LiberationSans-Regular.ttf')),`${route}: missing transaction font`);
  }
});

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { csv } from '../src/inventory';
test('CSV neutralizes spreadsheet formulas in text while preserving signed numeric removals',()=>{
 const result=csv({snapshot:{id:'id',source_id:'=formula',mode:'synthetic',sha256:'hash',source_url:'https://example.test',retrieved_at:'2026-01-01T00:00:00Z',rule_version:'v1'},observations:[{row_no:2,date:'2021-01-01',source:'lulucf',value:'-40',unit:'Gg CO2e',status:'synthetic'}],fromYear:2021,toYear:2021});
 assert.match(result,/"'=formula"/);assert.match(result,/"-40"/);assert.doesNotMatch(result,/"'-40"/);
});

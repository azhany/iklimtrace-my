import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { amount } from '../src/electricity';
test('kWh parsing accepts exact decimal strings and rejects invalid or excessive values',()=>{
 for(const valid of ['0','0.1','+1000','1000000000','1000000000.000000000000'])assert.equal(typeof amount(valid),'string');
 for(const invalid of ['', '-1', 'NaN','Infinity','1e2','1000000000.000000000001','1000000001','0.0000000000001',' 1',1000,null])assert.throws(()=>amount(invalid));
});

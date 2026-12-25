import test from 'node:test'
import assert from 'node:assert/strict'
import {decide} from '../src/server/rules.ts'
import {familyId,quantity,suggested} from '../src/shared/model.ts'
test('Skirtingų ilgių turai ir klausimynai',()=>{
  assert.deepEqual([1,5,12].map(n=>quantity(n,'turas')),['1 turas','5 turai','12 turų'])
  assert.deepEqual([11,21,24,50].map(n=>quantity(n,'klausimas')),['11 klausimų','21 klausimas','24 klausimai','50 klausimų'])
})
test('Lygūs balsai, kapitonas, eilė ir tuščia urna',()=>{
  const t={id:'t1',captain:'c',members:['a','b','c','d','e']}
  assert.equal(decide(t,{c:'a',a:'b'},'a').choice,'a')
  assert.equal(decide(t,{b:'b',a:'d'},'d').choice,'d')
  assert.equal(decide(t,{c:'c',a:'b',b:'a',d:'a',e:'b'},'b').decider,'a')
  assert.equal(decide(t,{},'c').choice,null)
  assert.deepEqual([14,15,16,23].map(n=>suggested(n)),[3,3,3,5])
  assert.deepEqual([6,11,16,23,30].map(n=>suggested(n,familyId)),[2,3,4,5,6])
})

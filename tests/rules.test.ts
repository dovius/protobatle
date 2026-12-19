import test from 'node:test'
import assert from 'node:assert/strict'
import {decide} from '../src/server/rules.ts'
import {suggested} from '../src/shared/model.ts'
test('Lygūs balsai, kapitonas, eilė ir tuščia urna',()=>{
  const t={id:'t1',captain:'c',members:['a','b','c','d','e']}
  assert.equal(decide(t,{c:'a',a:'b'},'a').choice,'a')
  assert.equal(decide(t,{b:'b',a:'d'},'d').choice,'d')
  assert.equal(decide(t,{c:'c',a:'b',b:'a',d:'a',e:'b'},'b').decider,'a')
  assert.equal(decide(t,{},'c').choice,null)
  assert.deepEqual([14,15,16,23].map(suggested),[3,3,3,5])
})

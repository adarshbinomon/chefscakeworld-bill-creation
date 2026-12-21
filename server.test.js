process.env.BILL_PASSWORD=require('node:crypto').randomUUID()
const test=require('node:test')
const assert=require('node:assert/strict')
const {server,bill,words}=require('./server')
const data=require('./example.json')
test('invoice arithmetic',()=>{
 const b=bill(data)
 assert.equal(b.qty,446)
 assert.equal(b.total,11466000)
 assert.equal(words(114660),'One Lakh Fourteen Thousand Six Hundred And Sixty')
 assert.equal(bill({...data,items:[{...data.items[0],quantity:1.5,rate:1.01}]}).total,152)
})
test('PDF endpoint',async t=>{
 server.listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>server.close())
 const base='http://127.0.0.1:'+server.address().port
 let cookie=''
 const send=items=>fetch(base+'/api/bill',{method:'POST',headers:{cookie},body:JSON.stringify({...data,items})})
 assert.match(await (await fetch(base)).text(),/Sign in to billing/)
 assert.equal((await send(data.items)).status,401)
 assert.equal((await fetch(base+'/terms')).status,401)
 const login=password=>fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({password})})
 assert.equal((await login('wrong')).status,401)
 const session=await login(process.env.BILL_PASSWORD)
 assert.equal(session.status,303)
 cookie=session.headers.get('set-cookie').split(';')[0]
 assert.match(await (await fetch(base,{headers:{cookie}})).text(),/Download PDF/)
 assert.equal((await send([])).status,400)
 for(const n of [1,15,16,31]){
  const response=await send(Array(n).fill(data.items[0]))
  assert.equal(response.status,200)
  const pdf=Buffer.from(await response.arrayBuffer()).toString('latin1')
  assert.ok(pdf.startsWith('%PDF'))
  assert.equal(pdf.match(/\/Type \/Page\b/g).length,Math.ceil(n/15))
 }
 await fetch(base+'/logout',{method:'POST',headers:{cookie},redirect:'manual'})
 assert.equal((await send(data.items)).status,401)
})

const http = require('node:http')
const fs = require('node:fs')
const PDF = require('pdfkit')
const terms = ['This is an electronically generated document.', 'All disputes are subject to Vaikom jurisdiction.', 'Please verify quantities at the time of delivery.', 'Please report any discrepancies on receipt.']
const money = n => (n/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
function words(n){
 const small='Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' ')
 if(n<20)return small[n]
 for(const [value,label] of [[10000000,'Crore'],[100000,'Lakh'],[1000,'Thousand'],[100,'Hundred'],[10,'']]){
  if(n<value)continue
  const q=Math.floor(n/value), r=n%value
  return (label?words(q)+' '+label:'  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ')[q])+(r?(value===100?' And ':' ')+words(r):'')
 }
}
function check(ok,key){if(!ok)throw Error('Invalid '+key)}
function bill(data){
 const str=(s,key,max)=>{
  check(typeof s==='string' && /^[ -~]+$/.test(s.trim()) && s.trim().length<=max,key+' (English text, max '+max+')')
  return s.trim()
 }
 const {name,address,state,date,items}=data||{}
 check(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date),'date')
 check(Array.isArray(items)&&items.length>0&&items.length<=500,'items (1-500)')
 const lines=data.terms??terms
 check(Array.isArray(lines)&&lines.length===4,'terms')
 let qty=0,total=0
 const rows=items.map((item,i)=>{
  const {product,quantity,unit,rate,weight}=item||{}
  for(const [v,k] of [[quantity,'quantity'],[rate,'rate']])
   check(['string','number'].includes(typeof v)&&/^\d{1,7}(\.\d{1,2})?$/.test(v),'row '+(i+1)+' '+k)
  const q=Math.round(quantity*100),p=Math.round(rate*100)
  check(q>0 && Number.isSafeInteger(q*p),'quantity or amount')
  const amount=Math.round(q*p/100)
  total+=amount;qty+=q
  check(total<1e12,'bill total')
  return [i+1,str(product,'product',60),q/100,str(unit,'unit',10),p/100,str(weight,'weight',20),'',money(amount)]
 })
 return {details:[str(name,'name',65),str(address,'address',100),str(state,'state',40)],date:date.split('-').reverse().join('-'),rows,qty:qty/100,total,lines:lines.map(t=>str(t,'term',85))}
}
function render(b){
 const d=new PDF({size:'A4',margin:0,autoFirstPage:false})
 const blue='#bbd7ed'
 function box(x,y,w,h,fill=false){
  d.rect(x,y,w,h)
  if(fill)d.fillAndStroke(blue,'black')
  else d.stroke()
 }
 function label(s,x,y,w,h,size=9,bold=false,align='center',wrap=false){
  s=String(s)
  d.fillColor('black').font(bold?'Times-Bold':'Times-Roman')
  const opts={width:w-5,align,lineBreak:wrap}
  let height
  do{
   d.fontSize(size)
   height=wrap?d.heightOfString(s,opts):d.currentLineHeight()
   if(height<=h-1 && (wrap||d.widthOfString(s)<=w-5))break
   size-=.25
  }while(size>2)
  d.text(s,x+2.5,y+(h-height)/2,opts)
 }
 function amount(x,y,w){
  d.font('Times-Roman').fontSize(9)
  const s=money(b.total), left=x+(w-d.widthOfString(s)-6)/2
  d.save().translate(left,y+3).lineWidth(.7).path('M0 0H5 M0 2H5 M1 0 C5 0 5 4 0 4 L4 8').stroke().restore()
  label(s,left+4,y,w,14,9,false,'left')
 }
 const pages=Math.ceil(b.rows.length/15)
 for(let page=0;page<pages;page++){
  d.addPage().translate(22,40).scale(1.05).lineWidth(.65)
  box(0,0,524,66)
  d.image(__dirname+'/logo.png',23,3,{width:74})
  label('CHEFSCAKESWORLD',0,8,510,17,15,true)
  label('Vaikom,Kerala,686606',0,25,510,16,14,true)
  label('9656023900',0,41,510,16,14,true)
  box(0,66,524,34,true)
  label('BILL OF SUPPLY',0,66,524,34,16,true)
  box(0,100,524,16,true)
  label('Details of Receiver/Billed to:',0,100,300,16,9,true,'left')
  label('Date: '+b.date,394,100,130,16,9,true,'right')
  b.details.forEach((s,i)=>label(['Name','Address','State'][i],2,116+i*15,52,15,9,false,'left'))
  b.details.forEach((s,i)=>label(':  '+s,54,116+i*15,467,15,9,false,'left'))
  const widths=[27,107,31,37,32,75,142,73]
  function row(values,y,h,head=false){
   let x=0
   widths.forEach((w,i)=>{
    box(x,y,w,h,head||i===5)
    label(values[i]??'',x,y,w,h,head?9:8.5,head,!head&&i===1?'left':'center',i===1||head)
    x+=w
   })
  }
  row(['Sr.\nNO.','Name of Product','QTY','Unit','Rate','Weight','','Total'],161,25,true)
  for(let i=0;i<15;i++)row(b.rows[page*15+i]||{7:'-'},186+i*16,16)
  if(page===pages-1){
   box(0,426,134,14,true);box(134,426,317,14,true);box(451,426,73,14,true)
   label('Total Quantity',0,426,134,14,9,true)
   label(b.qty,134,426,60,14)
   amount(451,426,73)
   box(0,440,309,61);box(309,440,215,61)
   box(309,440,103,15,true);box(412,440,112,15,true)
   label('Total Amount:',309,440,103,15);amount(412,440,112)
   label('Total Invoice Amount in Words',0,446,309,18,13,true)
   label(words(Math.floor(b.total/100))+' Rupees'+(b.total%100?' And '+words(b.total%100)+' Paise':'')+' Only',5,464,299,32,9,true,'center',true)
   box(0,501,309,88);box(309,501,215,88)
   label('Terms And Conditions',0,502,309,12,10,true,'left')
   b.lines.forEach((t,i)=>label((i+1)+'. '+t,0,514+i*16,309,16,8,false,'left',true))
   label('Certified that the particulars given above are\ntrue and correct',309,502,215,23,9,false,'center',true)
   label('For, CHEFSCAKEWORLD',309,525,215,15,11,true)
   label('Authorised Signatory',309,567,215,18,8)
  }else label('Continued on next page',0,426,524,18)
  d.lineWidth(1.6);box(0,0,524,page===pages-1?589:444)
  if(pages>1)label((page+1)+' / '+pages,0,595,524,15)
 }
 d.end()
 return d
}
const files={'/':'index.html','/react.js':'node_modules/react/umd/react.production.min.js','/dom.js':'node_modules/react-dom/umd/react-dom.production.min.js','/logo.png':'logo.png'}
const authorize=require('./auth')
const server=http.createServer(async(req,res)=>{
 if(!authorize(req,res))return
 const url=req.url
 if(req.method==='GET'&&Object.hasOwn(files,url)){
  res.setHeader('Content-Type',url==='/'?'text/html; charset=utf-8':url.endsWith('.js')?'text/javascript':'image/png')
  return res.end(fs.readFileSync(__dirname+'/'+files[url]))
 }
 if(url==='/terms')return res.end(JSON.stringify(terms))
 if(url!=='/api/bill'||req.method!=='POST')return res.writeHead(404).end()
 let b
 try{
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;check(raw.length<=300000,'body size')}
  b=bill(JSON.parse(raw))
 }catch(e){return res.writeHead(400).end(e instanceof SyntaxError?'Invalid JSON':e.message)}
 try{
  const pdf=render(b)
  res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="bill-'+b.date+'.pdf"','Cache-Control':'no-store'})
  pdf.pipe(res)
 }catch(e){console.error(e);res.writeHead(500).end('PDF generation failed')}
})
if(require.main===module)server.listen(process.env.PORT||6060,'0.0.0.0')
module.exports={bill,render,words,server}


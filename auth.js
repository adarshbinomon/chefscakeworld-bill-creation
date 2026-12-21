const fs=require('node:fs')
const {randomBytes,timingSafeEqual}=require('node:crypto')
const passwordFile=__dirname+'/.billing-password'
function getPassword(){
 if(process.env.BILL_PASSWORD)return process.env.BILL_PASSWORD
 if(!fs.existsSync(passwordFile)){
  fs.writeFileSync(passwordFile,randomBytes(12).toString('base64url'),{flag:'wx',mode:0o600})
  console.log('Default password saved in .billing-password')
 }
 const value=fs.readFileSync(passwordFile,'utf8').trim()
 if(!value)throw Error('Empty billing password')
 return value
}
const password=Buffer.from(getPassword())
const sessions=new Map(), failures=new Map()
const lifetime=8*60*60
function authorize(req,res){
 const token=req.headers.cookie?.match(/(?:^|;\s*)billing=([a-f0-9]{64})(?:;|$)/)?.[1]
 const now=Date.now()
 const cookie=(value,age)=>res.setHeader('Set-Cookie',
  'billing='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+
  (req.socket.encrypted||process.env.COOKIE_SECURE==='true'||req.headers['x-forwarded-proto']==='https'?'; Secure':''))
 const redirect=()=>res.writeHead(303,{Location:'/'}).end()
 const login=async()=>{
  for(const [key,expiry] of sessions)if(expiry<=now)sessions.delete(key)
  for(const [key,entry] of failures)if(entry.until<=now)failures.delete(key)
  const ip=req.socket.remoteAddress
  const attempts=failures.get(ip)||{count:0,until:now+60000}
  if(attempts.count>=10)return res.writeHead(429).end('Too many attempts. Try again in a minute.')
  let body=''
  req.setEncoding('utf8')
  try{
   for await(const chunk of req){
    body+=chunk
    if(body.length>4096)return res.writeHead(413).end()
   }
  }catch{return res.writeHead(400).end()}
  const entered=Buffer.from(new URLSearchParams(body).get('password')||'')
  if(entered.length!==password.length||!timingSafeEqual(entered,password)){
   attempts.count++
   failures.set(ip,attempts)
   return showLogin(401)
  }
  failures.delete(ip)
  sessions.delete(token)
  const id=randomBytes(32).toString('hex')
  sessions.set(id,Date.now()+lifetime*1000)
  cookie(id,lifetime)
  redirect()
 }
 function showLogin(status){
  res.writeHead(status,{'Content-Type':'text/html; charset=utf-8'})
  res.end(fs.readFileSync(__dirname+'/login.html','utf8').replace('<!--error-->',status===401?'Incorrect password. Please try again.':''))
 }
 res.setHeader('Cache-Control','no-store')
 if(req.method==='POST'&&req.url==='/login'){void login();return false}
 if(req.method==='POST'&&req.url==='/logout'){
  sessions.delete(token)
  cookie('',0)
  redirect()
  return false
 }
 if(req.url==='/logo.png'||sessions.get(token)>now)return true
 if(req.method==='GET'&&req.url==='/')showLogin(200)
 else res.writeHead(401).end('Please sign in to continue.')
 return false
}
module.exports=authorize

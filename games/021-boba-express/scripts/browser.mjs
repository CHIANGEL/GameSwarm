import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {extname} from 'node:path';

const {chromium}=createRequire(import.meta.url)('playwright');
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.webp':'image/webp'};
export const js=readdirSync('dist/assets').find(f=>f.endsWith('.js'));
export const hash=createHash('sha256').update(readFileSync('dist/assets/'+js)).digest('hex');
export const desktop={width:1280,height:720};
export const mobile={width:390,height:844};
export async function run(test){
  const server=createServer((req,res)=>{
    const path=req.url==='/'?'/index.html':req.url;
    if(!/^\/(index.html|assets\/[\w.-]+)$/.test(path))return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':mime[extname(path)]});
    res.end(readFileSync('dist'+path));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch();
    await test(browser,'http://127.0.0.1:'+server.address().port+'/');
  }finally{
    await browser?.close();
    server.close();
  }
}

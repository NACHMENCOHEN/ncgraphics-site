const p=require('/tmp/pt/node_modules/puppeteer-core');
(async()=>{const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files']});const pg=await b.newPage();await pg.setViewport({width:1080,height:1920});
const [,,N,C,...ts]=process.argv;await pg.goto(`file://${__dirname}/anim.html?n=${N}&clip=${C}`);await pg.evaluate(()=>document.fonts.ready);
for(const t of ts){await pg.evaluate(t=>render(t),+t);await pg.screenshot({path:`${__dirname}/s_${N}_${C}_${t}.png`});}await b.close()})();

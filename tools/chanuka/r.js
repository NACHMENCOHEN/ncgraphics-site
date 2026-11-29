const p=require('/tmp/pt/node_modules/puppeteer-core');(async()=>{const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files']});const pg=await b.newPage();await pg.setViewport({width:1080,height:1920});
for(const n of process.argv.slice(2)){await pg.goto('file:///home/claude/chanuka/card.html?n='+n,{waitUntil:'networkidle0'});await pg.evaluate(()=>document.fonts.ready);await new Promise(r=>setTimeout(r,300));await pg.screenshot({path:`/home/claude/chanuka/night-${n}.png`});}
await b.close()})();

const { chromium } = require('playwright');
const fs=require('fs');
const [,, mode, a, b, c] = process.argv; const outDir = (mode==='stills') ? b : c;
(async()=>{
  const br = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const pg = await br.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
  pg.on('pageerror',e=>console.log('PAGEERR',e.message)); pg.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text())});
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForFunction('window.READY===true',{timeout:60000});
  fs.mkdirSync(outDir,{recursive:true});
  const t0=Date.now();
  if(mode==='stills'){
    for(const t of a.split(',').map(Number)){ await pg.evaluate(t=>window.setT(t),t); await pg.screenshot({path:`${outDir}/s_${t.toFixed(2)}.jpg`,type:'jpeg',quality:88}); }
  } else {
    for(let i=+a;i<+b;i++){ await pg.evaluate(t=>window.setT(t),i/30); await pg.screenshot({path:`${outDir}/f_${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:93}); if(i%30===0)console.log('frame',i,((Date.now()-t0)/1000).toFixed(0)+'s'); }
  }
  console.log('done',((Date.now()-t0)/1000).toFixed(1)+'s'); await br.close();
})();

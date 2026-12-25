const {start}=require('./driver.cjs');
(async()=>{
  const qa=await start();
  const {app,page,dir,errors,snap,size}=qa;
  try{
    console.log('Prueba',dir);
    await page.waitForTimeout(500);
    console.log(await page.evaluate(()=>[document.title,window.innerWidth,window.innerHeight,document.body.innerText.slice(0,500)]));
    const [width,height]=process.argv.slice(2).map(Number);
    if(width)await size(width,height);
    await snap('inicio'+(width||''));
    await page.getByText('Ver demostración',{exact:true}).first().click();
    await page.getByText('Actividad del periodo').waitFor();
    await page.waitForTimeout(3600);
    await snap('resumen'+(width||''));
    await page.getByRole('button',{name:'Nueva venta',exact:true}).click();
    await snap('venta'+(width||''));
    console.log('Errores',errors.length);
  }finally{await qa.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});


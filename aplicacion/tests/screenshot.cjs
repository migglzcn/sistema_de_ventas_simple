const {start}=require('./driver.cjs');
(async()=>{
  const qa=await start();
  const {page:p,size,snap}=qa;
  try{
    await p.getByText('Registra tu primera venta').waitFor();
    await size(1440,1050);
    await p.getByText('Ver demostración',{exact:true}).first().click();
    await p.getByText('Actividad del periodo').waitFor();
    await p.waitForTimeout(3800);
    const missing=await p.evaluate(()=>document.querySelector('main').scrollHeight-document.querySelector('main').clientHeight);
    const height=await p.evaluate(()=>innerHeight);
    if(missing>0) await size(1440,height+missing+18);
    await p.mouse.move(10,12);
    await snap('vista-previa');
    console.log(await p.evaluate(()=>[innerWidth,innerHeight,document.querySelector('main').clientHeight,document.querySelector('main').scrollHeight]));
  }finally{await qa.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});


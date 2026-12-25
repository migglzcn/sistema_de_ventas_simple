'use strict';
const assert=require('node:assert/strict');
const {start,out}=require('./driver.cjs');
const {inspect}=require('../core/backups.cjs');
const fs=require('node:fs'),path=require('node:path');
const {localDate,addDays}=require('../core/rules.cjs');

async function run(){
  const qa=await start(undefined,{packaged:process.env.CRM_PACKAGE});
  const {app,page:p,size,snap,dir,errors}=qa;
  const button=(name,box=p)=>box.getByRole('button',{name,exact:true});
  const press=async(name,box=p)=>button(name,box).click();
  const modal=()=>p.getByRole('dialog').last();
  const field=(name,scope=modal())=>scope.getByLabel(name,{exact:true});
  const real=async()=>p.evaluate(()=>window.ventas.request('snapshot'));
  const waitText=async str=>p.getByText(str,{exact:true}).last().waitFor();
  const body=async()=>p.locator('body').innerText();
  const settle=async()=>p.waitForTimeout(240);
  const clickText=async str=>p.getByText(str,{exact:true}).last().click();
  const close=async()=>press('Cerrar ventana',modal());
  const has=async str=>assert.ok((await body()).includes(str),'Esperaba ver '+str);
  const saveLocation=async name=>{
    const file=path.join(out,name);
    await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},file);
    if(fs.existsSync(file))fs.unlinkSync(file);
    return file;
  };
  async function waitFile(file){
    for(let i=0;i<60;i++){
      if(fs.existsSync(file)&&fs.statSync(file).size>500){await settle();return;}
      await p.waitForTimeout(150);
    }
    throw Error('No se generó '+file);
  }
  async function nav(label){
    await press(label,p.locator('.sidebar'));await p.getByRole('heading',{level:1,name:label,exact:true}).waitFor();
  }
  const now=localDate();
  console.log('Carpeta de prueba',dir);
  try{
    await waitText('Registra tu primera venta');
    await size(1310,780);
    assert.equal((await real()).sales.length,0);
    await press('Nueva venta');
    await field('Concepto 1').fill('Suministro de prueba');
    await field('Cantidad 1').fill('2');
    await field('Precio 1').fill('250.50');
    await press('Registrar venta');
    await waitText('Venta V-00001');
    let db=await real();
    assert.equal(db.sales[0].total,50100);assert.equal(db.sales[0].balance,0);assert.equal(db.payments.length,1);
    await close();
    console.log('✓ Venta de contado sin cliente');
    await p.keyboard.press('F2');
    await press('Crédito',modal());
    await field('Concepto 1').fill('Servicio especial');
    await field('Precio 1').fill('600');
    await field('Cantidad 1').fill('2');
    await press('Registrar venta');
    await has('Selecciona un cliente');
    await press('Registrar nuevo cliente');
    await field('Nombre o razón social').fill('Ana Muñoz');
    await field('Teléfono · Opcional').fill('55 0100 1212');
    await press('Guardar cliente');
    await modal().getByRole('heading',{name:'Nueva venta'}).waitFor();
    await field('Anticipo').fill('200.00');
    await field('Forma de pago').selectOption('Tarjeta');
    await field('Fecha de venta').fill(addDays(now,-5));
    await field('Vencimiento').fill(addDays(now,-1));
    await modal().locator('textarea').fill('Incluye instalación y soporte.');
    await settle();
    await snap('qa-credito');
    await press('Registrar venta');
    await waitText('Venta V-00002');
    await has('Vencida');
    db=await real();assert.equal(db.customers.length,1);assert.equal(db.sales.find(s=>s.id===2).balance,100000);
    console.log('✓ Cliente desde la venta, crédito vencido, anticipo, saldo $1,000');
    await close();
    await nav('Cobranza');
    await press('Abonar');
    await field('Importe del abono').fill('1000.01');
    await press('Guardar abono');
    await has('El abono no puede superar el saldo');
    await field('Importe del abono').fill('350');
    await field('Forma de pago').selectOption('Transferencia');
    await press('Guardar abono');
    await waitText('Venta V-00002');
    db=await real();
    assert.equal(db.sales.find(s=>s.id===2).balance,65000);
    console.log('✓ Rechazo de exceso y abono parcial de $350');
    await snap('qa-detalle');
    let file=await saveLocation('nota.pdf');
    await press('Guardar PDF');await waitFile(file);
    file=await saveLocation('recibo.pdf');
    await press('Guardar recibo R-00003 en PDF');await waitFile(file);
    await close();
    await nav('Clientes');
    await clickText('Ana Muñoz');
    file=await saveLocation('estado.pdf');
    await press('Estado de cuenta');await waitFile(file);
    console.log('✓ Nota de venta, recibo y estado de cuenta PDF');
    await press('Seguimiento');
    await field('Actividad').fill('Confirmar pago el viernes');
    await press('Programar');
    await waitText('Confirmar pago el viernes');
    await press('Completar seguimiento');await settle();
    assert.ok((await real()).followups[0].closed_at);
    await close();
    await nav('Cobranza');
    await press('Abonar');
    await press('Pagar todo');
    await press('Liquidar venta');
    await waitText('Venta V-00002');await has('Pagada');
    db=await real();
    assert.equal(db.sales.find(s=>s.id===2).balance,0);
    assert.equal(db.payments.length,4);
    assert.equal(db.sales.length,2);
    assert.equal(db.payments.reduce((a,p)=>a+p.amount,0),170100);
    console.log('✓ Seguimiento y liquidación de $650, sin duplicar las ventas');
    await close();await nav('Reportes');
    file=await saveLocation('qa-reporte.xlsx');
    await press('Exportar Excel');await waitFile(file);
    await nav('Configuración');
    file=await saveLocation('respaldo.sqlite');
    await press('Guardar respaldo');await waitFile(file);
    assert.equal(inspect(file).sales,2);
    console.log('✓ Exportación de Excel y copia de respaldo');
    await nav('Ventas');
    await clickText('V-00002');await press('Anular abono R-00004');
    await field('Motivo de la anulación').fill('Prueba de corrección');
    await press('Anular abono');await settle();
    assert.equal((await real()).sales.find(s=>s.id===2).balance,65000);
    await press('Anular venta');await field('Motivo de la anulación').fill('Prueba de cancelación');
    await press('Anular venta',modal());await settle();
    assert.ok((await real()).sales.find(s=>s.id===2).void_at);
    await close();await nav('Configuración');
    await app.evaluate(({dialog},file)=>{
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});
      dialog.showMessageBox=async()=>({response:1});
    },file);
    await press('Restaurar');await settle();
    assert.equal((await real()).sales.find(s=>s.id===2).paid,120000);
    console.log('✓ Anulación de pago, venta y restauración de respaldo');
    await press('Ver demostración');await waitText('Actividad del periodo');await settle();
    db=await real();assert.ok(db.demo);assert.equal(db.customers.length,16);
    await p.locator('.demo-indicator').click();await press('Salir',modal());await settle();
    db=await real();assert.equal(db.demo,false);assert.equal(db.customers.length,1);
    await p.keyboard.press('Control+k');await p.locator('.search-dialog input').fill('munoz');
    await press('Cerrar ventana',modal());
    await p.keyboard.press('F2');await field('Concepto 1').fill('No se guarda');
    await press('Cancelar');await press('Descartar');await settle();
    assert.equal((await real()).sales.length,2);
    console.log('✓ Aislamiento de la demo, atajos y descarte de capturas');
    assert.deepEqual(errors,[]);
    console.log('PRUEBA DE INTERFAZ CORRECTA');
  }catch(e){
    console.error('Vista actual', (await body().catch(()=>'' )).slice(-1600));
    await snap('ui-failure').catch(()=>{});throw e;
  } finally {await qa.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});


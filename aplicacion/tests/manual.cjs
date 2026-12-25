'use strict';
const {start}=require('./driver.cjs');
const {localDate,addDays}=require('../core/rules.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const qa=await start();
  const {page:p,snap,size}=qa;
  const btn=name=>p.getByRole('button',{name,exact:true});
  try {
    await p.getByText('Registra tu primera venta').waitFor();
    await size(1010,635);
    await btn('Ver demostración').click();
    await p.getByText('Actividad del periodo').waitFor();
    const day=localDate();
    const id=await p.evaluate(async payload=>window.ventas.request('createSale',payload),{
      kind:'credit',token:'ejemplo-guia-164',customerId:1,
      date:day,due:addDays(day,30),discount:8000,advance:20000,method:'Transferencia',
      items:[{productId:3,name:'Organizador de escritorio',qty:2000,price:48000},{productId:12,name:'Agenda semanal',qty:1000,price:32000}]});
    assert.equal(id,164);
    // Volver a leer la base de ejemplo mediante una operación normal de seguimiento.
    await btn('Clientes').click();
    await p.getByText('Lucía Martínez',{exact:true}).first().click();
    await btn('Nota').click();
    await p.getByLabel('Nota interna',{exact:true}).fill('Llamar antes del vencimiento.');
    await btn('Guardar nota').click();
    await p.getByRole('heading',{name:'Agregar nota',exact:true}).waitFor({state:'detached'});
    await p.getByText('Llamar antes del vencimiento.').waitFor();
    await btn('Cerrar ventana').click();
    await btn('Cobranza').click();
    await p.getByRole('textbox',{name:'Buscar cliente, teléfono o folio'}).fill('V-00164');
    await btn('Abonar').click();
    await p.getByLabel('Importe del abono',{exact:true}).fill('350');
    await p.getByLabel('Forma de pago',{exact:true}).selectOption('Transferencia');
    await p.getByText('Saldo después del abono',{exact:true}).click();
    await p.waitForTimeout(3500);
    await snap('manual-pago');
    await btn('Guardar abono').click();
    await p.getByText('Venta V-00164',{exact:true}).waitFor();
    await p.waitForTimeout(3500);
    await snap('manual-detalle');
    await btn('Cerrar ventana').click();
    await btn('Reportes').click();
    await size(1230,810);
    await snap('manual-reporte');
    assert.deepStrictEqual(qa.errors,[]);
  }finally{await qa.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});


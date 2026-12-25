'use strict';
const assert=require('node:assert/strict');
const {start}=require('./driver.cjs');
async function run(){
  const qa=await start();
  const {page:p,snap,size,errors}=qa;
  const nav=label=>p.locator('.sidebar').getByRole('button',{name:label,exact:true}).click();
  const click=(text,root=p)=>root.getByRole('button',{name:text,exact:true}).click();
  const dlg=()=>p.getByRole('dialog').last();
  const field=label=>dlg().getByLabel(label,{exact:true});
  const close=()=>click('Cerrar ventana',dlg());
  const snapshot=()=>p.evaluate(()=>window.ventas.request('snapshot'));
  const notes=[];
  async function record(name,capture=true){
    await p.waitForTimeout(180);
    if(capture)await snap(name);
    const overflow=await p.evaluate(()=>{
      const suspicious=[...document.querySelectorAll('main,.dialog-body,.dialog,.topbar,.side-status,.stats,.card,.table-wrap,.heading,.heading-text,.dialog-head,.dialog-foot,.split-chart,.task-line,.toolbar,.tab,.stat-value,.amount-input,.line-row,.sale-layout,.combo-list,.btn,.step')].filter(e=>
        e.clientWidth && e.scrollWidth-e.clientWidth>3 && !e.closest('[inert]')).map(el=>[el.className,el.clientWidth,el.scrollWidth]);
      const box=document.querySelector('.dialog:not([inert])');
      return {suspicious,width:innerWidth,height:innerHeight,cutoff:!!(box&&box.getBoundingClientRect().bottom>innerHeight)};
    });
    if(overflow.suspicious.length || overflow.cutoff)notes.push([name,overflow]);
    console.log('Vista',name,overflow.width,overflow.height);
  }
  try{
    await p.getByText('Registra tu primera venta').waitFor();
    await size(1390,856);
    await record('guia-inicio');
    await click('Ver demostración');await p.getByText('Actividad del periodo').waitFor();
    await p.waitForTimeout(3650);
    await record('guia-resumen');
    for(const label of ['Ventas','Cobranza','Clientes','Catálogo','Reportes','Configuración','Ayuda']){
      await nav(label);await record('guia-'+label.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase());
    }
    await nav('Clientes');
    await p.getByText('Lucía Vargas',{exact:true}).or(p.getByText('Lucía Martínez',{exact:true})).first().click();
    await record('perfil');
    await close();
    await nav('Cobranza');
    await p.getByRole('button',{name:'Abonar'}).first().click();
    await field('Importe del abono').fill('500');
    await field('Forma de pago').selectOption('Transferencia');
    await field('Referencia o nota · Opcional').fill('Pago parcial');
    await record('guia-abono');
    await close();await click('Descartar',dlg());
    await nav('Ventas');await click('Nueva venta');
    await click('Crédito',dlg());
    await field('Cliente').fill('Lucia');
    await p.locator('.combo-list [role=option]').filter({hasText:'Lucía Martínez'}).first().click();
    await field('Concepto 1').fill('organizador');
    await p.locator('.combo-list [role=option]').filter({hasText:'Organizador'}).first().click();
    await field('Cantidad 1').fill('2');
    await click('Agregar concepto');
    await field('Concepto 2').fill('agenda');
    await p.locator('.combo-list [role=option]').filter({hasText:'Agenda'}).first().click();
    await field('Anticipo').fill('200');
    await field('Descuento').fill('80');
    await field('Forma de pago').selectOption('Transferencia');
    await dlg().getByText('Por cobrar',{exact:true}).click();
    assert.ok((await dlg().innerText()).includes('$1,000.00'));
    await record('guia-credito');
    await size(965,610);
    await record('corta-credito');
    await click('Registrar venta');
    await p.getByText('Venta V-00164',{exact:true}).waitFor();
    const db=await snapshot();
    assert.equal(db.sales[0].total,120000);assert.equal(db.sales[0].balance,100000);
    await record('corta-detalle');
    await close();
    for(const label of ['Resumen','Ventas','Cobranza','Clientes','Catálogo','Reportes','Configuración','Ayuda']){
      await nav(label);await record('corta-'+label.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase());
    }
    await nav('Reportes');await click('Este mes');await click('Elegir fechas…');
    await record('periodo');
    await close();
    await nav('Clientes');await click('Nuevo cliente');await record('corta-cliente');await close();
    await click('Contraer menú');
    await nav('Resumen');await record('menu-compacto');
    await p.locator('.bell').click();await record('alertas');await close();
    await p.keyboard.press('Control+k');await p.locator('.search-dialog input').fill('Lucia');
    await record('buscar');await close();
    console.log('REVISION',JSON.stringify(notes));
    assert.deepStrictEqual(errors,[]);
  }catch(e){
    console.error((await p.locator('body').innerText()).slice(-1100));
    await snap('review-failure').catch(()=>{});throw e;
  }finally{await qa.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});


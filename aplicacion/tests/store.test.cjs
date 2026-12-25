'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {Store}=require('../core/store.cjs');
const {localDate,validDate,scaled,lineTotal,dayDiff,addDays,status,sum}=require('../core/rules.cjs');
const {LocalData,inspect,saveCopy,verifyDatabase}=require('../core/backups.cjs');
const {demoData}=require('../core/demo.cjs');
const today='2026-12-22';
let counter=0;
const key=()=>'prueba-unitaria-'+(++counter);
function setup(t,api=new Store(':memory:',()=>today)) {
  t.after(()=>api.close());
  const c=api.saveCustomer({name:'María García',email:'maria@example.com'});
  const p=api.saveProduct({name:'Servicio',sku:'a01',price:1555});
  function data(overrides={}) {
    return {kind:'credit',customerId:c,token:key(),date:'2026-12-02',due:'2026-12-21',
      items:[{productId:p,name:'Servicio',qty:1500,price:1555},{name:'Paquete',qty:2000,price:5000}],
      discount:333,method:'Efectivo',...overrides};
  }
  function pay(saleId,amount,overrides={}) {
    return api.pay({saleId,token:key(),amount,date:today,method:'Transferencia',...overrides});
  }
  return {s:api,c,p,data,pay};
}
function temp(t) {
  const target=fs.mkdtempSync(path.join(os.tmpdir(),'ventas-test-'));
  t.after(()=>fs.rmSync(target,{recursive:true,force:true}));
  return target;
}
test('cantidades y precios en enteros, fechas locales y redondeo comercial',()=>{
  assert.equal(scaled('4,56'),456);
  assert.equal(scaled('.5'),50);
  assert.equal(scaled('0.125',3),125);
  for(const x of ['1.234','1,000.40','1e2','-1','-0','1 000','','1..0',Infinity])assert.ok(Number.isNaN(scaled(x)));
  assert.equal(lineTotal(1555,1500),2333);
  assert.equal(lineTotal(1,500),1);
  assert.equal(validDate('2025-02-29'),false);
  assert.equal(validDate('2024-02-29'),true);
  assert.equal(addDays('2024-02-28',2),'2024-03-01');
  assert.equal(dayDiff('2026-12-31','2027-01-01'),1);
  assert.equal(localDate(new Date(2025,0,1,0,0)),'2025-01-01');
});
test('contado liquida de inmediato y admite público general', t=>{
  const {s,data,pay}=setup(t);
  const input=data({kind:'cash',customerId:null});
  const id=s.createSale(input);
  assert.equal(s.createSale(input),id);
  const {sale,payments}=s.details(id);
  assert.equal(sale.total,12000);
  assert.equal(sale.balance,0);
  assert.equal(sale.paid,12000);
  assert.equal(sale.due,null);
  assert.equal(sale.customer,'Público general');
  assert.equal(payments.length,1);
  assert.equal(payments[0].kind,'cash');
  assert.throws(()=>pay(id,1),/saldo pendiente/);
});
test('crédito sin pago inicial, pago parcial, vencimiento, liquidación e idempotencia',t=>{
  const {s,data,pay}=setup(t);
  const id=s.createSale(data());
  const current=()=>s.details(id).sale;
  assert.equal(current().balance,12000);
  assert.equal(status(current(),'2026-12-19'),'Pendiente');
  assert.equal(status(current(),'2026-12-21'),'Vence hoy');
  assert.equal(status(current(),today),'Vencida');
  const token=key();
  const first=pay(id,3200,{token});
  assert.equal(pay(id,3200,{token}),first);
  assert.equal(current().balance,8800);
  assert.equal(status(current(),'2026-12-18'),'Parcial');
  assert.throws(()=>pay(id,8801),/supera/);
  assert.throws(()=>pay(id,0),/importe/);
  pay(id,8800);
  assert.equal(status(current(),today),'Pagada');
  assert.equal(current().balance,0);
  assert.equal(s.snapshot().sales.length,1);
  assert.equal(s.snapshot().payments.length,2);
});
test('el anticipo y las anulaciones modifican saldos sin borrar movimientos',t=>{
  const {s,c,data,pay}=setup(t);
  const id=s.createSale(data({advance:5000}));
  assert.equal(s.details(id).sale.balance,7000);
  assert.throws(()=>s.setActive({entity:'customer',recordId:c,active:false}),/saldo/);
  const payment=pay(id,2000);
  const initial=s.details(id).payments[0];
  assert.throws(()=>s.voidRecord({recordId:initial.id,entity:'payment',reason:'Prueba'}),/abono vigente/);
  s.voidRecord({entity:'payment',recordId:payment,reason:'Duplicado'});
  assert.equal(s.details(id).sale.balance,7000);
  assert.throws(()=>s.voidRecord({entity:'sale',recordId:id,reason:'   '}),/motivo/);
  s.voidRecord({entity:'sale',recordId:id,reason:'Cancelación'});
  assert.equal(s.details(id).payments[1].void_reason,'Duplicado');
  assert.equal(s.details(id).payments.length,2);
  const {sale}=s.details(id);
  assert.equal(sale.paid,0);assert.equal(sale.balance,0);
  assert.equal(status(sale,today),'Anulada');
  assert.ok(s.snapshot().payments.every(p=>p.void_at));
  assert.throws(()=>pay(id,1),/saldo/);
  verifyDatabase(s.db);
});
test('validaciones en el motor y reversión ante errores luego de insertar',t=>{
  const {s,data,pay}=setup(t);
  for(const invalid of [{customerId:null},{customerId:123},{due:'2026-12-01'},{date:'2026-12-23'},
    {due:'2026-02-30'},{discount:12333},{advance:12000},{items:[]},{items:[{name:'a',qty:1,price:1}]},
    {items:[{name:'a',qty:1000,price:1.1}]},{items:[{name:'a',qty:1,price:0}]},{kind:'cash',method:'sin especificar'}]){
    assert.throws(()=>s.createSale(data(invalid)));
  }
  assert.equal(s.snapshot().sales.length,0);
  assert.equal(s.rows('SELECT * FROM items').length,0);
  const id=s.createSale(data());
  for(const invalid of [{date:'2026-12-01'},{date:'2026-12-23'},{date:'2026-02-29'},{method:'inválido'}]){
    assert.throws(()=>pay(id,50,invalid));
  }
  assert.equal(s.snapshot().payments.length,0);
});
test('historial de precios, datos del cliente, tareas y archivado',t=>{
  const {s,c,p,data}=setup(t);
  const id=s.createSale(data({kind:'cash'}));
  s.saveCustomer({id:c,name:'María Luna'});
  s.saveProduct({id:p,sku:'A01',price:800,name:'Otro'});
  assert.throws(()=>s.saveProduct({sku:'a01',price:100,name:'Otro'}),/código/);
  const {sale,items}=s.details(id);
  assert.equal(sale.customer_name,'María García');
  assert.equal(sale.customer,'María Luna');
  assert.equal(items[0].price,1555);
  assert.equal(items[0].name,'Servicio');
  s.followup({customerId:c,note:'Solo una nota'});
  const taskId=s.followup({customerId:c,note:'Llamar',due:today});
  const archive=()=>s.setActive({entity:'customer',recordId:c,active:false});
  assert.throws(archive,/seguimientos/);
  s.closeTask({taskId,closed:true});
  archive();
  assert.throws(()=>s.createSale(data()),/activo/);
  s.setActive({entity:'customer',recordId:c,active:true});
  s.setActive({entity:'product',recordId:p,active:false});
  assert.throws(()=>s.createSale(data()),/archivado/);
  assert.throws(()=>s.saveSettings({currency:'USD',days:30}),/moneda/);
});
test('persiste y restaura, incluye copia de rescate, rechaza archivos extraños',t=>{
  const home=temp(t);
  const live=new LocalData(home);
  const external=path.join(home,'mis ventas con acentos á.sqlite');
  assert.ok(live.last);assert.equal(live.notice,'');
  live.store.saveCustomer({name:'Primera'});
  saveCopy(live.store,external);
  assert.equal(inspect(external).customers,1);
  live.store.saveCustomer({name:'Después'});
  const attempt=live.prepare(external);
  const rescue=live.restore(attempt.staged);
  assert.equal(inspect(rescue).customers,2);
  assert.equal(live.store.snapshot().customers.length,1);
  assert.throws(()=>saveCopy(live.store,live.file),/ubicación/);
  fs.writeFileSync(external,'texto');
  assert.throws(()=>live.prepare(external),/respaldo/);
  assert.equal(live.store.snapshot().customers.length,1);
  live.close();
  assert.equal(inspect(path.join(live.backups,'ultimo-cierre.sqlite')).customers,1);
  const reopened=new LocalData(home);
  assert.equal(reopened.store.snapshot().customers[0].name,'Primera');
  reopened.close();
});
test('el respaldo de cierre se actualiza después de editar y no al consultar',t=>{
  const home=temp(t);
  const a=new LocalData(home);
  a.store.saveCustomer({name:'Antes del cierre'});
  a.close();
  const file=path.join(home,'respaldos','ultimo-cierre.sqlite');
  const initial=fs.statSync(file).mtimeMs;
  assert.equal(inspect(file).customers,1);
  const b=new LocalData(home);
  b.store.snapshot();
  b.close();
  assert.equal(initial,fs.statSync(file).mtimeMs);
  const c=new LocalData(home);
  c.store.saveCustomer({name:'Tras reabrir'});
  c.close();
  assert.equal(inspect(file).customers,2);
});
test('datos de demostración en memoria, conciliación completa y mes variable',()=>{
  for(const d of ['2026-01-01','2026-12-22','2024-03-01']){
    const s=demoData(d),x=s.snapshot();
    assert.equal(verifyDatabase(s.db).customers,16);
    assert.equal(sum(x.sales,'total'),sum(x.sales,'balance')+sum(x.payments,'amount'));
    assert.equal(x.sales.filter(s=>s.balance>0).length,10);
    assert.equal(s.filename,':memory:');
    s.close();
  }
});


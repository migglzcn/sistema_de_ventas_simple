'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openChecked,mayRecover,activateRecovery}=require('../core/recover.cjs');
const {saveCopy,inspect,verifyDatabase}=require('../core/backups.cjs');
const {Store}=require('../core/store.cjs');
const {printDoc}=require('../core/print.cjs');
const {reportSheets,makeBook}=require('../core/export.cjs');
const {unzipSync,strFromU8}=require('fflate');
const {localDate,addDays}=require('../core/rules.cjs');
function temporary(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ventas-recuperacion-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
test('recuperar una base ilegible preserva el archivo original y valida el reemplazo',t=>{
  const dir=temporary(t),file=path.join(dir,'ventas.sqlite'),copy=path.join(dir,'copia.sqlite');
  const a=openChecked(dir);
  a.store.saveCustomer({name:'Actividad'});
  saveCopy(a.store,copy);
  a.close();
  fs.writeFileSync(file,'original dañado');
  let problem;
  try{openChecked(dir);}catch(e){problem=e;}
  assert.equal(mayRecover(problem,dir),true);
  const wrong=path.join(dir,'copia-incorrecta.sqlite');
  fs.writeFileSync(wrong,'inválida');
  assert.throws(()=>activateRecovery(dir,wrong,problem));
  assert.equal(fs.readFileSync(file,'utf8'),'original dañado');
  const b=activateRecovery(dir,copy,problem);
  assert.equal(b.store.snapshot().customers[0].name,'Actividad');
  b.close();
  const old=fs.readdirSync(b.backups).find(i=>i.endsWith('.dañado'));
  assert.equal(fs.readFileSync(path.join(b.backups,old),'utf8'),'original dañado');
});
test('rechaza bases vacías y protege formatos posteriores o archivos con una transacción',t=>{
  const dir=temporary(t),file=path.join(dir,'ventas.sqlite');
  fs.writeFileSync(file,'');
  assert.throws(()=>openChecked(dir),/vacío/);
  fs.writeFileSync(file+'-journal','original');
  assert.equal(mayRecover({errcode:11},dir),false);
  fs.unlinkSync(file+'-journal');
  const a=new Store(file);
  a.db.exec('PRAGMA user_version=2');
  a.close();
  let problem;
  try{openChecked(dir);}catch(e){problem=e;}
  assert.ok(problem);
  assert.equal(mayRecover(problem,dir),false);
  assert.throws(()=>inspect(file),/otra versión/);
});
test('la verificación rechaza saldos y conceptos inconsistentes',()=>{
  const s=new Store();
  s.createSale({token:'muestra-101',date:localDate(),kind:'cash',items:[{name:'A',qty:1000,price:800}],method:'Efectivo'});
  s.db.exec('UPDATE items SET price=799');
  assert.throws(()=>verifyDatabase(s.db),/inconsistentes/);
  s.db.exec('UPDATE items SET price=800; UPDATE payments SET amount=500;');
  assert.throws(()=>verifyDatabase(s.db),/inconsistentes/);
  s.close();
});
test('Excel y comprobante tratan los campos de usuario como texto y distinguen los periodos',()=>{
  const s=new Store(),today=localDate(),yesterday=addDays(today,-1);
  const c=s.saveCustomer({name:'=1+1 <prueba> & "ventana"'});
  const saleId=s.createSale({token:'muestra-102',kind:'credit',customerId:c,date:yesterday,due:today,
    items:[{name:'</td><script>etiqueta</script>',qty:1000,price:15000}],discount:1000});
  s.pay({saleId,token:'muestra-103',method:'Efectivo',date:today,amount:6500});
  const output=printDoc(s,{kind:'sale',saleId},true);
  assert.ok(!output.html.includes('<script>'));
  assert.ok(output.html.includes('&lt;prueba&gt;'));
  assert.ok(output.html.includes('DEMOSTRACIÓN'));
  const report=reportSheets(s,today,today);
  assert.equal(report.find(q=>q.name==='Ventas').rows.length,1);
  assert.equal(report.find(q=>q.name==='Cobros').rows.length,2);
  assert.equal(report[0].rows.find(r=>r[0]==='Ventas netas')[1].v,0);
  assert.equal(report[0].rows.find(r=>r[0]==='Cobrado en el periodo')[1].v,65);
  assert.equal(report[0].rows.find(r=>r[0]==='Por cobrar de todas las fechas')[1].v,75);
  const files=unzipSync(makeBook(report));
  const sheet=strFromU8(files['xl/worksheets/sheet4.xml']);
  assert.ok(sheet.includes('=1+1 &lt;prueba&gt;'));
  assert.ok(!sheet.includes('<f>'));
  s.close();
});
test('dos conexiones en la misma base no permiten cobrar por encima del saldo',t=>{
  const file=path.join(temporary(t),'ventas.sqlite');
  const a=new Store(file),b=new Store(file);
  try{
    const customerId=a.saveCustomer({name:'Nombre de prueba'});
    const saleId=a.createSale({token:'muestra-104',date:localDate(),due:localDate(),kind:'credit',customerId,
      items:[{name:'B',qty:1000,price:10000}]});
    const pay={saleId,token:'muestra-105',date:localDate(),method:'Tarjeta',amount:6000};
    a.pay(pay);
    assert.throws(()=>b.pay({...pay,token:'muestra-106'}),/supera/);
    assert.equal(b.details(saleId).sale.balance,4000);
    b.pay({...pay,token:'muestra-107',amount:4000});
    assert.equal(a.details(saleId).sale.balance,0);
  }finally{a.close();b.close();}
});


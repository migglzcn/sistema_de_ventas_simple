'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { UserError, check, clean, int, id, date, localDate, method, lineTotal, MAX_MONEY, MAX_QTY, CURRENCIES } = require('./rules.cjs');
const SCHEMA = fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8');
const APP_ID = 1447382612;
const FORMAT = 1;

function stamp() {
  const d = new Date();
  return localDate(d)+'T'+d.toTimeString().slice(0,8);
}
function requestId(value) {
  check(typeof value==='string' && /^[a-zA-Z0-9-]{8,80}$/.test(value),'Vuelve a abrir el formulario e intenta de nuevo.');
  return value;
}
function verifyFormat(db) {
  check(db.prepare('PRAGMA application_id').get().application_id===APP_ID,'El archivo no es una base de CRM de Ventas.');
  check(db.prepare('PRAGMA user_version').get().user_version===FORMAT,'Este archivo corresponde a otra versión de CRM de Ventas.');
}
function transact(db,fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result=fn();
    db.exec('COMMIT');
    return result;
  } catch(error) {
    if(db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

class Store {
  constructor(filename=':memory:',today=localDate) {
    this.filename=filename;
    this.today=today;
    if(filename!==':memory:') fs.mkdirSync(path.dirname(filename),{recursive:true});
    const db=this.db=new DatabaseSync(filename);
    try {
      db.exec('PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=5000;');
      if(!db.prepare("SELECT name FROM sqlite_master LIMIT 1").get() && !db.prepare('PRAGMA user_version').get().user_version)
        transact(db,()=>db.exec(SCHEMA));
      verifyFormat(db);
      // La bitácora de reversión permite cambiar el archivo de forma segura al restaurar.
      db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL;');
    } catch(err) { db.close(); throw err; }
  }
  close() { this.db.close(); }
  run(sql,...params) { return this.db.prepare(sql).run(...params); }
  get(sql,...params) { return this.db.prepare(sql).get(...params); }
  rows(sql,...params) { return this.db.prepare(sql).all(...params); }
  settings() { return this.get('SELECT * FROM settings'); }
  snapshot() {
    return {
      settings:this.settings(),
      customers:this.rows('SELECT * FROM customers ORDER BY name COLLATE NOCASE,id'),
      products:this.rows('SELECT * FROM products ORDER BY name COLLATE NOCASE,id'),
      sales:this.rows('SELECT * FROM ledger ORDER BY date DESC,id DESC'),
      payments:this.rows(`SELECT p.id,p.sale_id,p.kind,p.amount,p.date,p.method,p.notes,p.created_at,p.void_at,p.void_reason
        FROM payments p ORDER BY p.date DESC,p.id DESC`),
      followups:this.rows('SELECT * FROM followups ORDER BY id DESC')
    };
  }
  details(saleId) {
    const sale=this.get('SELECT * FROM ledger WHERE id=?',id(saleId));
    check(sale,'No se encontró la venta.');
    const items=this.rows('SELECT * FROM items WHERE sale_id=? ORDER BY id', sale.id);
    const payments=this.rows('SELECT * FROM payments WHERE sale_id=? ORDER BY date,id',sale.id);
    return {sale,items,payments};
  }
  itemsBetween(from,to) {
    date(from,'el inicio del periodo'); date(to,'el fin del periodo');
    check(from<=to,'Elige un periodo válido.');
    return this.rows(`SELECT i.*,s.date,s.discount,s.subtotal FROM items i JOIN sales s ON s.id=i.sale_id
      WHERE s.void_at IS NULL AND s.date BETWEEN ? AND ? ORDER BY s.date DESC,s.id DESC,i.id`,from,to);
  }
  saveSettings(input) {
    const old=this.settings();
    const currency=input.currency;
    check(typeof currency==='string' && Object.hasOwn(CURRENCIES,currency),'Selecciona la moneda.');
    check(currency===old.currency || !this.get('SELECT id FROM sales LIMIT 1') && !this.get('SELECT id FROM products LIMIT 1'),
      'La moneda queda fija al registrar el primer precio o venta.');
    const args=[clean(input.business,100,'nombre del negocio'),clean(input.phone,40,'teléfono'),
      clean(input.address,240,'dirección'),currency,int(input.days,3650,'el plazo de crédito'),clean(input.footer,300,'mensaje')];
    this.run('UPDATE settings SET business=?,phone=?,address=?,currency=?,days=?,footer=? WHERE id=1',...args);
    return 1;
  }
  saveCustomer(i) {
    const args=[clean(i.name,120,'nombre del cliente',true),clean(i.phone,40,'teléfono'),clean(i.email,150,'correo'),
      clean(i.address,240,'dirección'),clean(i.notes,1500,'notas')];
    check(!args[2] || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(args[2]),'Escribe un correo electrónico válido.');
    if(i.id!=null) {
      check(this.run('UPDATE customers SET name=?,phone=?,email=?,address=?,notes=? WHERE id=?',...args,id(i.id)).changes,'No se encontró el cliente.');
      return i.id;
    }
    return this.run('INSERT INTO customers(name,phone,email,address,notes,created_at) VALUES(?,?,?,?,?,?)',...args,stamp()).lastInsertRowid;
  }
  saveProduct(i) {
    const args=[clean(i.name,140,'nombre del producto o servicio',true),clean(i.sku,45,'código').toUpperCase(),
      int(i.price,MAX_MONEY,'el precio',1)];
    if(args[1]) check(!this.get('SELECT id FROM products WHERE sku=? COLLATE NOCASE AND id<>?',args[1],i.id==null ? 0 : id(i.id)),
      'Este código ya pertenece a otro concepto. Revisa también los archivados.');
    if(i.id!=null) {
      check(this.run('UPDATE products SET name=?,sku=?,price=? WHERE id=?',...args,id(i.id)).changes,'No se encontró el concepto.');
      return i.id;
    }
    return this.run('INSERT INTO products(name,sku,price,created_at) VALUES(?,?,?,?)',...args,stamp()).lastInsertRowid;
  }
  setActive({entity,recordId,active}) {
    check(entity==='customer'||entity==='product','Tipo de registro desconocido.');
    check(typeof active==='boolean','Estado desconocido.');
    const table=entity==='customer'?'customers':'products';
    if(!active && entity==='customer'){
      check(!this.get('SELECT id FROM ledger WHERE customer_id=? AND balance>0 LIMIT 1',id(recordId)),'El cliente todavía tiene saldo pendiente.');
      check(!this.get('SELECT id FROM followups WHERE customer_id=? AND due IS NOT NULL AND closed_at IS NULL LIMIT 1',recordId),
        'Completa los seguimientos del cliente antes de archivarlo.');
    }
    check(this.run(`UPDATE ${table} SET active=? WHERE id=?`,Number(active),id(recordId)).changes,'Registro no encontrado.');
    return recordId;
  }
  customer(customerId, active=true) {
    const c=this.get('SELECT * FROM customers WHERE id=?',id(customerId));
    check(c && (!active || c.active),'Selecciona un cliente activo.');
    return c;
  }
  followup({customerId,note,due}) {
    this.customer(customerId);
    const text=clean(note,1000,'nota',true);
    return this.run('INSERT INTO followups(customer_id,note,due,created_at) VALUES(?,?,?,?)',
      customerId,text,due?date(due,'la fecha de seguimiento'):null,stamp()).lastInsertRowid;
  }
  closeTask({taskId,closed}) {
    const item=this.get('SELECT * FROM followups WHERE id=? AND due IS NOT NULL',id(taskId));
    check(item && typeof closed==='boolean','No se encontró el seguimiento.');
    this.customer(item.customer_id);
    this.run('UPDATE followups SET closed_at=? WHERE id=?',closed?stamp():null,taskId);
    return taskId;
  }
  createSale(input) {
    return transact(this.db,()=>{
      const key=requestId(input.token);
      const prev=this.get('SELECT id FROM sales WHERE token=?',key);
      if(prev) return prev.id;
      const day=date(input.date,'la fecha de venta');
      check(day<=this.today(),'La venta no puede tener una fecha futura.');
      check(['credit','cash'].includes(input.kind),'Selecciona contado o crédito.');
      const credit=input.kind==='credit';
      check(!credit || input.customerId,'Selecciona un cliente para vender a crédito.');
      const client=input.customerId!=null ? this.customer(input.customerId) : null;
      const due=credit?date(input.due,'la fecha de vencimiento'):null;
      check(!credit || due>=day,'El vencimiento no puede ser anterior a la venta.');
      check(Array.isArray(input.items) && input.items.length>=1 && input.items.length<=200,'Agrega de 1 a 200 conceptos.');
      const items=input.items.map((item,n)=>{
        const pos=' del concepto '+(n+1);
        const productId=item.productId==null?null:id(item.productId);
        if(productId) check(this.get('SELECT id FROM products WHERE id=? AND active=1',productId),'Hay un concepto archivado.');
        const name=clean(item.name,140,'descripción'+pos,true);
        const qty=int(item.qty,MAX_QTY,'la cantidad'+pos,1);
        const price=int(item.price,MAX_MONEY,'el precio'+pos,1);
        const amount=int(lineTotal(price,qty),MAX_MONEY,'el importe'+pos,1);
        return {productId,name,qty,price,amount};
      });
      const subtotal=int(items.reduce((a,i)=>a+i.amount,0),MAX_MONEY,'el subtotal',1);
      const discount=int(input.discount??0,MAX_MONEY,'el descuento');
      check(discount<subtotal,'El descuento debe ser menor que el subtotal.');
      const total=subtotal-discount;
      const paid=credit?int(input.advance??0,MAX_MONEY,'el anticipo'):total;
      check(!credit || paid<total,'El anticipo debe ser menor que el total. Para pagar todo, selecciona contado.');
      const now=stamp();
      const saleId=this.run(`INSERT INTO sales(token,date,customer_id,customer_name,kind,due,subtotal,discount,total,notes,created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,key,day,client?.id??null,client?.name??'Público general',input.kind,due,subtotal,discount,total,clean(input.notes,1000,'notas'),now).lastInsertRowid;
      const add=this.db.prepare('INSERT INTO items(sale_id,product_id,name,qty,price,amount) VALUES(?,?,?,?,?,?)');
      for(const item of items) add.run(saleId,item.productId,item.name,item.qty,item.price,item.amount);
      if(paid) this.run('INSERT INTO payments(token,sale_id,kind,date,amount,method,created_at) VALUES (?,?,?,?,?,?,?)',
        'sale-'+key,saleId,credit?'advance':'cash',day,paid,method(input.method),now);
      return saleId;
    });
  }
  pay(input) {
    return transact(this.db,()=>{
      const key='pay-'+requestId(input.token);
      const prev=this.get('SELECT id FROM payments WHERE token=?',key);
      if(prev) return prev.id;
      const s=this.get('SELECT * FROM ledger WHERE id=?',id(input.saleId));
      check(s && !s.void_at && s.balance>0,'La venta ya no tiene saldo pendiente.');
      const day=date(input.date,'la fecha del abono');
      check(day>=s.date && day<=this.today(),'La fecha del abono debe estar entre la venta y hoy.');
      const amount=int(input.amount,MAX_MONEY,'el importe del abono',1);
      check(amount<=s.balance,'El abono supera el saldo pendiente.');
      return this.run(`INSERT INTO payments(token,sale_id,kind,date,amount,method,notes,created_at)
        VALUES(?,?,'payment',?,?,?,?,?)`,key,s.id,day,amount,method(input.method),clean(input.notes,350,'referencia'),stamp()).lastInsertRowid;
    });
  }
  voidRecord({entity,recordId,reason}) {
    return transact(this.db,()=>{
      check(['sale','payment'].includes(entity),'No se reconoce el movimiento.');
      const text=clean(reason,350,'motivo',true), now=stamp();
      if(entity==='payment'){
        const p=this.get("SELECT * FROM payments WHERE id=? AND kind='payment' AND void_at IS NULL",id(recordId));
        check(p,'Solo puedes anular un abono vigente. El pago inicial forma parte de la venta.');
        this.customerForReopening(p.sale_id);
        this.run('UPDATE payments SET void_at=?, void_reason=? WHERE id=?',now,text,recordId);
        return p.sale_id;
      }
      check(this.run('UPDATE sales SET void_at=?,void_reason=? WHERE id=? AND void_at IS NULL',now,text,id(recordId)).changes,'La venta no está vigente.');
      this.run('UPDATE payments SET void_at=?, void_reason=? WHERE sale_id=? AND void_at IS NULL',now,'Venta anulada. '+text,recordId);
      return recordId;
    });
  }
  customerForReopening(saleId) {
    const sale=this.get('SELECT customer_id FROM sales WHERE id=?',saleId);
    check(this.customer(sale.customer_id,false).active,'Reactiva al cliente antes de reabrir su saldo.');
  }
}
module.exports={Store,SCHEMA,verifyFormat,transact,UserError};


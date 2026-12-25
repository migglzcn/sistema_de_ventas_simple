'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {Store,verifyFormat,SCHEMA,UserError}=require('./store.cjs');
const {check,localDate,validDate,CURRENCIES,lineTotal}=require('./rules.cjs');
function schemaOf(db){
  return JSON.stringify(db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name,type").all());
}
function referenceSchema(){
  const db=new DatabaseSync(':memory:');
  try {db.exec(SCHEMA);return schemaOf(db);} finally {db.close();}
}
const model=referenceSchema();

function verifyDatabase(db) {
  verifyFormat(db);
  check(schemaOf(db)===model,'La estructura del respaldo no coincide con esta aplicación.');
  const safe=(value)=>check(value,'El respaldo contiene datos dañados o inconsistentes.');
  safe(db.prepare('PRAGMA quick_check').get().quick_check==='ok');
  safe(!db.prepare('PRAGMA foreign_key_check').get());
  const cfg=db.prepare('SELECT * FROM settings WHERE id=1').get();
  safe(cfg && Object.hasOwn(CURRENCIES,cfg.currency));
  safe(!db.prepare(`SELECT s.id FROM ledger s LEFT JOIN
    (SELECT sale_id,SUM(amount) AS subtotal FROM items GROUP BY sale_id) i ON i.sale_id=s.id
    WHERE i.subtotal IS NULL OR i.subtotal<>s.subtotal OR s.balance<0 OR (s.kind='cash' AND s.balance<>0) LIMIT 1`).get());
  safe(!db.prepare(`SELECT p.id FROM payments p JOIN sales s ON p.sale_id=s.id
    WHERE p.date<s.date OR (s.void_at IS NOT NULL AND p.void_at IS NULL)
      OR (s.kind='cash' AND p.kind<>'cash') OR (s.kind='credit' AND p.kind='cash') LIMIT 1`).get());
  for(const {date,due} of db.prepare('SELECT date,due FROM sales UNION SELECT date,NULL FROM payments UNION SELECT due,NULL FROM followups WHERE due IS NOT NULL').iterate()){
    safe(validDate(date) && (!due || validDate(due)));
  }
  for(const {price,qty,amount} of db.prepare('SELECT price,qty,amount FROM items').iterate()) safe(lineTotal(price,qty)===amount);
  return {business:cfg.business,currency:cfg.currency, sales:db.prepare('SELECT COUNT(*) AS qty FROM sales').get().qty,
    customers:db.prepare('SELECT COUNT(*) AS qty FROM customers').get().qty};
}
function inspect(file) {
  let db;
  try {
    check(fs.statSync(file).isFile() && fs.statSync(file).size>0,'El archivo está vacío.');
    db=new DatabaseSync(file,{readOnly:true});
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');
    return verifyDatabase(db);
  } catch(e){
    if(e instanceof UserError) throw e;
    throw new UserError('No se pudo leer el respaldo. Selecciona una copia válida de CRM de Ventas.');
  } finally {db?.close();}
}
function samePath(a,b) {
  return path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
}
function saveCopy(store,destination) {
  check(store.filename!==':memory:' && !samePath(store.filename,destination),'Elige una ubicación distinta de la base en uso.');
  const temp=path.join(path.dirname(destination),'.ventas-'+randomUUID()+'.tmp');
  try{
    store.db.prepare('VACUUM INTO ?').run(temp);
    inspect(temp);
    fs.renameSync(temp,destination);
  } finally { fs.rmSync(temp,{force:true}); }
}

class LocalData {
  constructor(dir) {
    this.dir=dir;
    this.backups=path.join(dir,'respaldos');
    this.file=path.join(dir,'ventas.sqlite');
    this.store=new Store(this.file);
    this.initialChanges=this.store.get('SELECT total_changes() AS n').n;
    this.notice='';
    this.last='';
    this.daily();
  }
  daily() {
    const today=localDate();
    if(this.last===today) return;
    try{
      fs.mkdirSync(this.backups,{recursive:true});
      const file=path.join(this.backups,'diario-'+today+'.sqlite');
      if(!fs.existsSync(file)) saveCopy(this.store,file);
      else inspect(file);
      const files=fs.readdirSync(this.backups).filter(f=>/^diario-\d{4}-\d\d-\d\d\.sqlite$/.test(f)).sort();
      for(const name of files.slice(0,-7)) fs.unlinkSync(path.join(this.backups,name));
      this.notice='';
      this.last=today;
    }catch(e) {
      this.notice='No se pudo crear o verificar la copia diaria. Guarda un respaldo manual en otra carpeta.';
      console.warn('Error de copia diaria',e.message);
    }
  }
  prepare(source){
    check(!samePath(this.file,source),'Este es el archivo actual. Elige una copia de respaldo.');
    const staged=path.join(this.dir,'restaurar-'+randomUUID()+'.tmp');
    try {
      fs.copyFileSync(source,staged,fs.constants.COPYFILE_EXCL);
      const summary=inspect(staged);
      return {staged,summary};
    } catch(e) {
      fs.rmSync(staged,{force:true});
      throw e;
    }
  }
  restore(staged) {
    check(samePath(path.dirname(staged),this.dir) && /^restaurar-[a-f0-9-]+\.tmp$/.test(path.basename(staged)),'Archivo temporal incorrecto.');
    inspect(staged);
    fs.mkdirSync(this.backups,{recursive:true});
    const rescue=path.join(this.backups,'antes-de-restaurar-'+localDate()+'-'+Date.now()+'.sqlite');
    saveCopy(this.store,rescue);
    this.store.close();
    try{
      fs.renameSync(staged,this.file);
      this.store=new Store(this.file);
      this.initialChanges=-1;
    }catch(e) {
      if(!fs.existsSync(staged)) fs.copyFileSync(rescue,this.file);
      this.store=new Store(this.file);
      throw e;
    }
    this.daily();
    return rescue;
  }
  close(){
    if(!this.store.db.isOpen) return;
    try{
      if(this.store.get('SELECT total_changes() AS n').n!==this.initialChanges){
        fs.mkdirSync(this.backups,{recursive:true});
        saveCopy(this.store,path.join(this.backups,'ultimo-cierre.sqlite'));
      }
    }catch(error){
      // La base ya está confirmada. Un error al copiar no debe impedir su cierre.
      console.warn('No se pudo guardar la copia de cierre',error.message);
    }finally {this.store.close();}
  }
}
module.exports={LocalData,inspect,saveCopy,verifyDatabase,samePath};


'use strict';

// Este módulo se comparte con el formulario. La base vuelve a validar cada valor.
const METHODS = ['Efectivo', 'Transferencia', 'Tarjeta', 'Otro'];
const CURRENCIES = {
  MXN: 'Peso mexicano', USD: 'Dólar estadounidense', EUR: 'Euro', COP: 'Peso colombiano',
  PEN: 'Sol peruano', ARS: 'Peso argentino', CLP: 'Peso chileno', GTQ: 'Quetzal',
  CRC: 'Colón costarricense', DOP: 'Peso dominicano', HNL: 'Lempira', UYU: 'Peso uruguayo',
  BOB: 'Boliviano', NIO: 'Córdoba'
};
const MAX_MONEY = 99_999_999_999; // Centavos por operación.
const MAX_QTY = 999_999_999; // Milésimas de unidad.
class UserError extends Error { constructor(msg) { super(msg); this.name='UserError'; } }
function check(value, message) {
  if (!value) throw new UserError(message);
}
function clean(value, max, name, required=false) {
  check(value == null || typeof value === 'string', 'Revisa el campo ' + name + '.');
  const s=(value ?? '').trim();
  check(!required || s, 'Completa el campo ' + name + '.');
  check(s.length<=max && !/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s), 'Revisa el campo ' + name + ' (máx. ' + max + ' caracteres).');
  return s;
}
function int(value, max, label, min=0) {
  check(Number.isSafeInteger(value) && value>=min && value<=max,'Revisa ' + label + '.');
  return value;
}
function id(value) {
  return int(value, Number.MAX_SAFE_INTEGER,'el identificador',1);
}
function localDate(d = new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function validDate(s) {
  if (typeof s !== 'string' || !/^(19|20|21)\d\d-\d\d-\d\d$/.test(s)) return false;
  const d=new Date(s + 'T12:00:00');
  return !Number.isNaN(d.getTime()) && localDate(d)===s;
}
function date(value, label) {
  check(validDate(value), 'Revisa ' + label + '.');
  return value;
}
function addDays(s,n) {
  const d=new Date(s + 'T12:00:00');
  d.setDate(d.getDate()+n);
  return localDate(d);
}
function dayDiff(from,to) {
  return Math.round((Date.parse(to)-Date.parse(from))/86400000);
}
function method(s) {
  check(METHODS.includes(s), 'Selecciona una forma de pago.');
  return s;
}
// Admite coma o punto decimal, sin separadores de miles ambiguos.
function scaled(input, digits=2) {
  const s=String(input ?? '').trim().replace(',','.');
  if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return NaN;
  const [whole,decimal='']=s.split('.');
  if(decimal.length>digits) return NaN;
  const result=Number((whole||'0')+decimal.padEnd(digits,'0'));
  return Number.isSafeInteger(result) ? result : NaN;
}
function lineTotal(price,qty) {
  if(!Number.isSafeInteger(price) || !Number.isSafeInteger(qty)) return NaN;
  const value = Number((BigInt(price)*BigInt(qty)+500n)/1000n);
  return Number.isSafeInteger(value) ? value : NaN;
}
function series(n,prefix='V') {
  return prefix + '-' + String(n).padStart(5,'0');
}
function normalize(s) {
  return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
}
function status(s,today=localDate()) {
  if(s.void_at) return 'Anulada';
  if(!s.balance) return 'Pagada';
  if(s.due<today) return 'Vencida';
  if(s.due===today) return 'Vence hoy';
  return s.paid>0 ? 'Parcial' : 'Pendiente';
}
function terms(s) {
  return s.kind==='credit'?'Crédito':'Contado';
}
function formatMoney(n,currency='MXN',symbol=true) {
  const label = (Math.abs(n)/100).toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
  const sign=({EUR:'€', PEN:'S/ ',GTQ:'Q ',CRC:'₡',HNL:'L ',BOB:'Bs ',NIO:'C$'})[currency]||'$';
  return (n<0?'−':'') + (symbol ? sign : '') + label;
}
function formatQty(n) {
  return (n/1000).toLocaleString('es-MX',{maximumFractionDigits:3});
}
function shortDate(s, includeYear=true) {
  if(!s) return '—';
  const [y,m,d]=s.slice(0,10).split('-');
  return d+' '+['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][Number(m)-1]+(includeYear?' '+y:'');
}
function sum(rows,key) {
  return rows.reduce((acc,r)=>acc+(typeof key==='function'?key(r):r[key]),0);
}
module.exports={METHODS, CURRENCIES, MAX_MONEY,MAX_QTY,UserError,check,clean,int,id,localDate,validDate,date,addDays,dayDiff,
  method,scaled,lineTotal,series,normalize,status,terms,formatMoney,formatQty,shortDate,sum};


'use strict';
const {esc}=require('./html.cjs');
const {check,shortDate,formatMoney,formatQty,status,terms,series,localDate,sum}=require('./rules.cjs');
const {payType}=require('./export.cjs');
const css=`
@page{size:letter;margin:17mm 16mm}
*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
body{margin:0;color:#122747;font:10.5pt/1.45 'Segoe UI',sans-serif;font-variant-numeric:tabular-nums}
header{border-top:5px solid #145eda;display:flex;justify-content:space-between;gap:30px;padding:22px 0 20px;align-items:flex-start}
.title{flex:1}.number{font-size:16pt;font-weight:650;text-align:right;color:#1754b7}
h1{font-size:21pt;line-height:1.2;margin:0 0 4px;letter-spacing:-.6px}
h2{font-size:13pt;margin:20px 0 7px;break-after:avoid}
p{margin:4px 0 0}small,.muted,footer{font-size:9pt;color:#526681;font-weight:400}
.client{display:flex;gap:16px;justify-content:space-between;align-items:flex-start;background:#eff5ff;border-radius:9px;padding:15px 18px;margin-bottom:18px}
.client>div:first-child{flex:1}.client>div+div{text-align:right}
label{display:block;text-transform:uppercase;letter-spacing:.8px;color:#355881;font-size:8pt;font-weight:600;margin-bottom:4px}
strong{font-size:12pt;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:10pt}
tr,.avoid{break-inside:avoid}
th,td{padding:9px 7px;text-align:left;border-bottom:1px solid #dae2f0;vertical-align:top}
th{font-size:9pt;font-weight:600;background:#f3f6fa;color:#415575}
th:first-child,td:first-child{padding-left:10px}
td:last-child,th:last-child,.right{text-align:right;white-space:nowrap}
div,td,p{overflow-wrap:anywhere;min-width:0}
.pre{white-space:pre-wrap}
.totals{width:52%;margin:16px 0 0 auto;break-inside:avoid}
.row{display:flex;justify-content:space-between;padding:4px 10px}
.total{font-size:13pt;color:#144aa0;background:#edf4ff;font-weight:600;border-radius:6px;padding:9px 10px;margin-top:5px}
footer{border-top:1px solid #dce5f3;margin-top:26px;padding-top:12px;break-inside:avoid}
.demo{background:#fdf1d6;color:#875106;text-align:center;padding:7px;font-weight:600}
.amt{display:block;color:#154cb6;font-size:21pt}
.due{color:#a33424}
`;
function printDoc(store,input,demo=false) {
  const cfg=store.settings();
  const m=n=>esc(formatMoney(n,cfg.currency));
  const today=localDate();
  let title,number,day,section;
  const row=(label,value,bold=false)=>`<div class="row${bold?' total':''}"><span>${label}</span><span>${m(value)}</span></div>`;
  const note=(label,text)=>text?`<h2>${label}</h2><p class="pre">${esc(text)}</p>`:'';
  const clientBlock=(customer,label,value)=>`<div class="client"><div><label>Cliente</label><strong>${esc(customer)}</strong></div><div><label>${label}</label><strong>${value}</strong></div></div>`;
  if(input.kind==='statement'){
    const c=store.customer(input.customerId,false);
    title='Estado de cuenta';
    number=series(c.id,'C');
    day=today;
    const sales=store.rows('SELECT * FROM ledger WHERE customer_id=? AND void_at IS NULL AND balance>0 ORDER BY due,id',c.id);
    const due=sum(sales.filter(s=>s.due<today),'balance');
    section=clientBlock(c.name,'Saldo por pagar',m(sum(sales,'balance')))+`
      <h2>Ventas con saldo al ${shortDate(today)}</h2>
      ${sales.length?`<table><thead><tr><th>Folio</th><th>Venta</th><th>Vencimiento</th><th class="right">Total</th><th class="right">Pagado</th><th>Saldo</th></tr></thead>
      <tbody>${sales.map(s=>`<tr><td>${series(s.id)}</td><td>${shortDate(s.date)}</td><td class="${s.due<today?'due':''}">${shortDate(s.due)}</td><td class="right">${m(s.total)}</td><td class="right">${m(s.paid)}</td><td>${m(s.balance)}</td></tr>`).join('')}</tbody></table>
      <div class="totals">${row('Saldo vencido',due)}${row('Saldo vigente',sum(sales,'balance')-due)}${row('Por pagar',sum(sales,'balance'),true)}</div>`:'<p>No hay cuentas pendientes a la fecha de emisión.</p>'}`;
  }else{
    const {sale:s,items,payments}=store.details(input.saleId);
    check(!s.void_at,'La venta está anulada.');
    const paid=payments.filter(p=>!p.void_at);
    if(input.kind==='payment'){
      const p=paid.find(p=>p.id===input.paymentId);
      check(p,'El pago no está disponible.');
      title='Recibo de pago';
      day=p.date;number=series(p.id,'R');
      section=clientBlock(s.customer_name,'Folio de venta',series(s.id))+`
      <div class="avoid"><label>Importe recibido</label><strong class="amt">${m(p.amount)} ${cfg.currency}</strong>
      <p>${payType[p.kind]} · ${esc(p.method)} · ${shortDate(p.date)}</p>${note('Referencia',p.notes)}</div>
      <h2>Situación de la venta al ${shortDate(today)}</h2>
      <table><thead><tr><th>Venta</th><th>Fecha</th><th>Condición</th><th>Vencimiento</th><th>Estado</th></tr></thead>
      <tbody><tr><td>${series(s.id)}</td><td>${shortDate(s.date)}</td><td>${terms(s)}</td><td>${shortDate(s.due)}</td><td>${status(s)}</td></tr></tbody></table>
      <div class="totals">${row('Total de la venta',s.total)}${row('Pagado a la fecha',s.paid)}${row('Saldo actual',s.balance,true)}</div>`;
    } else {
      check(input.kind==='sale','Elige un tipo de comprobante.');
      title='Nota de venta';number=series(s.id);day=s.date;
      section=clientBlock(s.customer_name,terms(s)+' · '+status(s),s.due?'Vence el '+shortDate(s.due):'Pago de contado')+`
      <table><thead><tr><th>Concepto</th><th class="right">Cantidad</th><th class="right">Precio unitario</th><th>Importe</th></tr></thead>
      <tbody>${items.map(i=>`<tr><td>${esc(i.name)}</td><td class="right">${formatQty(i.qty)}</td><td class="right">${m(i.price)}</td><td>${m(i.amount)}</td></tr>`).join('')}</tbody></table>
      <div class="totals">${s.discount?row('Subtotal',s.subtotal)+row('Descuento',-s.discount):''}${row('Total',s.total)}${row('Pagado a la fecha',s.paid)}${row('Saldo actual',s.balance,true)}</div>
      ${paid.length?`<h2>Pagos registrados</h2>
      <table><thead><tr><th>Recibo</th><th>Fecha</th><th>Tipo</th><th>Forma de pago</th><th>Importe</th></tr></thead>
      <tbody>${paid.map(p=>`<tr><td>${series(p.id,'R')}</td><td>${shortDate(p.date)}</td><td>${payType[p.kind]}</td><td>${esc(p.method)}</td><td>${m(p.amount)}</td></tr>`).join('')}</tbody></table>`:''}
      ${note('Observaciones',s.notes)}`;
    }
  }
  const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>${title} ${number}</title><style>${css}</style></head>
    <body>${demo?'<div class="demo">DEMOSTRACIÓN · DATOS FICTICIOS</div>':''}
    <header><div class="title"><h1>${title}</h1>${cfg.business?`<strong>${esc(cfg.business)}</strong>`:''}<p class="muted">${[cfg.address,cfg.phone].filter(Boolean).map(esc).join(' · ')}</p></div>
    <div class="number">${number}<div class="muted">${shortDate(day)}</div><div class="muted">${cfg.currency}</div></div></header>
    ${section}
    <footer>${cfg.footer?`<p class="pre">${esc(cfg.footer)}</p>`:''}
    <p>Emitido el ${shortDate(today)} · Importes en ${cfg.currency} · Comprobante de control interno, sin validez fiscal.</p></footer></body></html>`;
  return {title,number,html};
}
module.exports={printDoc};


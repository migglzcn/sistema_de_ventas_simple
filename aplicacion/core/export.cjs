'use strict';
const {zipSync,strToU8}=require('fflate');
const {check,validDate,series,status,shortDate,localDate,terms,dayDiff,sum,METHODS}=require('./rules.cjs');
const {esc}=require('./html.cjs');

const start='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNS='http://schemas.openxmlformats.org/package/2006/';
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
const ref=n=>String.fromCharCode(65+n);
const dateCell=v=>v?{v:Date.parse(v.slice(0,10))/86400000+25569,s:3}:'';
const money=v=>({v:v/100,s:2});
const qty=v=>({v:v/1000,s:4});
function sheetXML({widths,rows}) {
  check(rows.length<=1048576,'El reporte es muy grande. Acorta el periodo.');
  const range='A1:'+ref(widths.length-1)+rows.length;
  const cols=widths.map((width,i)=>`<col min="${i+1}" max="${i+1}" customWidth="1" width="${width}"/>`).join('');
  const body=rows.map((row,i)=>{
    const cells=row.map((value,j)=>{
      const addr=ref(j)+(i+1);
      if(value && typeof value==='object')return `<c r="${addr}" s="${value.s}"><v>${value.v}</v></c>`;
      if(typeof value==='number')return `<c r="${addr}"><v>${value}</v></c>`;
      // Todas las entradas de texto se escriben como cadenas, nunca como fórmulas.
      return `<c r="${addr}" s="${i?0:1}" t="inlineStr"><is><t xml:space="preserve">${esc(value??'')}</t></is></c>`;
    }).join('');
    return `<row r="${i+1}" ht="${i?20:27}" customHeight="1">${cells}</row>`;
  }).join('');
  return start+`<worksheet xmlns="${ns}"><dimension ref="${range}"/><sheetViews><sheetView workbookViewId="0" showGridLines="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData><autoFilter ref="${range}"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
function makeBook(sheets) {
  const files={};
  function part(name,xml){files[name]=strToU8(xml);}
  const mappings=sheets.map((s,i)=>({i:i+1,name:s.name,target:'worksheets/sheet'+(i+1)+'.xml'}));
  const links=map=>start+`<Relationships xmlns="${packageNS}relationships">${map}</Relationships>`;
  const relationship=(id,kind,file)=>`<Relationship Id="rId${id}" Type="${rel}/${kind}" Target="${file}"/>`;
  part('_rels/.rels',links(relationship(1,'officeDocument','xl/workbook.xml')));
  part('xl/_rels/workbook.xml.rels',links(mappings.map(m=>relationship(m.i,'worksheet',m.target)).join('')+relationship(mappings.length+1,'styles','styles.xml')));
  part('xl/workbook.xml',start+`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${mappings.map(m=>`<sheet name="${esc(m.name)}" sheetId="${m.i}" r:id="rId${m.i}"/>`).join('')}</sheets></workbook>`);
  part('[Content_Types].xml',start+`<Types xmlns="${packageNS}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${mime}styles+xml"/>${mappings.map(m=>`<Override PartName="/xl/${m.target}" ContentType="${mime}worksheet+xml"/>`).join('')}</Types>`);
  part('xl/styles.xml',start+`<styleSheet xmlns="${ns}">
  <numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="#,##0.000"/></numFmts>
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/><color rgb="FF223451"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1755B9"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
  <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" indent="1" horizontal="left"/></xf>
  ${[164,165,166].map(n=>`<xf numFmtId="${n}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}</cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  mappings.forEach((m,i)=>part('xl/'+m.target,sheetXML(sheets[i])));
  return Buffer.from(zipSync(files,{level:5}));
}
const payType={cash:'Contado',advance:'Anticipo',payment:'Abono'};
function reportSheets(store,from,to,demo=false) {
  check(validDate(from)&&validDate(to)&&from<=to,'Revisa el periodo del reporte.');
  const x=store.snapshot(),today=localDate();
  const salesById=new Map(x.sales.map(s=>[s.id,s]));
  const inPeriod=r=>!r.void_at && r.date>=from && r.date<=to;
  const sales=x.sales.filter(inPeriod);
  const payments=x.payments.filter(inPeriod);
  const open=x.sales.filter(s=>s.balance>0).sort((a,b)=>a.due.localeCompare(b.due));
  const late=open.filter(s=>s.due<today);
  const items=store.itemsBetween(from,to);
  const currency=x.settings.currency;
  const sheets=[
    {name:'Resumen',widths:[42,36],rows:[
      ['Indicador',demo?'DEMOSTRACIÓN':'Resultado'],['Negocio',x.settings.business||'CRM de Ventas'],
      ['Moneda',currency],['Periodo de ventas y cobros',shortDate(from)+' al '+shortDate(to)],
      ['Operaciones vigentes',sales.length],['Ventas netas',money(sum(sales,'total'))],
      ['De contado',money(sum(sales.filter(s=>s.kind==='cash'),'total'))],['A crédito',money(sum(sales.filter(s=>s.kind==='credit'),'total'))],
      ['Cobrado en el periodo',money(sum(payments,'amount'))],
      ...METHODS.map(method=>['Cobros por '+method.toLowerCase(),money(sum(payments.filter(p=>p.method===method),'amount'))]),
      ['Fecha de consulta de saldos',dateCell(today)],['Por cobrar de todas las fechas',money(sum(open,'balance'))],
      ['Saldo vencido',money(sum(late,'balance'))],['Ventas anuladas','Excluidas de los totales']
    ]},
    {name:'Ventas',widths:[16,17,34,18,18,18,18,21,20,18,17,50],rows:[
      ['Folio','Fecha','Cliente','Condición','Subtotal','Descuento','Total','Cobrado a hoy','Saldo a hoy','Vencimiento','Estado','Notas'],
      ...sales.map(s=>[series(s.id),dateCell(s.date),s.customer,terms(s),money(s.subtotal),money(s.discount),money(s.total),money(s.paid),money(s.balance),dateCell(s.due),status(s),s.notes])]},
    {name:'Conceptos',widths:[16,17,42,17,21,25],rows:[
      ['Folio','Fecha','Concepto','Cantidad','Precio unitario','Antes de descuento'],
      ...items.map(i=>[series(i.sale_id),dateCell(i.date),i.name,qty(i.qty),money(i.price),money(i.amount)])]},
    {name:'Cobros',widths:[16,16,17,34,20,21,18,45],rows:[
      ['Recibo','Venta','Fecha','Cliente','Tipo','Forma de pago','Importe','Referencia'],
      ...payments.map(p=>[series(p.id,'R'),series(p.sale_id),dateCell(p.date),salesById.get(p.sale_id).customer,payType[p.kind],p.method,money(p.amount),p.notes])]},
    {name:'Cartera actual',widths:[16,34,20,17,18,18,18,18,18,19],rows:[
      ['Folio','Cliente','Teléfono','Fecha','Vencimiento','Total','Cobrado','Saldo','Estado','Días de atraso'],
      ...open.map(s=>[series(s.id),s.customer,s.phone,dateCell(s.date),dateCell(s.due),money(s.total),money(s.paid),money(s.balance),status(s),Math.max(0,dayDiff(s.due,today))])]}
  ];
  return sheets;
}
module.exports={makeBook,reportSheets,payType};


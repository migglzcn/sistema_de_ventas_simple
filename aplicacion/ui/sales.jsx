import React,{useState} from 'react';
import {useCRM,cn,Icon,IB,Heading,NewSale,Search,Select,Blank,Badge,Button,Person,Paged,Stat,Tabs,Link,
  rowKey,series,shortDate,status,terms,sum,dayDiff,matches,saleMatches,payLabels} from './kit.jsx';
import {useRange,DateRange} from './controls.jsx';
export {SaleForm} from './sale-form.jsx';
export {SaleDetail,PayForm,VoidDialog} from './sale-detail.jsx';

export function SalesTable({rows,compact=false,hideClient=false}){
  const {today,m,open}=useCRM();
  return <div className="table-wrap"><table className={cn('click-table',compact&&'condensed')}>
    <thead><tr><th>Folio</th>{!hideClient&&<th>Cliente</th>}<th>Fecha</th>{!compact&&<th>Condición</th>}
      <th className="num">Total</th>{!compact&&<th className="num">Saldo</th>}<th>Estado</th><th className="end-cell"/></tr></thead>
    <tbody>{rows.map(s=><tr key={s.id} {...rowKey(()=>open('detail',{id:s.id}))}>
      <td className="folio">{series(s.id)}</td>{!hideClient&&<td className="customer-cell"><Person id={s.customer_id} name={s.customer} compact={hideClient}/></td>}
      <td>{shortDate(s.date,!compact)}</td>{!compact&&<td>{terms(s)}</td>}
      <td className={cn('num','semibold',s.void_at&&'strike')}>{m(s.total)}</td>
      {!compact&&<td className={cn('num',s.balance>0&&'blue-text')}>{m(s.balance)}</td>}
      <td><Badge value={status(s,today)}/></td><td className="end-cell"><Icon name="ChevronRight" size={16}/></td>
    </tr>)}</tbody></table></div>;
}

export function Sales({initial='all',condition='all',state='all',period}){
  const {sales,m,today,open}=useCRM();
  const range=useRange(period?'other':initial,period);
  const [query,setQuery]=useState(''),[kind,setKind]=useState(condition),[filter,setFilter]=useState(state);
  const test=s=>filter==='all'||(filter==='live'&&!s.void_at)||(filter==='paid'&&!s.balance&&!s.void_at)||
    (filter==='open'&&s.balance>0)||(filter==='void'&&!!s.void_at)||(filter==='late'&&s.balance>0&&s.due<today);
  const rows=sales.filter(s=>range.inRange(s)&&(kind==='all'||s.kind===kind)&&test(s)&&saleMatches(query,s));
  const current=rows.filter(s=>!s.void_at);
  return <>
    <Heading title="Ventas" subtitle="Historial de ventas y comprobantes."><DateRange range={range}/><NewSale/></Heading>
    <section className="card">
      <div className="toolbar"><Search placeholder="Buscar por folio, cliente o nota" value={query} onChange={setQuery}/>
        <Select label="Condición" value={kind} onChange={setKind} options={[['all','Contado y crédito'],['cash','Contado'],['credit','Crédito']]}/>
        <Select label="Estado" value={filter} onChange={setFilter} options={[['all','Todos los estados'],['live','Sin anuladas'],['paid','Pagadas'],['open','Con saldo'],['late','Vencidas'],['void','Anuladas']]}/></div>
      {rows.length>0&&<div className="table-summary"><span>Ventas vigentes <b>{current.length}</b></span><span>Importe <b>{m(sum(current,'total'))}</b></span><span>Saldo <b>{m(sum(current,'balance'))}</b></span></div>}
      <Paged items={rows} reset={query+filter+kind+range.from+range.to}
        empty={!sales.length?<Blank title="Tu historial empieza con la primera venta" text="Registra una operación de contado o a crédito para consultar aquí su saldo y comprobante." icon="ShoppingBag" action={<NewSale/>}/>:undefined}>
        {list=><SalesTable rows={list}/>}</Paged>
    </section>
  </>;
}
export function DueText({s}) {
  const {today}=useCRM();
  const n=dayDiff(today,s.due);
  return <span className={cn('deadline',n<0&&'error-text',n===0&&'amber-text')}>
    {n===0?'Vence hoy':n===1?'Vence mañana':n===-1?'1 día de atraso':n<0?(-n)+' días de atraso':'En '+n+' días'}</span>;
}
export function PaymentsTable({list}){
  const {saleMap,open,m,print}=useCRM();
  return <div className="table-wrap"><table className="click-table">
    <thead><tr><th>Recibo</th><th>Venta</th><th>Cliente</th><th>Fecha</th><th>Tipo</th><th>Forma de pago</th><th className="num">Importe</th><th/></tr></thead>
    <tbody>{list.map(p=>{
      const s=saleMap.get(p.sale_id);
      return <tr key={p.id} {...rowKey(()=>open('detail',{id:s.id}))}>
        <td className="folio">{series(p.id,'R')}</td><td>{series(s.id)}</td><td className="customer-cell"><Person name={s.customer} id={s.customer_id} compact/></td>
        <td>{shortDate(p.date)}</td><td>{payLabels[p.kind]}</td><td>{p.method}</td><td className="num semibold">{m(p.amount)}</td>
        <td><IB name="FileDown" label={'Guardar recibo '+series(p.id,'R')} onClick={e=>{e.stopPropagation();print({kind:'payment',saleId:s.id,paymentId:p.id});}}/></td>
      </tr>;
    })}</tbody></table></div>;
}

export function Collections({tab='pending',initial='all',period='all',dates}){
  const {today,openSales,overdue,m,open,activePayments,saleMap,sales}=useCRM();
  const [view,setView]=useState(tab),[query,setQuery]=useState(''),[filter,setFilter]=useState(initial);
  const range=useRange(period,dates);
  const now=openSales.filter(s=>s.due===today);
  const future=openSales.filter(s=>s.due>today);
  const pending=view==='pending';
  const change=value=>{setView(value);setQuery('');};
  const select=value=>{change('pending');setFilter(value);};
  const list=pending?openSales.filter(s=>(filter==='all'||(filter==='late'&&s.due<today)||(filter==='today'&&s.due===today)||(filter==='upcoming'&&s.due>today))&&saleMatches(query,s))
    :activePayments.filter(p=>range.inRange(p)&&matches(query,series(p.id,'R'),series(p.sale_id),p.notes,p.method,saleMap.get(p.sale_id).customer));
  return <><Heading title="Cobranza" subtitle="Saldos de todas las fechas e historial de pagos."><NewSale/></Heading>
    <div className="stats">
      {[['Por cobrar',openSales,'all','Wallet','blue'],['Vencido',overdue,'late','ClockAlert','red'],
        ['Vence hoy',now,'today','CalendarClock','amber'],['Por vencer',future,'upcoming','CalendarDays','teal']].map(([label,rows,key,icon,tone])=>
        <Stat key={key} label={label} value={m(sum(rows,'balance'))} caption={rows.length+(rows.length===1?' cuenta':' cuentas')} icon={icon} tone={tone} onClick={()=>select(key)}/>)}
    </div>
    <section className="card">
      <div className="table-tabs"><Tabs label="Cobranza" value={view} onChange={change} items={[['pending','Cuentas por cobrar',openSales.length],['payments','Historial de cobros']]}/></div>
      <div className="toolbar">
        <Search placeholder={pending?'Buscar cliente, teléfono o folio':'Buscar recibo, cliente o folio'} value={query} onChange={setQuery}/>
        {pending?<Select label="Vencimiento" value={filter} onChange={setFilter} options={[['all','Todos los vencimientos'],['late','Vencidas'],['today','Vencen hoy'],['upcoming','Por vencer']]}/>:<DateRange range={range}/>}
        <div className="toolbar-result">{pending?'Saldo':'Cobrado'} <b>{m(sum(list,pending?'balance':'amount'))}</b></div>
      </div>
      <Paged items={list} reset={view+query+filter+range.label} empty={pending&&!openSales.length?<Blank icon="CircleCheck" title="Sin cuentas por cobrar" text="Aquí aparecerán las ventas a crédito con saldo pendiente."/>:!pending&&!activePayments.length?<Blank icon="Wallet" title="Aún no hay cobros" text="Los pagos de contado, anticipos y abonos se mostrarán aquí."/>:undefined}>
      {rows=>pending?<div className="table-wrap"><table className="click-table">
        <thead><tr><th>Folio</th><th>Cliente</th><th>Vencimiento</th><th className="num">Total</th><th className="num">Pagado</th><th className="num">Saldo</th><th/></tr></thead>
        <tbody>{rows.map(s=><tr key={s.id} {...rowKey(()=>open('detail',{id:s.id}))}>
          <td className="folio">{series(s.id)}</td><td className="customer-cell"><Person name={s.customer} id={s.customer_id} sub={s.phone}/></td>
          <td><strong>{shortDate(s.due)}</strong><DueText s={s}/></td><td className="num">{m(s.total)}</td><td className="num">{m(s.paid)}</td>
          <td className="num semibold">{m(s.balance)}</td><td className="num"><Button small tone="soft" icon="Plus" onClick={e=>{e.stopPropagation();open('pay',{id:s.id});}}>Abonar</Button></td>
        </tr>)}</tbody>
      </table></div>:<PaymentsTable list={rows}/>}</Paged>
    </section></>;
}


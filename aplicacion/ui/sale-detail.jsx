import React,{useState,useContext,useEffect} from 'react';
import {useCRM,Layer,rpc,getError,useAction,Icon,IB,Button,Dialog,Alert,Cancel,Badge,Link,Field,Input,Select,Amount,
  cn,shortDate,keygen,scaled,moneyInput,METHODS,series,status,terms,formatQty,payLabels,dayDiff} from './kit.jsx';

export function SaleDetail({id,fresh=false}){
  const {saleMap,payments,m,print,open,today,settings,customerMap,replace}=useCRM();
  const {close}=useContext(Layer);
  const [items,setItems]=useState([]),[error,setError]=useState('');
  const s=saleMap.get(id);
  const history=payments.filter(p=>p.sale_id===id);
  useEffect(()=>{rpc('details',{saleId:id}).then(data=>setItems(data.items)).catch(e=>setError(getError(e)));},[id]);
  if(!s)return <Dialog title="Venta"><Alert>No se encontró esta venta.</Alert></Dialog>;
  const doc={kind:'sale',saleId:id};
  const voided=!!s.void_at;
  return <Dialog title={'Venta '+series(id)} icon="ReceiptText" sub={shortDate(s.date)+' · '+terms(s)+' · '+settings.currency} size="large" error={error}
    footer={<>
      {fresh?<Button className="left-btn" icon="Plus" tone="soft" onClick={()=>replace('sale')}>Otra venta</Button>:<Button className="left-btn" onClick={close}>Cerrar</Button>}
      {!voided&&<><Button icon="Printer" onClick={()=>print(doc,'print')}>Imprimir</Button>
        <Button icon="FileDown" tone={s.balance>0?'':'primary'} onClick={()=>print(doc)}>Guardar PDF</Button></>}
      {s.balance>0&&<Button tone="primary" icon="HandCoins" onClick={()=>open('pay',{id,returnToDetail:true})}>Registrar abono</Button>}
    </>}>
    <div className="spread client-heading"><div className="grow ell">
      <span className="mini-label">Cliente</span>
      {s.customer_id?<button className="name-link ell" type="button" onClick={()=>open('customer',{id:s.customer_id})}>{s.customer}<Icon name="ExternalLink" size={14}/></button>:
        <h3>{s.customer}</h3>}
      {s.customer_name!==s.customer&&<small>Nombre en la nota · {s.customer_name}</small>}
      {s.phone&&<div className="small-text">{s.phone}</div>}</div>
      <div className="text-right"><Badge value={status(s,today)}/>{s.due&&<div className="small-text">Vencimiento · {shortDate(s.due)}</div>}</div>
    </div>
    {voided&&<Alert>Venta anulada el {shortDate(s.void_at)}. Motivo: {s.void_reason}</Alert>}
    <div className="detail-stat">
      <div><span>Total</span><b>{m(s.total)}</b></div><div><span>Pagado</span><b>{m(s.paid)}</b></div>
      <div className={s.balance?'blue-text':''}><span>Saldo pendiente</span><b>{m(s.balance)}</b></div>
    </div>
    <h3>Conceptos</h3>
    <div className="table-wrap inner-table">
      <table><thead><tr><th>Descripción</th><th className="num">Cantidad</th><th className="num">Precio</th><th className="num">Importe</th></tr></thead>
        <tbody>{items.map(l=><tr key={l.id}><td className="wrap">{l.name}</td><td className="num">{formatQty(l.qty)}</td>
          <td className="num">{m(l.price)}</td><td className="num">{m(l.amount)}</td></tr>)}</tbody></table>
    </div>
    {s.discount>0&&<p className="small-text text-right">Subtotal {m(s.subtotal)} · Descuento {m(s.discount)}</p>}
    {s.notes&&<p className="note-text">{s.notes}</p>}
    <div className="sub-head"><h3>Historial de pagos</h3></div>
    {!history.length?<p className="small-text">Aún no hay pagos registrados.</p>:
      <div className="movement-list">{history.map(p=><div className={cn('movement',p.void_at&&'canceled')} key={p.id}>
        <span className="square mint"><Icon name="ArrowDownLeft" size={18}/></span>
        <div className="grow"><strong>{payLabels[p.kind]} · {p.method}</strong><small>{series(p.id,'R')} · {shortDate(p.date)}</small>
          {p.notes&&<small className="wrap">{p.notes}</small>}
          {p.void_at&&<small className="error-text">Anulado el {shortDate(p.void_at)} · {p.void_reason}</small>}</div>
        <b>{m(p.amount)}</b>
        {!p.void_at&&<div className="mini-actions">
          <IB label={'Guardar recibo '+series(p.id,'R')+' en PDF'} name="FileDown" onClick={()=>print({kind:'payment',saleId:id,paymentId:p.id})}/>
          <IB label={'Imprimir '+series(p.id,'R')} name="Printer" onClick={()=>print({kind:'payment',saleId:id,paymentId:p.id},'print')}/>
          {p.kind==='payment'&&<IB name="Undo2" label={'Anular abono '+series(p.id,'R')} onClick={()=>open('void',{id:p.id,entity:'payment'})}/>}</div>}
      </div>)}</div>}
    {!voided&&<div className="void-zone"><button className="danger-link" type="button" onClick={()=>open('void',{entity:'sale',id})}><Icon name="Ban" size={15}/>Anular venta</button></div>}
  </Dialog>;
}

export function PayForm({id,returnToDetail=false}){
  const {today,saleMap,m,mutate,replace,settings}=useCRM();
  const {close,mark}=useContext(Layer);
  const s=saleMap.get(id);
  const {busy,error,run}=useAction();
  const [token]=useState(keygen),[amount,setAmount]=useState(''),[method,setMethod]=useState(METHODS[0]);
  const [date,setDate]=useState(today),[notes,setNotes]=useState('');
  const value=scaled(amount||'0');
  const submit=()=>run(async()=>{
    if(!(value>0))throw Error('Escribe un importe mayor a cero con hasta dos decimales.');
    if(value>s.balance)throw Error('El abono no puede superar el saldo de '+m(s.balance)+'.');
    await mutate('pay',{token,saleId:id,amount:value,method,date,notes},value===s.balance?'Venta liquidada.':'Abono registrado.');
    if(returnToDetail)close();else replace('detail',{id});
  });
  return <Dialog title="Registrar abono" sub={series(s.id)+' · '+s.customer} icon="HandCoins" size="medium" guard busy={busy} error={error} onSubmit={submit}
    footer={<><Cancel disabled={busy}/><Button type="submit" icon="Check" busy={busy} tone="primary">{s.balance===value?'Liquidar venta':'Guardar abono'}</Button></>}>
    <div className="payment-balance"><div><small>Saldo actual · {settings.currency}</small><strong>{m(s.balance)}</strong></div>
      <Button tone="soft" small onClick={()=>{setAmount(moneyInput(s.balance));mark(true);}}>Pagar todo</Button></div>
    <div className="form-grid">
      <Field label="Importe del abono"><Amount value={amount} onChange={setAmount} label="Importe del abono" data-focus required/></Field>
      <Input label="Fecha de pago" type="date" value={date} onChange={setDate} min={s.date} max={today} required/>
      <Field label="Forma de pago" className="full"><Select value={method} onChange={setMethod} options={METHODS} label="Forma de pago"/></Field>
      <Input label="Referencia o nota" optional className="full" value={notes} onChange={setNotes} maxLength={350} placeholder="Ej. Referencia de transferencia"/>
    </div>
    <div className="spread remaining"><span>Saldo después del abono</span><b className={value>s.balance?'error-text':'blue-text'}>{value>=0&&value<=s.balance?m(s.balance-value):'Revisa el importe'}</b></div>
  </Dialog>;
}
export function VoidDialog({id,entity}){
  const {mutate,payments,m}=useCRM();
  const {close}=useContext(Layer);
  const {busy,error,run}=useAction(),[reason,setReason]=useState('');
  const sale=entity==='sale',label=sale?'venta':'abono';
  const submit=()=>run(async()=>{
    await mutate('void',{recordId:id,reason,entity},sale?'Venta anulada.':'Abono anulado y saldo actualizado.');close();
  });
  return <Dialog title={'Anular '+label+' '+series(id,sale?'V':'R')} icon="TriangleAlert" size="small" error={error} busy={busy} onSubmit={submit}
    footer={<><Cancel disabled={busy}/><Button tone="danger" type="submit" busy={busy} disabled={!reason.trim()}>Anular {label}</Button></>}>
    <Alert>{sale?'Esta venta y todos sus pagos se excluirán de los totales. No se enviará ningún reembolso.':
      'El saldo por cobrar aumentará en '+m(payments.find(p=>p.id===id).amount)+'.'} El historial se conservará. Esta acción no se puede deshacer.</Alert>
    <Input as="textarea" rows={3} label="Motivo de la anulación" required maxLength={350} value={reason} onChange={setReason} data-focus/>
  </Dialog>;
}


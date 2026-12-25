import React,{useState,useRef,useContext} from 'react';
import {Layer,useCRM,useAction,Icon,IB,Dialog,Cancel,Button,Field,Input,Select,Amount,Alert,
  cn,addDays,shortDate,keygen,scaled,lineTotal,moneyInput,METHODS,MAX_MONEY,MAX_QTY,matches,validDate,sum} from './kit.jsx';
import {Combo,CustomerPicker} from './controls.jsx';

const blank=()=>({key:keygen(),name:'',productId:null,qty:'1',price:''});
export function SaleForm({customerId,productId}){
  const {settings,today,m,mutate,replace,catalog,open,customerMap,people}=useCRM();
  const {busy,error,run,setError}=useAction(),{mark}=useContext(Layer);
  const [token]=useState(keygen),[date,setDate]=useState(today),[deadline,setDeadline]=useState('');
  const [credit,setCredit]=useState(false),[method,setMethod]=useState(METHODS[0]);
  const [client,setClient]=useState([customerId??null,'']);
  const [lines,setLines]=useState(()=>{
    const p=catalog.find(p=>p.id===productId&&p.active);
    return p?[{...blank(),name:p.name,productId:p.id,price:moneyInput(p.price)}]:[blank()];
  });
  const [notes,setNotes]=useState(''),[discount,setDiscount]=useState(''),[advance,setAdvance]=useState('');
  const table=useRef();
  const due=deadline||(validDate(date)?addDays(date,settings.days):'');
  const prices=lines.map(l=>({productId:l.productId,name:l.name.trim(),qty:scaled(l.qty,3),price:scaled(l.price)}));
  const amounts=prices.map(l=>lineTotal(l.price,l.qty));
  const subtotal=amounts.reduce((a,v)=>a+(v||0),0);
  const off=scaled(discount||'0'),total=subtotal-(off||0),initial=credit?scaled(advance||'0'):total;
  const balance=credit?Math.max(0,total-(initial||0)):0;
  const update=(key,fields)=>{
    mark(true);
    setLines(old=>old.map(l=>l.key===key?{...l,...fields}:l));
  };
  function chooseClient(id,text){setClient([id,text]);setError('');mark(true);}
  const newCustomer=()=>open('customerEdit',{initial:client[0]?'':client[1],onSaved:chooseClient});
  const add=()=>{
    mark(true);setLines(old=>[...old,blank()]);
    requestAnimationFrame(()=>table.current?.querySelector('.line-row:last-child input')?.focus());
  };
  const submit=()=>run(async()=>{
    if(credit && !client[0])throw Error('Selecciona un cliente o regístralo para vender a crédito.');
    if(!client[0]&&client[1].trim())throw Error('Selecciona el cliente de la lista, regístralo o deja el campo vacío para público general.');
    if(!validDate(date)||date>today)throw Error('Revisa la fecha de venta.');
    if(credit&&(!validDate(due)||due<date))throw Error('Elige un vencimiento igual o posterior a la venta.');
    prices.forEach((p,i)=>{
      if(!p.name)throw Error('Escribe la descripción del concepto '+(i+1)+'.');
      if(!(p.qty>0&&p.qty<=MAX_QTY))throw Error('La cantidad del concepto '+(i+1)+' debe ser positiva y tener hasta 3 decimales.');
      if(!(p.price>0&&p.price<=MAX_MONEY)) throw Error('Escribe un precio positivo con hasta 2 decimales en el concepto '+(i+1)+'.');
      if(!(amounts[i]>0&&amounts[i]<=MAX_MONEY))throw Error('El importe del concepto '+(i+1)+' está fuera de rango.');
    });
    if(!(off>=0&&off<subtotal))throw Error('El descuento debe ser menor que el subtotal y tener hasta dos decimales.');
    if(subtotal>MAX_MONEY)throw Error('El subtotal máximo por venta es '+m(MAX_MONEY)+'.');
    if(credit&&!(initial>=0&&initial<total))throw Error('El anticipo debe ser menor que el total. Si recibes el pago completo, elige contado.');
    const id=await mutate('createSale',{token,date,customerId:client[0],kind:credit?'credit':'cash',due:credit?due:null,items:prices,
      discount:off,method,advance:credit?initial:0,notes},'Venta registrada.');
    replace('detail',{id,fresh:true});
  });
  return <Dialog size="wide" title="Nueva venta" icon="ShoppingBag" className="sale-form" onSubmit={submit} guard busy={busy} error={error}
    footer={<><span className="foot-note"><Icon name="Coins" size={16}/>{credit?<span>Por cobrar <b>{m(balance)} {settings.currency}</b></span>:'Importes en '+settings.currency}</span><Cancel disabled={busy}/>
    <Button type="submit" icon="Check" tone="primary" busy={busy}>Registrar venta</Button></>}>
    <div className="sale-layout" onChange={()=>setError('')}><div className="sale-left">
      <div className="client-row">
        <Field label={credit?'Cliente':'Cliente (opcional)'}>
          <div className="client-input"><CustomerPicker id={client[0]} text={client[1]} set={chooseClient} allowPublic={!credit}/>
            <IB label="Registrar nuevo cliente" name="UserPlus" className="boxed" onClick={newCustomer}/></div>
        </Field>
        <Input type="date" label="Fecha de venta" min="1900-01-01" max={today} value={date} onChange={v=>{setDate(v);setDeadline('');}} required/>
      </div>
      <div className="line-items" ref={table}>
        <div className="line-labels"><span>Producto o servicio</span><span>Cant.</span><span>Precio unit.</span><span>Importe</span><span/></div>
        {lines.map((l,i)=>{
          const options=catalog.filter(p=>p.active&&matches(l.productId?'':l.name,p.name,p.sku)).slice(0,25);
          return <div className="line-row" key={l.key}>
            <Combo label={'Concepto '+(i+1)} value={l.name} onChange={name=>update(l.key,{name,productId:null})}
              onPick={p=>update(l.key,{name:p.name,productId:p.id,price:moneyInput(p.price)})} options={options}
              render={p=><><span className="ell">{p.sku&&<small>{p.sku} · </small>}{p.name}</span><b>{m(p.price)}</b></>}
              placeholder="Escribe o busca" focus={i===0&&!catalog.length&&!productId}/>
            <input inputMode="decimal" maxLength={11} aria-label={'Cantidad '+(i+1)} value={l.qty} onFocus={e=>e.target.select()}
              onChange={e=>update(l.key,{qty:e.target.value})}/>
            <input inputMode="decimal" maxLength={13} placeholder="0.00" aria-label={'Precio '+(i+1)} value={l.price}
              onFocus={e=>e.target.select()} onChange={e=>update(l.key,{price:e.target.value})}/>
            <strong className={cn('line-amount',amounts[i]>=1e8&&'smaller')}>{m(amounts[i]||0)}</strong>
            <IB name="Trash2" label={'Quitar concepto '+(i+1)} size={16} disabled={lines.length===1}
              onClick={()=>{mark(true);setLines(old=>old.filter(row=>row.key!==l.key));}}/>
          </div>;
        })}
      </div>
      <button type="button" className="add-line" disabled={lines.length>=200} onClick={add}><Icon name="Plus" size={16}/>Agregar concepto</button>
      <Input as="textarea" rows={2} label="Observaciones" optional value={notes} onChange={setNotes} maxLength={1000}
        placeholder="Se incluirán en la nota de venta."/>
    </div>
    <div className="sale-right">
      <Field label="Condición de venta">
        <div className="switcher">{[[false,'Contado','Banknote'],[true,'Crédito','CreditCard']].map(([value,label,icon])=>
          <button key={label} type="button" className={credit===value?'active':''} aria-pressed={credit===value}
            onClick={()=>{mark(true);setCredit(value);}}><Icon size={17} name={icon}/>{label}</button>)}</div>
      </Field>
      {credit&&<div className="credit-pair"><Input type="date" label="Vencimiento" value={due} onChange={setDeadline} min={date} max="2199-12-31" required/>
        <Field label="Anticipo" optional><Amount label="Anticipo" value={advance} onChange={setAdvance}/></Field></div>}
      {(!credit || initial>0)&&<Field label={credit?'Forma de pago del anticipo':'Forma de pago'}>
        <Select options={METHODS} value={method} onChange={setMethod} label="Forma de pago"/></Field>}
      <div className="sale-summary">
        <div className="spread"><span>Subtotal</span><strong>{m(subtotal)}</strong></div>
        <div className="spread"><span>Descuento</span><Amount value={discount} onChange={setDiscount} label="Descuento"/></div>
        <div className="spread grand-total"><b>Total</b><b>{m(Math.max(total,0))}</b></div>
        {credit?<div className="spread blue-text"><strong>Por cobrar</strong><b>{m(balance)}</b></div>:
          <small className="summary-note"><Icon name="CircleCheck" size={15}/>Se registrará el pago completo.</small>}
      </div>
    </div></div>
  </Dialog>;
}


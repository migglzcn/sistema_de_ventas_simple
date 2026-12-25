import React,{createContext,useContext,useEffect,useLayoutEffect,useRef,useState,useId} from 'react';
import * as icons from 'lucide';
import common from '../core/rules.cjs';

export const {addDays,localDate,dayDiff,shortDate,formatMoney,formatQty,series,terms,status,normalize,
  scaled,lineTotal,sum,METHODS,CURRENCIES,MAX_MONEY,MAX_QTY,validDate}=common;
export const payLabels={cash:'Contado',payment:'Abono',advance:'Anticipo'};
export const Ctx=createContext(null);
export const Layer=createContext(null);
export const useCRM=()=>useContext(Ctx);
export const rpc=(action,input)=>window.ventas.request(action,input);
export const keygen=()=>crypto.randomUUID();
export const cn=(...args)=>args.filter(Boolean).join(' ');
export const moneyInput=amount=>(amount/100).toFixed(2);
export const cap=s=>s.substring(0,1).toUpperCase()+s.substring(1);
export const dayLabel=d=>cap(new Date(d+'T12:00:00').toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'}));
export function matches(q,...values) {
  const text=normalize(values.join(' '));
  return normalize(q).split(/\s+/).every(part=>text.includes(part));
}
export function saleMatches(q,s){
  return matches(q,series(s.id),s.customer,s.customer_name,s.phone,s.notes);
}
export const getError=e=>e?.message||String(e)||'No fue posible completar la acción.';
export function useAction(){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false);
  const run=async fn=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{await fn();}catch(e){setError(getError(e));}
    finally{lock.current=false;setBusy(false);}
  };
  return {run,busy,error,setError};
}
export function Icon({name,size=18,className='',stroke=1.85,...props}){
  const shape=icons[name];
  if(!Array.isArray(shape)) {console.warn('Icono no encontrado',name);return null;}
  return <svg className={cn('icon',className)} width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    {shape.map(([tag,attrs],i)=>React.createElement(tag,{key:i,...attrs}))}</svg>;
}
export function Button({icon,children,tone='',className='',small=false,busy=false,disabled=false,type='button',...props}){
  return <button type={type} className={cn('btn',tone,small&&'sm',className)} disabled={disabled||busy} {...props}>
    {(icon||busy)&&<Icon name={busy?'LoaderCircle':icon} className={busy?'spin':''} size={small?15:18}/>} {children}
  </button>;
}
export function IB({name,label,size=18,className='',...props}){
  return <button className={cn('icon-btn',className)} aria-label={label} title={label} type="button" {...props}><Icon name={name} size={size}/></button>;
}
export function Heading({title,subtitle,children}){
  return <div className="heading"><div className="heading-text"><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div><div className="actions">{children}</div></div>;
}
export function CardTitle({children,action,sub}){
  return <div className="card-title"><div><h2>{children}</h2>{sub&&<p>{sub}</p>}</div>{action}</div>;
}
export function Link({children,onClick,arrow=true,...props}){
  return <button type="button" className="link" onClick={onClick} {...props}>{children}{arrow&&<Icon name="ArrowRight" size={15}/>}</button>;
}
export function Avatar({name,id=0,size=''}) {
  const initials=(name||'').trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
  return <span className={cn('avatar',size,'av-'+(id%6))} aria-hidden="true">{id?initials:<Icon name="UserRound" size={18}/>}</span>;
}
export function Person({name,id,sub,compact=false}){
  return <span className="person">{!compact&&<Avatar name={name} id={id}/>}<span className="ell"><strong className="ell" title={name}>{name}</strong>{sub&&<small className="ell">{sub}</small>}</span></span>;
}
export function Badge({value}){
  const tones={'Pagada':'green','Vencida':'red','Vence hoy':'amber','Parcial':'blue','Pendiente':'amber','Anulada':'slate','Archivado':'slate','Completado':'green'};
  return <span className={cn('badge',tones[value]||'blue')}>{value}</span>;
}
export function Stat({label,value,caption,icon,tone='',strong=false,onClick}){
  const El=onClick?'button':'div';
  const size=value?.length>16?'tiny-value':value?.length>13?'small-value':'';
  return <El className={cn('card stat',tone,strong&&'highlight',onClick&&'click-card')} onClick={onClick}>
    <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon name={icon} size={18}/></span></div>
    <div className={cn('stat-value',size)} title={value}>{value}</div>
    {caption&&<div className="stat-caption">{caption}</div>}
  </El>;
}
export function Blank({icon='Inbox',title,text,action,mini=false}){
  return <div className={cn('blank',mini&&'mini')}><span className="blank-art"><Icon size={mini?22:28} name={icon}/></span>
    <h3>{title}</h3>{text&&<p>{text}</p>}{action}</div>;
}
export function Tabs({value,onChange,items,label='Vista',className=''}){
  return <div className={cn('tabs',className)} role="group" aria-label={label}>{items.map(([key,label,count])=>
    <button type="button" aria-pressed={key===value} key={key} className={key===value?'active':''} onClick={()=>onChange(key)}>{label}
      {count!=null&&<span>{count}</span>}</button>)}</div>;
}
export function Search({value,onChange,placeholder='Buscar',className='',...props}){
  return <div className={cn('search',className)}><Icon name="Search" size={17}/>
    <input type="text" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)} {...props}/>
    {value&&<IB size={16} name="X" label="Limpiar búsqueda" onClick={()=>onChange('')}/>}</div>;
}
export function Field({label,hint,children,className='',optional=false,htmlFor}){
  return <div className={cn('field',className)}><label htmlFor={htmlFor}>{label}{optional&&<span> · Opcional</span>}</label>{children}{hint&&<small>{hint}</small>}</div>;
}
export function Input({label,hint,optional,className,as='input',value,onChange,...props}){
  const id=useId(),El=as;
  return <Field label={label} hint={hint} optional={optional} className={className} htmlFor={id}>
    <El id={id} value={value??''} onChange={e=>onChange(e.target.value)} {...props}/></Field>;
}
export function Select({options,value,onChange,label,className='',...props}){
  return <select aria-label={label} className={className} value={value} onChange={e=>onChange(e.target.value)} {...props}>{options.map(opt=>{
    const [key,text]=Array.isArray(opt)?opt:[opt,opt];return <option key={key} value={key}>{text}</option>;
  })}</select>;
}
export function Amount({value,onChange,label='Importe',...props}){
  const {symbol}=useCRM();
  return <div className="amount-input"><span>{symbol}</span><input type="text" inputMode="decimal" aria-label={label} placeholder="0.00"
    maxLength={13} value={value} onChange={e=>onChange(e.target.value)} onFocus={e=>e.target.select()} {...props}/></div>;
}
export function Alert({children,tone='error'}){
  return children?<div role={tone==='error'?'alert':'status'} className={cn('alert',tone)}>
    <Icon size={17} name={tone==='error'?'CircleAlert':'Info'}/><div>{children}</div></div>:null;
}
export function Pagination({total,page,onChange,size=20}){
  const pages=Math.ceil(total/size);
  const current=Math.min(page,Math.max(1,pages));
  return total?<div className="pagination"><span>{(current-1)*size+1}–{Math.min(current*size,total)} de {total} {total===1?'registro':'registros'}</span>
    {pages>1&&<div className="inline"><IB name="ChevronLeft" disabled={current===1} label="Página anterior" onClick={()=>onChange(current-1)}/>
    <span>Página {current} de {pages}</span>
    <IB name="ChevronRight" disabled={current===pages} label="Página siguiente" onClick={()=>onChange(current+1)}/></div>}</div>:null;
}
export function Paged({items,children,size=20,empty,reset=''}){
  const [n,set]=useState(1),top=useRef();
  const page=Math.min(n,Math.ceil(items.length/size)||1);
  useEffect(()=>set(1),[reset]);
  if(!items.length)return empty||<Blank title="Sin resultados" text="Prueba con otra búsqueda o cambia los filtros." icon="Search"/>;
  return <div ref={top}>{children(items.slice((page-1)*size,page*size))}
    <Pagination total={items.length} page={page} size={size} onChange={p=>{set(p);top.current.scrollIntoView({block:'nearest'});}}/></div>;
}
export const rowKey=fn=>({tabIndex:0,onClick:fn,onKeyDown:e=>{if(e.target===e.currentTarget&&e.key==='Enter')fn();}});
export function NewSale({customerId,small=false,label='Nueva venta'}){
  const {open}=useCRM();return <Button tone="primary" icon="Plus" small={small} title="Registrar una venta (F2)" onClick={()=>open('sale',{customerId})}>{label}</Button>;
}
export function Dialog({title,sub,icon,children,footer,size='',onSubmit,guard=false,busy=false,className='',error='',onDismiss}){
  const {demo}=useCRM();
  const {key,top,close,mark,requestClose}=useContext(Layer);
  const box=useRef(),errorBar=useRef(),focused=useRef(false);
  const dismiss=onDismiss||requestClose;
  useLayoutEffect(()=>{
    if(!top)return;
    const previous=document.activeElement;
    const input=focused.current?box.current:(box.current?.querySelector('[data-focus]')||box.current);
    focused.current=true;
    if(!box.current?.contains(previous))input?.focus({preventScroll:true});
    return ()=>{if(previous?.isConnected)previous.focus({preventScroll:true});};
  },[top]);
  useEffect(()=>{if(error)errorBar.current?.scrollIntoView({block:'nearest'});},[error]);
  useEffect(()=>{
    if(!top)return;
    const listen=e=>{
      if(e.defaultPrevented)return;
      if(e.key==='Escape'){e.preventDefault();if(!busy)dismiss();}
      if(e.key==='Tab'){
        const tabs=Array.from(box.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')).filter(el=>el.getClientRects().length);
        const first=tabs[0],last=tabs.at(-1);
        if(e.shiftKey && (document.activeElement===first||document.activeElement===box.current)){e.preventDefault();last?.focus();}
        else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first?.focus();}
      }
    };
    window.addEventListener('keydown',listen);return()=>window.removeEventListener('keydown',listen);
  },[top,busy,dismiss]);
  const Container=onSubmit?'form':'div';
  return <div className={cn('overlay',!top&&'behind')} inert={!top} onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)dismiss();}}>
    <Container className={cn('dialog',size,className)} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={'t-'+key}
      onSubmit={onSubmit?e=>{e.preventDefault();if(!busy)onSubmit();}:undefined}
      onChangeCapture={guard?()=>mark(true):undefined}>
      <header className="dialog-head">{icon&&<span className="square"><Icon name={icon} size={21}/></span>}
        <div className="grow"><h2 id={'t-'+key}>{title}</h2>{sub&&<p>{sub}</p>}</div>
        {demo&&<span className="demo-pill">Demostración</span>}
        <IB name="X" label="Cerrar ventana" onClick={dismiss} disabled={busy} size={21}/>
      </header>
      <div className="dialog-body">{children}</div>
      {error&&<div className="dialog-error" ref={errorBar}><Alert>{error}</Alert></div>}
      {footer&&<footer className="dialog-foot">{footer}</footer>}
    </Container>
  </div>;
}
export function Cancel({disabled=false}){const {requestClose}=useContext(Layer);return <Button disabled={disabled} onClick={requestClose}>Cancelar</Button>;}
export function Confirm({title,text,accept='Confirmar',danger=false,onAnswer}){
  const {close}=useContext(Layer);
  const answer=value=>{close();onAnswer?.(value);};
  return <Dialog size="small" title={title} icon={danger?'TriangleAlert':'CircleHelp'} onDismiss={()=>answer(false)} footer={<>
    <Button onClick={()=>answer(false)} data-focus>Cancelar</Button>
    <Button tone={danger?'danger':'primary'} onClick={()=>answer(true)}>{accept}</Button></>}>
    <p className="confirm-text">{text}</p></Dialog>;
}


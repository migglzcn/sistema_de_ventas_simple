import React,{useState,useEffect,useLayoutEffect,useRef,useId} from 'react';
import {useCRM,Icon,IB,Button,Select,Field,Input,Dialog,Layer,Alert,Cancel,addDays,shortDate,localDate,cn,validDate,matches,normalize} from './kit.jsx';

export function rangeFor(key,today,dates) {
  const start=today.slice(0,7)+'-01',prev=addDays(start,-1);
  const options={
    'today':['Hoy',today,today],'week':['Últimos 7 días',addDays(today,-6),today],
    'month':['Este mes',start,today],'30':['Últimos 30 días',addDays(today,-29),today],
    'prev':['Mes anterior',prev.slice(0,7)+'-01',prev],'year':['Este año',today.slice(0,4)+'-01-01',today],
    'all':['Todo el historial','1900-01-01',today],
    'other':dates?['Personalizado',dates[0],dates[1]]:null
  };
  const [label,from,to]=options[key]||options.month;
  return {key,from,to,label:key==='other'?shortDate(from,from.slice(0,4)!==to.slice(0,4))+' – '+shortDate(to):label};
}
export function useRange(initial='month',dates){
  const {today}=useCRM();
  const [choice,set]=useState([initial,dates]);
  const current=rangeFor(choice[0],today,choice[1]);
  return {...current,set,inRange:r=>r.date>=current.from && r.date<=current.to};
}
export function DateRange({range,all=true}){
  const {today,open}=useCRM();
  const [shown,setShown]=useState(false),ref=useRef();
  useEffect(()=>{
    const hide=e=>{if(!ref.current?.contains(e.target))setShown(false);};
    const esc=e=>{if(e.key==='Escape')setShown(false);};
    window.addEventListener('mousedown',hide);window.addEventListener('keydown',esc);
    return()=>{window.removeEventListener('mousedown',hide);window.removeEventListener('keydown',esc);};
  },[]);
  return <div ref={ref} className="range">
    <button type="button" aria-expanded={shown} className="btn" onClick={()=>setShown(!shown)}><Icon name="CalendarDays" size={17}/>{range.label}<Icon name="ChevronDown" size={15}/></button>
    {shown&&<div className="range-list pop-list">
      {[...['today','week','30','month','prev','year'],...(all?['all']:[]),'other'].map(key=>
      <button type="button" key={key} className={range.key===key?'chosen':''} onClick={()=>{
        setShown(false);
        if(key==='other')open('period',{initial:range,done:dates=>range.set(['other',dates])});
        else range.set([key]);}}>
        {key==='other'?'Elegir fechas…':rangeFor(key,today).label}{key===range.key&&<Icon name="Check" size={16}/>}</button>)}
    </div>}</div>;
}
export function PeriodDialog({initial,done}){
  const {close}=React.useContext(Layer);
  const {today}=useCRM();
  const [from,setFrom]=useState(initial.key==='all'?today.slice(0,7)+'-01':initial.from),[to,setTo]=useState(initial.to);
  const valid=validDate(from)&&validDate(to)&&from<=to&&to<=today;
  return <Dialog title="Elegir fechas" icon="CalendarRange" size="small" onSubmit={()=>{if(valid){done([from,to]);close();}}}
    footer={<><Cancel/><Button type="submit" tone="primary" disabled={!valid}>Aplicar periodo</Button></>}>
    <div className="form-grid"><Input label="Desde" value={from} onChange={setFrom} type="date" required min="1900-01-01" max={today}/>
      <Input label="Hasta" value={to} onChange={setTo} type="date" required min={from} max={today}/></div>
    {!valid&&<Alert>El inicio debe ser anterior o igual al fin. Elige fechas hasta hoy.</Alert>}
  </Dialog>;
}

export function Combo({value,label,onChange,onPick,options,render,footer,placeholder,maxLength=140,empty,clear,focus=false}){
  const [visible,setVisible]=useState(false),[pos,setPos]=useState(null),[index,setIndex]=useState(-1);
  const box=useRef(),input=useRef(),list=useRef(),unique=useId();
  const show=visible && !!(footer||options.length||empty);
  useLayoutEffect(()=>{
    if(!show)return;
    const place=()=>{
      const rect=input.current.getBoundingClientRect();
      const below=innerHeight-rect.bottom-15,above=rect.top-65;
      const flip=below<210 && above>below;
      const maxHeight=Math.max(90,Math.min(flip?above:below,285));
      const width=Math.min(innerWidth-32,Math.max(rect.width,270));
      setPos({left:Math.min(rect.left,innerWidth-width-16),width,maxHeight,...flip?{bottom:innerHeight-rect.top+5}:{top:rect.bottom+5}});
    };
    place();
    const click=e=>{if(!box.current?.contains(e.target))setVisible(false);};
    const scroll=e=>{if(e.target!==list.current)place();};
    window.addEventListener('resize',place);window.addEventListener('scroll',scroll,true);window.addEventListener('mousedown',click);
    return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',scroll,true);window.removeEventListener('mousedown',click);};
  },[show]);
  function pick(opt){
    onPick(opt);setVisible(false);setIndex(-1);input.current?.blur();
  }
  const trigger=()=>{
    if(!visible){setIndex(-1);setVisible(true);}
  };
  function key(e){
    if(e.key==='Escape'&&shown()){
      e.preventDefault();e.stopPropagation();setVisible(false);
    }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();trigger();
      if(!options.length)return;
      const next=e.key==='ArrowDown'?(index+1)%options.length:(index<=0?options.length-1:index-1);
      setIndex(next);
      requestAnimationFrame(()=>list.current?.querySelector('[data-highlight]')?.scrollIntoView({block:'nearest'}));
    }else if(e.key==='Enter'){
      e.preventDefault();
      if(visible&&options[index])pick(options[index]);
      else if(visible&&options.length===1 && !empty)pick(options[0]);
      else setVisible(false);
    }
  }
  function shown(){return visible;}
  return <div ref={box} className="combo" onBlur={e=>{if(!box.current.contains(e.relatedTarget))setVisible(false);}}>
    <input ref={input} type="text" role="combobox" autoComplete="off" aria-label={label} aria-expanded={show} aria-controls={unique}
      data-focus={focus?'yes':undefined} aria-autocomplete="list" maxLength={maxLength} value={value} placeholder={placeholder}
      onChange={e=>{onChange(e.target.value);setVisible(true);setIndex(-1);}} onFocus={trigger} onClick={trigger} onKeyDown={key}/>
    {clear&&value?<IB name="X" size={16} label="Quitar cliente" onClick={()=>{onChange('');setVisible(false);}}/>:
    <button type="button" className="combo-down" tabIndex={-1} aria-label={'Mostrar opciones de '+label}
      onMouseDown={e=>e.preventDefault()} onClick={()=>{input.current.focus();setVisible(!visible);}}><Icon name="ChevronDown" size={16}/></button>}
    {show&&<div className="combo-list pop-list" style={pos||{visibility:'hidden'}} id={unique} ref={list} role="listbox" onMouseDown={e=>e.preventDefault()}>
      {options.map((opt,i)=><button key={opt.id??'none'} role="option" aria-selected={index===i} data-highlight={index===i?'1':undefined}
        type="button" className={index===i?'chosen':''} onClick={()=>pick(opt)}>{render(opt)}</button>)}
      {!options.length&&empty&&<div className="combo-empty">{empty}</div>}
      {footer&&<button type="button" className="combo-foot" onClick={()=>{setVisible(false);footer.action();}}><Icon name="Plus" size={16}/>{footer.label}</button>}
    </div>}
  </div>;
}
export function CustomerPicker({id,text,set,allowPublic=false,focus=false}){
  const {people,open,customerMap}=useCRM();
  const display=id?customerMap.get(id)?.name||text:text;
  const query=id?'':text;
  const options=people.filter(c=>c.active&&matches(query,c.name,c.phone,c.email)).slice(0,30);
  if(allowPublic && !query) options.unshift({id:null,name:'Público general',phone:'Venta sin cliente'});
  return <Combo label="Cliente" value={display} onChange={value=>set(null,value)} clear focus={focus} maxLength={120}
    onPick={c=>set(c.id,c.id?c.name:'')} options={options}
    render={c=><><span className="ell">{c.name}</span><small>{c.phone||''}</small></>}
    empty={query?'Sin coincidencias':'Aún no hay clientes activos'}
    placeholder={allowPublic?'Público general':'Buscar por nombre o teléfono'}
    footer={{label:query?'Registrar «'+query.slice(0,32)+'»':'Nuevo cliente',action:()=>open('customerEdit',
      {initial:query,onSaved:(cid,name)=>set(cid,name)})}}/>;
}


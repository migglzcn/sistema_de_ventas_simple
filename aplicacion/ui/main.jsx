import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Ctx,Layer,cn,Icon,IB,Button,Link,Dialog,Search,Person,Badge,Blank,Confirm,rpc,keygen,getError,formatMoney,
  normalize,matches,saleMatches,shortDate,dayLabel,status,series,localDate,Alert,sum} from './kit.jsx';
import {PeriodDialog} from './controls.jsx';
import {Home} from './overview.jsx';
import {Sales,Collections,SaleForm,SaleDetail,PayForm,VoidDialog} from './sales.jsx';
import {Customers,Catalog,CustomerForm,CustomerDetail,ProductForm,FollowupForm,TaskList} from './people.jsx';
import {Reports,Settings,BusinessForm,Help} from './reports.jsx';

const menu=[
  ['home','Resumen','LayoutDashboard'],['sales','Ventas','ShoppingBag'],['collect','Cobranza','Wallet'],
  ['customers','Clientes','UsersRound'],['catalog','Catálogo','Package'],['reports','Reportes','ChartNoAxesCombined']
];
const secondary=[['settings','Configuración','Settings'],['help','Ayuda','CircleHelp']];
const pages={home:Home,sales:Sales,collect:Collections,customers:Customers,catalog:Catalog,reports:Reports,settings:Settings,help:Help};
const layers={confirm:Confirm,period:PeriodDialog,sale:SaleForm,detail:SaleDetail,pay:PayForm,void:VoidDialog,
  customer:CustomerDetail,customerEdit:CustomerForm,product:ProductForm,task:FollowupForm,profile:BusinessForm,
  search:GlobalSearch,alerts:Alerts};

function derive(data){
  const {sales,customers,products,payments,followups,today,settings}=data;
  const byName=(a,b)=>a.name.localeCompare(b.name,'es',{sensitivity:'base',numeric:true});
  const people=[...customers].sort(byName),catalog=[...products].sort(byName);
  const activeSales=sales.filter(s=>!s.void_at),activePayments=payments.filter(p=>!p.void_at);
  const openSales=sales.filter(s=>s.balance>0).sort((a,b)=>a.due.localeCompare(b.due)||a.id-b.id);
  const overdue=openSales.filter(s=>s.due<today),urgent=openSales.filter(s=>s.due<=today);
  const tasks=followups.filter(f=>f.due&&!f.closed_at).sort((a,b)=>a.due.localeCompare(b.due));
  const urgentTasks=tasks.filter(t=>t.due<=today);
  const customerMap=new Map(people.map(c=>[c.id,c])),saleMap=new Map(sales.map(s=>[s.id,s]));
  const totals=new Map(people.map(c=>[c.id,{balance:0,total:0,late:0,count:0,latest:''}]));
  for(const s of activeSales){
    const item=totals.get(s.customer_id);
    if(item){item.count++;item.total+=s.total;item.balance+=s.balance;if(s.due<today)item.late+=s.balance;
      if(s.date>item.latest)item.latest=s.date;}
  }
  const m=value=>formatMoney(value,settings.currency);
  return {...data,people,catalog,activeSales,activePayments,openSales,overdue,urgent,tasks,urgentTasks,
    alerts:urgent.length+urgentTasks.length,customerMap,saleMap,totals,m,symbol:m(0).split('0')[0].trim()};
}

function Sidebar({small}){
  const {navigate,route,overdue,settings,open,demo,backupWarning}=React.useContext(Ctx);
  const entry=([key,label,icon])=><button key={key} className={cn('nav-link',route.page===key&&'active')} onClick={()=>navigate(key)}
    title={small?label:undefined} aria-label={label} aria-current={route.page===key?'page':undefined}>
    <Icon name={icon} size={20}/><span>{label}</span>
    {key==='collect'&&overdue.length>0&&<b aria-label={overdue.length+' vencidas'}>{overdue.length}</b>}</button>;
  return <aside className="sidebar">
    <div className="side-name"><span>{small?'CRM':'CRM de Ventas'}</span></div>
    <nav aria-label="Menú principal">
      <div className="nav-section"><div className="nav-label">Operación</div>{menu.slice(0,3).map(entry)}</div>
      <div className="nav-section"><div className="nav-label">Gestión</div>{menu.slice(3).map(entry)}</div>
    </nav>
    <div className="side-spacer"></div>
    <div className="side-end">{secondary.map(entry)}
      <button className="side-status" onClick={()=>navigate('settings')} title={settings.business||'Base de datos local'}>
        <div className="db-symbol"><Icon name="Database" size={19}/><i className={backupWarning?'warning':''}/></div>
        <div className="ell"><strong className="ell">{demo?'Demostración':settings.business||'Base de datos local'}</strong>
        <small>{demo?'Datos temporales':backupWarning?'Revisar respaldo':'En este equipo'} · {settings.currency}</small></div>
      </button>
    </div>
  </aside>;
}
function Topbar({small,setSmall}){
  const {open,alerts,today,demo,toggleDemo}=React.useContext(Ctx);
  return <div className="topbar">
    <IB name={small?'PanelLeftOpen':'PanelLeftClose'} label={small?'Expandir menú':'Contraer menú'} onClick={()=>setSmall(!small)} size={19}/>
    <div className="v-line"/>
    <button className="quick-search" onClick={()=>open('search')}><Icon name="Search" size={17}/><span>Buscar cliente, folio o producto</span><kbd>Ctrl K</kbd></button>
    <div className="top-space"/>
    {demo?<button className="demo-indicator" onClick={()=>toggleDemo(false)} title="Salir de la demostración y volver a los datos reales"><Icon name="FlaskConical" size={16}/>Demostración<i/>Salir<Icon name="LogOut" size={14}/></button>:
      <span className="top-date"><Icon name="CalendarDays" size={16}/>{dayLabel(today)}</span>}
    <button className="icon-btn bell" aria-label={'Avisos ('+alerts+')'} title="Vencimientos y seguimientos" onClick={()=>open('alerts')}>
      <Icon name="Bell" size={19}/>{alerts>0&&<i/>}</button>
    <div className="v-line end"/>
  </div>;
}
function GlobalSearch(){
  const {people,catalog,sales,replace,m,today}=React.useContext(Ctx);
  const [q,set]=useState('');
  const ready=!!q.trim();
  const clients=ready?people.filter(c=>matches(q,c.name,c.phone,c.email,series(c.id,'C'))).slice(0,6):[];
  const records=ready?sales.filter(s=>saleMatches(q,s)).slice(0,6):sales.slice(0,4);
  const products=ready?catalog.filter(p=>matches(q,p.name,p.sku)).slice(0,6):[];
  return <Dialog title="Búsqueda rápida" size="medium" className="search-dialog">
    <Search value={q} onChange={set} data-focus placeholder="Escribe un nombre, teléfono, folio o producto"/>
    {!ready&&<div className="quick-actions"><Button icon="Plus" onClick={()=>replace('sale')}>Nueva venta</Button>
      <Button icon="UserPlus" onClick={()=>replace('customerEdit')}>Nuevo cliente</Button>
      <Button icon="PackagePlus" onClick={()=>replace('product')}>Nuevo concepto</Button></div>}
    {clients.length>0&&<div className="result-list"><h3>Clientes</h3>{clients.map(c=><button key={c.id} onClick={()=>replace('customer',{id:c.id})}>
      <Person name={c.name} id={c.id} sub={c.phone||c.email}/>{!c.active&&<Badge value="Archivado"/>}<Icon name="ChevronRight" size={16}/></button>)}</div>}
    {records.length>0&&<div className="result-list"><h3>{ready?'Ventas':'Ventas recientes'}</h3>{records.map(s=>
      <button key={s.id} onClick={()=>replace('detail',{id:s.id})}><span className="folio">{series(s.id)}</span>
        <span className="ell grow">{s.customer}</span><b>{m(s.total)}</b><Badge value={status(s,today)}/></button>)}</div>}
    {products.length>0&&<div className="result-list"><h3>Catálogo</h3>{products.map(p=>
      <button key={p.id} onClick={()=>replace('product',{id:p.id})}><Icon name="Package" size={17}/><span className="ell grow">{p.name}</span>
        {!p.active&&<Badge value="Archivado"/>}<b>{m(p.price)}</b></button>)}</div>}
    {ready&&!(records.length+clients.length+products.length)&&<Blank mini icon="Search" title="Sin coincidencias" text="Prueba con parte del nombre o con el número de folio."/>}
  </Dialog>;
}
function Alerts(){
  const {today,openSales,tasks,open,navigate,m}=React.useContext(Ctx);
  return <Dialog title="Avisos" sub={dayLabel(today)} icon="Bell" size="medium">
    <CardHeading label="Próximos cobros" action={<Link onClick={()=>navigate('collect')}>Ver cobranza</Link>}/>
    {openSales.length?<div className="result-list">{openSales.slice(0,5).map(s=>
      <button key={s.id} onClick={()=>open('detail',{id:s.id})}><Person name={s.customer} id={s.customer_id} sub={series(s.id)+' · '+shortDate(s.due)}/>
        <b>{m(s.balance)}</b><Badge value={status(s,today)}/></button>)}</div>:<p className="light-note">No hay cuentas pendientes.</p>}
    <div className="divider"/>
    <CardHeading label="Seguimientos" action={<Link onClick={()=>navigate('customers',{tab:'tasks'})}>Ver todos</Link>}/>
    {tasks.length?<TaskList list={tasks.slice(0,5)}/>:<p className="light-note">No hay seguimientos pendientes.</p>}
  </Dialog>;
}
function CardHeading({label,action}){return <div className="spread"><h3>{label}</h3>{action}</div>;}

function App(){
  const [raw,setRaw]=useState(null),[fatal,setFatal]=useState(''),[route,setRoute]=useState({page:'home',key:0,params:{}});
  const [stack,setStack]=useState([]),[small,setSmall]=useState(window.innerWidth<1080);
  const [notice,setNotice]=useState(null);
  const dirty=useRef(new Set()),timer=useRef(),main=useRef(),current=useRef(0);
  const data=useMemo(()=>raw?derive(raw):null,[raw]);
  const refresh=useCallback(async()=>{
    const seq=++current.current;
    const response=await rpc('snapshot');
    if(current.current===seq){setRaw(response);setFatal('');}
    return response;
  },[]);
  const toast=useCallback((text,tone='')=>{
    clearTimeout(timer.current);setNotice({text,tone});
    timer.current=setTimeout(()=>setNotice(null),tone==='error'?6200:3600);
  },[]);
  useEffect(()=>{
    refresh().catch(e=>setFatal(getError(e)));
    return()=>clearTimeout(timer.current);
  },[]);
  useEffect(()=>{
    if(!raw)return;
    const update=()=>{if(localDate()!==raw.today)refresh().catch(e=>toast(getError(e),'error'));};
    const timer=setInterval(update,60000);
    window.addEventListener('focus',update);
    return()=>{clearInterval(timer);window.removeEventListener('focus',update);};
  },[raw?.today]);
  const mark=(key,val)=>{
    const old=dirty.current.size>0;
    if(val)dirty.current.add(key);else dirty.current.delete(key);
    if(old!==(dirty.current.size>0))rpc('dirty',{value:!old}).catch(()=>{});
  };
  const open=(type,props={})=>setStack(old=>[...old,{type,props,key:keygen()}]);
  const remove=key=>{mark(key,false);setStack(old=>old.filter(l=>l.key!==key));};
  const close=()=>{if(stack.length)remove(stack.at(-1).key);};
  const replace=(type,props={})=>{
    if(stack.length)mark(stack.at(-1).key,false);
    setStack(old=>[...old.slice(0,-1),{type,props,key:keygen()}]);
  };
  const confirm=(title,text,accept,danger=false)=>new Promise(resolve=>open('confirm',{title,text,accept,danger,onAnswer:resolve}));
  const requestClose=async key=>{
    if(!dirty.current.has(key) || await confirm('¿Descartar los cambios?','Lo que escribiste en este formulario se perderá.','Descartar',true))remove(key);
  };
  const navigate=(page,params={})=>{
    for(const key of dirty.current)mark(key,false);
    setStack([]);setRoute({page,params,key:keygen()});main.current?.scrollTo({top:0});
  };
  const toggleDemo=async enabled=>{
    if(!enabled && !await confirm('¿Salir de la demostración?','Se descartarán los movimientos de prueba. Volverás a la base de este equipo.','Salir')) return;
    try{
      await rpc('demo',{enabled});await refresh();navigate('home');
      toast(enabled?'Estás en una demostración. Los cambios son temporales.':'Has vuelto a tu base local.');
    }catch(e){toast(getError(e),'error');}
  };
  const mutate=async(action,input,message)=>{
    const id=await rpc(action,input);
    try{await refresh();}catch(e){setFatal('La operación se guardó. Vuelve a cargar para ver los cambios.');}
    if(message)toast(message);
    return id;
  };
  const execute=async(action,input,message)=>{
    try{const ok=await rpc(action,input);if(ok && message)toast(message);return ok;}
    catch(e){toast(getError(e),'error');return false;}
  };
  const print=(args,output='pdf')=>execute('document',{...args,output},output==='pdf'?'PDF guardado.':'Comprobante enviado a la impresora.');
  useEffect(()=>{
    if(!raw)return;
    function shortcuts(e){
      if(e.defaultPrevented||stack.length)return;
      if(e.ctrlKey && e.key.toLowerCase()==='k'){e.preventDefault();open('search');}
      if(e.key==='F2'){e.preventDefault();open('sale');}
      if(e.ctrlKey && e.key.toLowerCase()==='b'){e.preventDefault();navigate('collect');}
    }
    window.addEventListener('keydown',shortcuts);
    const unsubscribe=window.ventas.onCloseRequested(async()=>{
      if(stack.at(-1)?.type==='confirm')return;
      if(await confirm('¿Cerrar la aplicación?','Se perderán los cambios que todavía no hayas guardado.','Cerrar sin guardar',true))rpc('close');
    });
    return()=>{window.removeEventListener('keydown',shortcuts);unsubscribe();};
  },[stack,!!raw]);
  if(fatal)return <div className="startup"><Alert>{fatal}</Alert><Button onClick={()=>refresh().catch(e=>setFatal(getError(e)))}>Volver a cargar</Button></div>;
  if(!data)return <div className="startup"><Icon name="LoaderCircle" className="spin"/>Abriendo la base local…</div>;
  const Page=pages[route.page];
  const value={...data,open,replace,close,confirm,navigate,route,toggleDemo,mutate,refresh,toast,print,execute};
  return <Ctx.Provider value={value}>
    <div className={cn('app',small&&'compact')} inert={stack.length>0}>
      <Sidebar small={small}/><Topbar small={small} setSmall={setSmall}/>
      <main ref={main}><div className="page" key={route.key}>
        {data.backupWarning&&!data.demo&&<Alert>{data.backupWarning}</Alert>}
        <Page {...route.params}/></div></main>
    </div>
    {stack.map(({key,type,props},i)=>{
      const View=layers[type];
      return <Layer.Provider key={key} value={{key,top:i===stack.length-1,close:()=>remove(key),mark:val=>mark(key,val),requestClose:()=>requestClose(key)}}>
        <View {...props}/></Layer.Provider>;
    })}
    {notice&&<div role="status" className={cn('toast',notice.tone)}>
      <Icon name={notice.tone==='error'?'CircleAlert':'CircleCheck'} size={19}/><span>{notice.text}</span><IB label="Cerrar aviso" size={16} name="X" onClick={()=>setNotice(null)}/></div>}
  </Ctx.Provider>;
}
class Boundary extends React.Component{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(error){console.error(error);}
  render(){return this.state.failed?<div className="startup"><Alert>Ocurrió un error en la ventana. Tus registros guardados se conservan.</Alert>
    <Button onClick={()=>this.setState({failed:false})}>Volver al inicio</Button></div>:this.props.children;}
}
createRoot(document.getElementById('root')).render(<Boundary><App/></Boundary>);


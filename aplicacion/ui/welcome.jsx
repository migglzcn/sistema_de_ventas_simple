import React from 'react';
import {useCRM,Icon,Heading,Stat,Button,cn,sum} from './kit.jsx';

function Paper(){
  return <svg viewBox="0 0 466 252" className="hero-art" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="paper" x1="182" y1="30" x2="301" y2="240" gradientUnits="userSpaceOnUse"><stop stopColor="white"/><stop offset="1" stopColor="#dbeaff"/></linearGradient>
      <linearGradient id="bank" x1="80" y1="115" x2="205" y2="196" gradientUnits="userSpaceOnUse"><stop stopColor="#99d5ff"/><stop offset=".45" stopColor="#5aa6ff"/><stop offset="1" stopColor="#1161e1"/></linearGradient>
      <linearGradient id="medal" x1="324" y1="146" x2="369" y2="211" gradientUnits="userSpaceOnUse"><stop stopColor="#59e4db"/><stop offset="1" stopColor="#03a4b0"/></linearGradient>
      <linearGradient id="glass" x1="120" y1="68" x2="220" y2="147" gradientUnits="userSpaceOnUse"><stop stopColor="#e6f8ff" stopOpacity=".38"/><stop offset="1" stopColor="#ddecff" stopOpacity=".08"/></linearGradient>
      <filter id="depth" x="-60%" y="-50%" width="230%" height="230%"><feDropShadow dx="4" dy="12" stdDeviation="12" floodColor="#062481" floodOpacity=".27"/></filter>
      <filter id="depth2" x="-60%" y="-50%" width="230%" height="230%"><feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#013698" floodOpacity=".2"/></filter>
    </defs>
    <g opacity=".72" stroke="#b4eaff" strokeWidth="1.8" strokeLinecap="round"><path d="M100 68h14m-7-7v14M368 85h12m-6-6v12M158 205h10m-5-5v10"/></g>
    <g fill="#c6efff"><circle cx="187" cy="32" r="2.6"/><circle cx="410" cy="138" r="3"/><circle cx="69" cy="184" r="2"/></g>
    <g transform="rotate(-12 173 119)" filter="url(#depth2)">
      <rect x="121" y="58" width="123" height="121" rx="15" fill="url(#glass)" stroke="#b1dcff" strokeOpacity=".73"/>
      {[21,32,50,70].map((h,i)=><rect key={i} x={140+i*21} y={158-h} width="12" height={h} rx="4" fill="#d3edff" opacity={.72+i*.07}/>)}
      <path d="M140 118l19-17 14 6 25-24m-11 0h11v11" stroke="#edfbff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
    <g transform="rotate(9 264 126)" filter="url(#depth)">
      <path d="M200 45Q200 31 214 31H316Q330 31 330 45V215L317 206 304 215 291 206 278 215 265 206 252 215 239 206 226 215 213 206 200 215Z" fill="#b0d2ff" transform="translate(3 4)"/>
      <path d="M200 45Q200 31 214 31H316Q330 31 330 45V215L317 206 304 215 291 206 278 215 265 206 252 215 239 206 226 215 213 206 200 215Z" fill="url(#paper)" stroke="white" strokeWidth="1.3"/>
      <rect x="218" y="51" width="55" height="8" rx="4" fill="#175df3"/>
      <rect x="218" y="68" width="88" height="4.5" rx="2.25" fill="#b4cbf0"/>
      <path d="M218 85h94M218 152h94" stroke="#9ebde7" strokeDasharray="4 3" strokeWidth="1.5"/>
      {[0,1,2].map((i)=><g key={i} transform={'translate(0,'+i*17+')'}>
        <rect x="218" y="96" width={i===1?34:48} height="5.5" rx="2.75" fill="#a4bfe9"/>
        <rect x="289" y="96" width="23" height="5.5" rx="2.75" fill="#78a4e9"/></g>)}
      <rect x="218" y="165" width="36" height="8" rx="4" fill="#528ff2"/><rect x="276" y="165" width="36" height="8" rx="4" fill="#2264e7"/>
    </g>
    <g transform="rotate(-8 166 160)" filter="url(#depth)">
      <rect x="94" y="122" width="128" height="78" rx="11" fill="#3575df"/>
      <rect x="94" y="119" width="128" height="78" rx="11" fill="url(#bank)" stroke="#aedbff" strokeWidth="1.2"/>
      <rect x="109" y="136" width="21" height="15" rx="3.5" fill="#eaf4ff"/>
      <path d="M109 143h21M119 136v15" stroke="#7aa7e8"/>
      <circle cx="192" cy="139" r="8" fill="#c6e6ff" opacity=".7"/><circle cx="201" cy="139" r="8" fill="white" opacity=".8"/>
      <path d="M110 171h15m10 0h15m10 0h15m10 0h15M110 182h38" stroke="#ecf7ff" strokeWidth="3" strokeLinecap="round"/>
    </g>
    <g filter="url(#depth2)"><circle cx="335" cy="177" r="34" fill="#f0ffff"/><circle cx="335" cy="177" r="29.5" fill="url(#medal)"/>
      <path d="M322 177l9 9 17-19" stroke="white" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round"/></g>
  </svg>;
}
export function Onboarding(){
  const {open,toggleDemo,people,catalog,settings,navigate}=useCRM();
  const steps=[
    {title:settings.business?'Datos del negocio':'Configurar mi negocio',text:'Moneda, plazo de crédito y comprobantes.',icon:'Settings2',fn:()=>open('profile'),tone:'blue'},
    {title:people.length?'Ver mis clientes':'Agregar cliente',text:'Guarda sus datos para ventas a crédito.',icon:'UserPlus',fn:()=>people.length?navigate('customers'):open('customerEdit'),tone:'teal'},
    {title:catalog.length?'Abrir catálogo':'Crear producto o servicio',text:'Guarda los precios que más utilizas.',icon:'PackagePlus',fn:()=>catalog.length?navigate('catalog'):open('product'),tone:'indigo'}
  ];
  return <><section className="hero">
    <svg className="hero-curves" viewBox="0 0 1100 250" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({length:23},(_,i)=><path key={i} d={`M ${290+i*13} 290 C ${700+i*5} ${160-i*9}, ${710+i*15} ${345-i*14}, 1140 ${30-i*8}`}
        stroke="white" opacity={.06+i*.003} fill="none" strokeWidth="1"/>)}
    </svg>
    <div className="hero-copy"><h2>Registra tu primera venta</h2>
      <p>Vende de contado o a crédito. Consulta tus ingresos y lleva el control de cada abono.</p>
      <div className="actions"><Button icon="Plus" tone="white" onClick={()=>open('sale')}>Nueva venta</Button>
        <Button tone="glass" icon="CirclePlay" onClick={()=>toggleDemo(true)}>Ver demostración</Button></div>
    </div><Paper/>
  </section>
  <div className="quick-start"><h2>Accesos rápidos</h2><div className="step-grid">
    {steps.map(step=><button className="card step click-card" key={step.title} onClick={step.fn}><span className={cn('square',step.tone)}><Icon name={step.icon} size={22}/></span>
      <div><h3>{step.title}</h3><p>{step.text}</p></div><Icon name="ChevronRight" size={18}/></button>)}</div></div></>;
}


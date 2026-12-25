import React,{useMemo,useState,useRef,useLayoutEffect} from 'react';
import {useCRM,sum,dayDiff,addDays,shortDate,cn,Blank,CardTitle,formatMoney} from './kit.jsx';
const toCompact=n=>{
  const amount=n/100;
  if(amount>=1e6)return Number((amount/1e6).toFixed(1))+' M';
  if(amount>=1000)return Number((amount/1000).toFixed(1))+' mil';
  return Number(amount.toFixed(2)).toLocaleString('es-MX');
};
function daily(sales,payments,{from,to}){
  const days=dayDiff(from,to)+1,per=Math.max(1,Math.ceil(days/34));
  const rows=[];
  for(let i=0;i<days;i+=per) {
    const start=addDays(from,i),last=addDays(from,Math.min(days-1,i+per-1));
    rows.push({label:shortDate(start,false)+(last!==start?' – '+shortDate(last,false):''),tick:shortDate(start,false),sold:0,received:0});
  }
  for(const [records,key,field] of [[sales,'sold','total'],[payments,'received','amount']]){
    records.forEach(item=>{const bucket=rows[Math.floor(dayDiff(from,item.date)/per)];if(bucket)bucket[key]+=item[field];});
  }
  return rows;
}
function pathFor(coords){
  const pt=([x,y])=>x.toFixed(2)+' '+y.toFixed(2);
  return 'M'+pt(coords[0])+coords.slice(1).map(([x,y],i)=>{
    const [prev,prior]=coords[i];
    const dx=(x-prev)*.42;
    return 'C'+pt([prev+dx,prior])+' '+pt([x-dx,y])+' '+pt([x,y]);
  }).join('');
}
export function ActivityChart({sales,payments,range}){
  const {m,symbol}=useCRM();
  const points=useMemo(()=>daily(sales,payments,range),[sales,payments,range.from,range.to]);
  const el=useRef();
  const [width,setWidth]=useState(620),[hover,set]=useState(null);
  useLayoutEffect(()=>{
    if(!el.current)return;
    const observer=new ResizeObserver(([e])=>setWidth(Math.max(220,Math.floor(e.contentRect.width))));
    observer.observe(el.current);return()=>observer.disconnect();
  },[sales.length>0||payments.length>0]);
  if(!sales.length&&!payments.length)return <Blank icon="ChartSpline" mini title="Sin movimientos en este periodo" text="Selecciona otras fechas para ver la actividad."/>;
  const height=197,base=height-28,top=12;
  const max=points.reduce((v,p)=>Math.max(v,p.sold,p.received),1);
  const unit=Math.pow(10,Math.floor(Math.log10(max/4)));
  const step=([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*unit>=max/4)||10)*unit;
  const maxVal=step*4;
  const left=Math.max(44,(toCompact(maxVal).length+symbol.length)*6+14),right=width-19;
  const y=val=>base-val/maxVal*(base-top);
  const x=i=>points.length>1?left+(right-left)*i/(points.length-1):(left+right)/2;
  const grid=Array.from({length:5},(_,i)=>i*step);
  const count=Math.min(Math.floor((right-left)/70)+1,points.length,7);
  const ticks=Array.from({length:Math.max(1,count)},(_,i)=>Math.round(i*(points.length-1)/Math.max(count-1,1)));
  const index=hover===null?null:Math.min(hover,points.length-1);
  const h=index===null?null:points[index];
  return <div ref={el} className="chart-main" onMouseLeave={()=>set(null)} onMouseMove={e=>{
    const dx=e.clientX-e.currentTarget.getBoundingClientRect().left-left;
    set(Math.min(points.length-1,Math.max(0,Math.round(dx/(right-left)*(points.length-1)))));
  }}>
    <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="plot"
      role="img" aria-label={'Ventas por '+m(sum(sales,'total'))+' y cobros por '+m(sum(payments,'amount'))}>
      <defs><linearGradient id="under-line" x1="0" x2="0" y1="0" y2="1">
        <stop stopColor="#246cfa" stopOpacity=".19"/><stop offset="100%" stopColor="#246cfa" stopOpacity=".015"/>
      </linearGradient></defs>
      {grid.map((v,i)=><g key={i}><line x1={left} y1={y(v)} x2={right} y2={y(v)} stroke="#dfe6f1" strokeDasharray={v?'4 4':'0'}/>
        <text x={left-10} y={y(v)+3} textAnchor="end">{symbol+toCompact(v)}</text></g>)}
      {ticks.map(i=><text key={i} x={x(i)} y={height-5} textAnchor="middle">{points[i].tick}</text>)}
      {['sold','received'].map((key,j)=>{
        const color=j?'#14b6a0':'#2569ef',coords=points.map((p,i)=>[x(i),y(p[key])]);
        const d=pathFor(coords);
        return <g key={key}>
          {points.length===1?<rect x={x(0)-28+j*30} y={y(points[0][key])} width="26" height={base-y(points[0][key])} fill={color} rx="4"/>:
          <>
            {!j&&<path d={d+` L${right} ${base} L${left} ${base} Z`} stroke="none" fill="url(#under-line)"/>}
            <path d={d} stroke={color} fill="none" strokeWidth={j?2.3:2.7} strokeLinecap="round" strokeLinejoin="round"/>
            {points.length<=10&&coords.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3.5" fill={color} stroke="white" strokeWidth="1.5"/>)}
          </>}
        </g>;
      })}
      {h&&points.length>1&&<g><line x1={x(index)} x2={x(index)} y1={top} y2={base} stroke="#8a9bb7" strokeDasharray="3 3"/>
        <circle cx={x(index)} cy={y(h.sold)} r="4.5" stroke="white" strokeWidth="2" fill="#2569ef"/>
        <circle cx={x(index)} cy={y(h.received)} r="4.5" stroke="white" strokeWidth="2" fill="#14b6a0"/></g>}
    </svg>
    {h&&<div className="chart-tip" style={{left:Math.max(0,Math.min(width-190,x(index)+(x(index)>width/2?-195:12)))}}>
      <strong>{h.label}</strong><span>Ventas <b>{m(h.sold)}</b></span><span>Cobros <b>{m(h.received)}</b></span></div>}
  </div>;
}
export function SplitChart({sales}){
  const {m}=useCRM();
  const total=sum(sales,'total');
  const cash=sum(sales.filter(s=>s.kind==='cash'),'total'),credit=total-cash;
  const percent=total?cash/total*100:0;
  const gap=percent>0&&percent<100?1.4:0;
  const cut=gap?Math.max(1.8,Math.min(98.2,percent)):percent;
  const [hover,set]=useState(0);
  const values=[['Contado',cash,Math.round(percent)],['Crédito',credit,100-Math.round(percent)]];
  if(!sales.length)return <Blank icon="ChartPie" title="No hay ventas en estas fechas" mini/>;
  return <div className="split-chart"><div className="ring">
    <svg width="100%" height="100%" viewBox="0 0 140 140" role="img" aria-label={Math.round(percent)+'% de contado'}>
      <g transform="rotate(-90 70 70)">
        {cash>0&&<circle cx="70" cy="70" r="58" pathLength="100" stroke="#2569ef" fill="none"
          strokeWidth={hover===1?18:15} strokeDasharray={`${cut-gap} 100`} onMouseEnter={()=>set(1)} onMouseLeave={()=>set(0)}/>}
        {credit>0&&<circle cx="70" cy="70" r="58" pathLength="100" stroke="#17b9a4" fill="none"
          strokeWidth={hover===2?18:15} strokeDashoffset={-cut} strokeDasharray={`${100-cut-gap} 100`} onMouseEnter={()=>set(2)} onMouseLeave={()=>set(0)}/>}
      </g>
    </svg>
    <div className="ring-label"><b>{hover?values[hover-1][2]+'%':sales.length.toLocaleString('es-MX')}</b><span>{hover?values[hover-1][0]:sales.length===1?'Venta':'Ventas'}</span></div></div>
    <div className="split-legend">{values.map(([name,value,pct],i)=>
      <div className="legend-group" key={name} onMouseEnter={()=>set(i+1)} onMouseLeave={()=>set(0)}>
        <span><i className={i?'dot mint':'dot'}/>{name}<b>{pct}%</b></span><strong>{m(value)}</strong>
      </div>)}</div>
  </div>;
}


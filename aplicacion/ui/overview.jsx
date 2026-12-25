import React from 'react';
import {useCRM,Icon,Heading,Link,Button,NewSale,Stat,Blank,CardTitle,Person,shortDate,series,cn,sum} from './kit.jsx';
import {Onboarding} from './welcome.jsx';
import {ActivityChart,SplitChart} from './charts.jsx';
import {DueText,SalesTable} from './sales.jsx';
import {DateRange,useRange} from './controls.jsx';

export function Home(){
  const {activeSales,activePayments,openSales,overdue,m,navigate,open,sales,settings,today}=useCRM();
  const range=useRange('month');
  const current=activeSales.filter(range.inRange),payments=activePayments.filter(range.inRange);
  const firstRun=!sales.length;
  const jump=()=>navigate('sales',{initial:range.key,period:range.key==='other'?[range.from,range.to]:null,state:'live'});
  const count=(n,word)=>n+' '+word+(n===1?'':'s');
  return <>
    <Heading title="Resumen" subtitle={settings.business||undefined}>
      <DateRange range={range} all={false}/>{!firstRun&&<NewSale/>}
    </Heading>
    <div className="stats">
      <Stat label="Total vendido" icon="ShoppingBag" value={m(sum(current,'total'))} tone="blue" strong={!firstRun}
        caption={count(current.length,'venta')+' en el periodo'} onClick={jump}/>
      <Stat label="Cobrado" icon="Banknote" value={m(sum(payments,'amount'))} tone="teal"
        caption={count(payments.length,'pago')+' en el periodo'} onClick={()=>navigate('collect',{tab:'payments',period:range.key,dates:[range.from,range.to]})}/>
      <Stat label="Por cobrar" icon="Wallet" value={m(sum(openSales,'balance'))} tone="indigo"
        caption={count(openSales.length,'cuenta')+' con saldo'} onClick={()=>navigate('collect')}/>
      <Stat label="Vencido" icon="ClockAlert" value={m(sum(overdue,'balance'))} tone="coral"
        caption={count(overdue.length,'cuenta')+' en atraso'} onClick={()=>navigate('collect',{initial:'late'})}/>
    </div>
    {firstRun?<Onboarding/>:<>
      <div className="chart-grid">
        <section className="card chart-card">
          <CardTitle action={<div className="legend"><span><i className="dot"/>Ventas</span><span><i className="dot mint"/>Cobros</span></div>}>Actividad del periodo</CardTitle>
          <ActivityChart sales={current} payments={payments} range={range}/>
        </section>
        <section className="card split-card">
          <CardTitle>Ventas por condición</CardTitle>
          <SplitChart sales={current}/>
        </section>
      </div>
      <div className="chart-grid lower">
        <section className="card">
          <CardTitle action={<Link onClick={()=>navigate('sales')}>Ver todas</Link>}>Ventas recientes</CardTitle>
          {activeSales.length?<SalesTable rows={activeSales.slice(0,5)} compact/>:<Blank icon="ShoppingBag" mini title="Sin ventas vigentes"/>}
        </section>
        <section className="card due-panel">
          <CardTitle action={<Link onClick={()=>navigate('collect')}>Ver todas</Link>}>Cuentas por cobrar</CardTitle>
          {!openSales.length?<Blank icon="CircleCheck" mini title="Todo al día" text="No quedan saldos pendientes."/>:
          <div className="due-list">{openSales.slice(0,5).map(s=><button key={s.id} onClick={()=>open('detail',{id:s.id})}>
            <Person name={s.customer} id={s.customer_id} sub={series(s.id)+' · '+shortDate(s.due,false)}/>
            <div className="text-right"><b>{m(s.balance)}</b><DueText s={s}/></div></button>)}</div>}
        </section>
      </div>
    </>}
  </>;
}


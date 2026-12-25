import React,{useState,useContext,useEffect} from 'react';
import {useCRM,Layer,useAction,Dialog,Button,IB,Icon,Input,Field,Select,Cancel,Alert,Heading,CardTitle,Link,
  Blank,Stat,Tabs,Paged,rpc,shortDate,formatQty,sum,cn,METHODS,CURRENCIES} from './kit.jsx';
import {DateRange,useRange} from './controls.jsx';
import {SalesTable,PaymentsTable} from './sales.jsx';

export function Reports(){
  const {activeSales,activePayments,m,settings,toast,execute}=useCRM();
  const range=useRange('month');
  const [items,setItems]=useState(null),[tab,setTab]=useState('sales'),[exporting,setExporting]=useState(false);
  useEffect(()=>{
    let visible=true;
    setItems(null);
    rpc('items',{from:range.from,to:range.to}).then(rows=>{if(visible)setItems(rows);}).catch(e=>toast(e.message,'error'));
    return()=>{visible=false;};
  },[range.from,range.to,activeSales]);
  const sales=activeSales.filter(range.inRange),payments=activePayments.filter(range.inRange);
  const sold=sum(sales,'total'),received=sum(payments,'amount');
  const cash=sales.filter(s=>s.kind==='cash'),credit=sales.filter(s=>s.kind==='credit');
  const groups=new Map();
  for(const line of items||[]){
    const name=line.name.trim();
    const prev=groups.get(name)||{name,qty:0,amount:0};
    prev.qty+=line.qty;prev.amount+=line.amount;groups.set(name,prev);
  }
  const ranking=[...groups.values()].sort((a,b)=>b.amount-a.amount);
  const details=tab==='sales'?sales:tab==='payments'?payments:ranking;
  async function download(){
    if(exporting)return;
    setExporting(true);
    await execute('export',{from:range.from,to:range.to},'Reporte de Excel guardado.');
    setExporting(false);
  }
  return <>
    <Heading title="Reportes" subtitle={'Resultados del periodo en '+settings.currency+'. Las anulaciones se excluyen de los totales.'}>
      <DateRange range={range}/><Button tone="primary" icon="Download" busy={exporting} onClick={download}>Exportar Excel</Button></Heading>
    <div className="stats">
      <Stat icon="ShoppingBag" label="Total vendido" value={m(sold)} tone="blue" caption={sales.length+' ventas'}/>
      <Stat icon="ReceiptText" label="Venta promedio" value={m(sales.length?Math.round(sold/sales.length):0)} tone="indigo" caption="Por operación"/>
      <Stat icon="Banknote" label="Total cobrado" value={m(received)} tone="teal" caption={payments.length+' pagos recibidos'}/>
      <Stat icon="BadgePercent" label="Descuentos" value={m(sum(sales,'discount'))} tone="amber" caption="Aplicados en ventas"/>
    </div>
    <div className="report-grid">
      <section className="card"><CardTitle>Ventas por condición</CardTitle>
        <div className="split-rows">{[[cash,'Contado'],[credit,'Crédito']].map(([list,label],i)=>{
          const amount=sum(list,'total'),pct=sold?amount/sold*100:0;
          return <div key={label}><div className="spread"><span>{label} <small>· {list.length} ventas</small></span><b>{m(amount)}</b></div>
            <div className="inline"><div className="progress"><i style={{width:pct+'%'}} className={i?'mint':''}/></div><span>{Math.round(pct)}%</span></div></div>;
        })}</div>
      </section>
      <section className="card"><CardTitle>Cobros por forma de pago</CardTitle>
        <div className="method-list">{METHODS.map((name,i)=><div key={name}>
          <Icon name={['Banknote','ArrowRightLeft','CreditCard','CircleEllipsis'][i]} size={16}/><span>{name}</span>
          <strong>{m(sum(payments.filter(p=>p.method===name),'amount'))}</strong></div>)}</div>
      </section>
    </div>
    <section className="card">
      <div className="table-tabs"><Tabs value={tab} onChange={setTab} items={[['sales','Ventas',sales.length],['payments','Cobros',payments.length],['items','Conceptos vendidos',ranking.length]]}/></div>
      <div className="table-hint">{tab==='sales'?'Las ventas se agrupan por fecha de venta. El saldo corresponde a hoy.':tab==='payments'?'Incluye los abonos recibidos en este periodo aunque la venta sea anterior.':'Importes por concepto antes del descuento general de la venta.'}</div>
      <Paged items={details} size={15} reset={tab+range.label} empty={<Blank mini icon="ChartNoAxesCombined" title="No hay movimientos en estas fechas"/>}>
        {rows=>tab==='sales'?<SalesTable rows={rows}/>:tab==='payments'?<PaymentsTable list={rows}/>:
          <div className="table-wrap"><table><thead><tr><th>Producto o servicio</th><th className="num">Cantidad</th><th className="num">Importe antes de descuentos</th></tr></thead>
            <tbody>{rows.map(l=><tr key={l.name}><td className="wrap">{l.name}</td><td className="num">{formatQty(l.qty)}</td>
              <td className="num semibold">{m(l.amount)}</td></tr>)}</tbody>
          </table></div>}</Paged>
    </section>
    <p className="report-foot"><Icon name="FileSpreadsheet" size={16}/>El archivo de Excel incluye resumen, ventas, conceptos, cobros y cartera actual de todas las fechas.</p>
  </>;
}

export function BusinessForm(){
  const {settings,sales,catalog,mutate}=useCRM(),{close}=useContext(Layer);
  const [form,setForm]=useState({...settings,days:String(settings.days)});
  const {busy,run,error}=useAction(),locked=!!(sales.length||catalog.length);
  const props=key=>({value:form[key],onChange:value=>setForm(old=>({...old,[key]:value}))});
  const submit=()=>run(async()=>{
    if(!/^\d+$/.test(form.days)||Number(form.days)>3650)throw Error('El plazo debe ser de 0 a 3,650 días.');
    await mutate('saveSettings',{...form,days:Number(form.days)},'Configuración guardada.');close();
  });
  return <Dialog title="Datos del negocio" icon="Settings2" size="medium" onSubmit={submit} guard busy={busy} error={error}
    footer={<><Cancel disabled={busy}/><Button type="submit" icon="Check" tone="primary" busy={busy}>Guardar cambios</Button></>}>
    <div className="form-grid">
      <Input label="Nombre del negocio" className="full" {...props('business')} maxLength={100} optional placeholder="Se mostrará en tus comprobantes" data-focus/>
      <Input label="Teléfono" {...props('phone')} optional maxLength={40} type="tel"/>
      <Input label="Plazo de crédito (días)" {...props('days')} required type="number" min="0" max="3650" step="1"/>
      <Input label="Dirección" className="full" {...props('address')} optional maxLength={240}/>
      <Field label="Moneda" className="full" hint={locked?'La moneda está fija porque ya hay precios o ventas.':'Elige la moneda antes de registrar precios o ventas. Después quedará fija.'}>
        <Select label="Moneda" options={Object.entries(CURRENCIES).map(([k,v])=>[k,k+' · '+v])} {...props('currency')} disabled={locked}/></Field>
      <Input as="textarea" rows={2} maxLength={300} label="Mensaje en comprobantes" className="full" {...props('footer')} optional/>
    </div>
  </Dialog>;
}

export function Settings(){
  const {settings:s,demo,dbPath,backupPath,lastBackup,open,refresh,toast,toggleDemo,version}=useCRM();
  const {busy,run,error}=useAction();
  const action=task=>run(async()=>{
    const ok=await rpc(task);
    if(!ok)return;
    if(task==='restore'){await refresh();toast('Base restaurada. Se guardó una copia de la base anterior.');}
    else if(task==='backup')toast('Respaldo verificado y guardado.');
  });
  return <>
    <Heading title="Configuración" subtitle="Personaliza tus comprobantes y administra la base local."/>
    <div className="settings-grid">
      <section className="card setting-card">
        <CardTitle action={<Button icon="Pencil" small onClick={()=>open('profile')}>Editar datos</Button>}>Datos del negocio</CardTitle>
        <dl className="details-list">
          {[['Nombre',s.business||'Sin configurar'],['Teléfono',s.phone||'—'],['Dirección',s.address||'—'],['Moneda',s.currency+' · '+CURRENCIES[s.currency]],
            ['Plazo de crédito',s.days+(s.days===1?' día':' días')],['Mensaje en comprobantes',s.footer||'—']].map(([label,value])=>
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </section>
      <section className="card setting-card">
        <CardTitle>Base de datos</CardTitle>
        <div className="db-settings">
          {demo?<Alert tone="warn">Estás en una demostración temporal. Sal de ella para gestionar los datos reales.</Alert>:<>
            <div className="local-box"><Icon name="Database" size={21}/><div><b>SQLite · En este equipo</b><p>{dbPath}</p></div></div>
            <p>Se conservan las siete copias diarias más recientes. Al cerrar con cambios también se guarda una copia en ultimo-cierre.sqlite.</p>
            <div className="backup-date"><Icon name="CalendarCheck" size={17}/>Última copia diaria <b>{lastBackup?shortDate(lastBackup):'Pendiente'}</b></div>
            <Button icon="HardDriveDownload" tone="primary" onClick={()=>action('backup')} busy={busy}>Guardar respaldo</Button>
            <p>Guarda otra copia en una memoria USB o en una ubicación segura fuera del equipo.</p>
            <div className="actions"><Button icon="FolderOpen" disabled={busy} title={backupPath} onClick={()=>action('openFolder')}>Abrir respaldos</Button>
              <Button icon="History" disabled={busy} onClick={()=>action('restore')}>Restaurar</Button></div>
            <Alert>{error}</Alert>
          </>}
        </div>
      </section>
    </div>
    <section className="card help-stripe">
      <span className="square"><Icon name="FlaskConical" size={22}/></span><div className="grow"><h3>Modo de demostración</h3>
        <p>Prueba las funciones con registros ficticios. Los cambios se descartan al salir del modo de prueba.</p></div>
      <Button onClick={()=>toggleDemo(!demo)}>{demo?'Salir de la demostración':'Ver demostración'}</Button>
    </section>
    <div className="report-foot">CRM de Ventas · Versión {version} · Uso local</div>
  </>;
}
export function Help(){
  const {navigate,toggleDemo,demo,open}=useCRM();
  const guides=[
    ['¿Cómo registro mi primera venta?','Abre Nueva venta o pulsa F2. Escribe el nombre de un producto o servicio, su cantidad y precio. Puedes agregar más conceptos y aplicar un descuento por importe a toda la venta. Usa hasta tres decimales para cantidades y dos para precios, sin separadores de miles.'],
    ['¿Cómo funcionan el contado y el crédito?','De contado, el cliente es opcional y el pago se registra completo. Para vender a crédito selecciona un cliente, elige un vencimiento y agrega un anticipo solo si lo recibiste. El plazo se propone desde Configuración y se puede cambiar en cada venta.'],
    ['¿Dónde registro abonos o liquidaciones?','En Cobranza busca el nombre o folio y elige Abonar. Escribe el importe recibido o pulsa Pagar todo. Revisa la fecha, la forma de pago y el nuevo saldo. Una vez liquidada, la cuenta seguirá disponible en Ventas y en el historial de cobros.'],
    ['¿Cómo entrego un comprobante?','Abre la venta para imprimir la nota o guardarla en PDF. En Historial de pagos, los botones de cada movimiento permiten obtener su recibo. En la ficha del cliente puedes guardar un estado de cuenta de sus saldos abiertos. Son documentos de control interno, sin validez fiscal.'],
    ['¿Cómo corrijo un movimiento?','En el detalle de la venta, usa la flecha junto al abono para anularlo. Para corregir el anticipo, la venta o un pago de contado, anula la venta y registra la correcta. Escribe el motivo. La anulación conserva el historial y no procesa reembolsos.'],
    ['¿Cómo llevo el seguimiento de un cliente?','Abre Clientes, selecciona la persona y elige Seguimiento para programar una actividad. Marca el círculo cuando la completes. La campana muestra los próximos compromisos dentro de la aplicación. Las notas internas no se imprimen en los comprobantes.'],
    ['¿Por qué ventas y cobros son diferentes?','Las ventas se cuentan por la fecha en que se hicieron. Los cobros suman el dinero recibido por fecha de pago, incluidos anticipos y abonos de ventas anteriores. El saldo vigente y vencido contempla todas las fechas. El total vencido ya está incluido en Por cobrar.'],
    ['¿Cómo respaldo o cambio de equipo?','En Configuración elige Guardar respaldo. Conserva el archivo .sqlite en una ubicación segura. En el otro equipo instala el programa y usa Configuración > Restaurar. Revisa los registros antes de aceptar. Restaurar reemplaza la base, no combina registros. El acceso a los datos depende del usuario de Windows.']
  ];
  return <>
    <Heading title="Ayuda" subtitle="Guía rápida para el registro de ventas y la cobranza.">
      <Button tone="primary" icon="CirclePlay" onClick={()=>toggleDemo(!demo)}>{demo?'Salir de la demostración':'Ver demostración'}</Button>
    </Heading>
    <div className="help-grid"><section className="card faq"><CardTitle>Preguntas frecuentes</CardTitle>
      {guides.map(([question,answer],i)=><details key={i} open={i===0}><summary>{question}<Icon name="ChevronDown" size={17}/></summary><p>{answer}</p></details>)}
    </section>
    <div className="help-side"><section className="card"><CardTitle>Atajos</CardTitle>
      {[['Nueva venta','F2'],['Búsqueda rápida','Ctrl K'],['Cobranza','Ctrl B'],['Cerrar ventana','Esc']].map(([text,key])=>
        <div key={key} className="spread"><span>{text}</span><kbd>{key}</kbd></div>)}</section>
      <section className="card"><CardTitle>Primeros pasos</CardTitle>
        <p>Elige la moneda antes de capturar precios o registrar la primera venta.</p>
        <Link onClick={()=>open('profile')}>Configurar negocio</Link>
        <div className="divider"/><p>Guarda una copia de los datos fuera del equipo con frecuencia.</p>
        <Link onClick={()=>navigate('settings')}>Gestionar respaldos</Link>
      </section></div></div>
  </>;
}


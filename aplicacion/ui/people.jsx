import React,{useState,useContext} from 'react';
import {useCRM,useAction,Layer,Heading,CardTitle,NewSale,Stat,Button,IB,Icon,Dialog,Cancel,Input,Field,Select,Amount,Tabs,
  Search,Paged,Person,Avatar,Blank,Link,Badge,Alert,cn,shortDate,series,scaled,moneyInput,MAX_MONEY,normalize,matches,rowKey,dayDiff} from './kit.jsx';
import {CustomerPicker} from './controls.jsx';
import {SalesTable} from './sales.jsx';

function ActiveToggle({entity,record,busy,run,after}){
  const {mutate,confirm}=useCRM();
  const name=entity==='customer'?'cliente':'concepto';
  const toggle=()=>run(async()=>{
    const restore=!record.active;
    if(!restore&&!await confirm('¿Archivar '+name+'?','Dejará de estar disponible en nuevas ventas. Se conservarán los datos y podrás reactivarlo desde Archivados.','Archivar'))return;
    await mutate('setActive',{entity,recordId:record.id,active:restore},restore?'Registro reactivado.':'Registro archivado.');
    after?.();
  });
  return <Button icon={record.active?'Archive':'ArchiveRestore'} onClick={toggle} disabled={busy} tone="plain" className="left-btn">{record.active?'Archivar':'Reactivar'}</Button>;
}
export function CustomerForm({id,initial='',onSaved}){
  const {customerMap,people,mutate}=useCRM(),{close}=useContext(Layer);
  const record=customerMap.get(id);
  const [form,setForm]=useState(record||{name:initial,phone:'',email:'',address:'',notes:''});
  const {run,busy,error}=useAction();
  const props=key=>({value:form[key],onChange:value=>setForm(old=>({...old,[key]:value}))});
  const similar=people.find(c=>c.id!==id && ((form.name.trim()&&normalize(c.name)===normalize(form.name))||
    (form.phone.replace(/\D/g,'').length>6&&c.phone.replace(/\D/g,'')===form.phone.replace(/\D/g,''))));
  const submit=()=>run(async()=>{
    const newId=await mutate('saveCustomer',form,id?'Cliente actualizado.':'Cliente registrado.');
    close();onSaved?.(newId,form.name.trim());
  });
  return <Dialog title={id?'Editar cliente':'Nuevo cliente'} icon={id?'UserRoundPen':'UserPlus'} size="medium" guard busy={busy} error={error} onSubmit={submit}
    footer={<>{id&&<ActiveToggle entity="customer" record={record} busy={busy} run={run} after={close}/>}
      <Cancel disabled={busy}/><Button type="submit" tone="primary" icon="Check" busy={busy}>{id?'Guardar cambios':'Guardar cliente'}</Button></>}>
    <div className="form-grid">
      <Input label="Nombre o razón social" className="full" {...props('name')} placeholder="Nombre del cliente" required maxLength={120} data-focus/>
      <Input label="Teléfono" type="tel" {...props('phone')} maxLength={40} optional/>
      <Input label="Correo electrónico" type="email" {...props('email')} maxLength={150} optional/>
      <Input label="Dirección" className="full" {...props('address')} maxLength={240} optional/>
      <Input as="textarea" rows={3} label="Notas internas" className="full" {...props('notes')} optional maxLength={1500} placeholder="Preferencias o indicaciones para futuras ventas"/>
    </div>
    {similar&&<Alert tone="warn">Hay un cliente con el mismo nombre o teléfono. Revisa {series(similar.id,'C')} · {similar.name}{!similar.active?' (archivado)':''} antes de guardar.</Alert>}
  </Dialog>;
}

export function ProductForm({id}){
  const {catalog,mutate,settings,open,replace}=useCRM(),{close}=useContext(Layer);
  const record=catalog.find(r=>r.id===id);
  const [name,setName]=useState(record?.name||''),[sku,setSku]=useState(record?.sku||'');
  const [price,setPrice]=useState(record?moneyInput(record.price):'');
  const {run,busy,error}=useAction();
  const submit=()=>run(async()=>{
    const amount=scaled(price);
    if(!(amount>0&&amount<=MAX_MONEY))throw Error('Escribe un precio positivo con hasta dos decimales.');
    await mutate('saveProduct',{id,name,sku,price:amount},id?'Concepto actualizado.':'Concepto agregado al catálogo.');
    close();
  });
  return <Dialog title={id?'Editar concepto':'Nuevo concepto'} sub="Producto o servicio" icon="Package" guard busy={busy} error={error} onSubmit={submit}
    footer={<>{id&&<ActiveToggle entity="product" record={record} busy={busy} run={run} after={close}/>}
      <Cancel disabled={busy}/><Button type="submit" tone="primary" icon="Check" busy={busy}>{id?'Guardar cambios':'Guardar concepto'}</Button></>}>
    <div className="form-grid">
      <Input label="Nombre" className="full" value={name} onChange={setName} maxLength={140} required data-focus placeholder="Ej. Servicio de instalación"/>
      <Input label="Código" value={sku} onChange={setSku} maxLength={45} optional/>
      <Field label={'Precio de venta · '+settings.currency}><Amount value={price} onChange={setPrice} label="Precio de venta" required/></Field>
    </div>
    <p className="hint">{record?'Cambiar el precio no modifica las ventas anteriores.':'Podrás ajustar este precio al capturar una venta.'}</p>
  </Dialog>;
}

export function FollowupForm({customerId,noteOnly=false}){
  const {customerMap,today,mutate}=useCRM(),{close,mark}=useContext(Layer);
  const [person,setPerson]=useState([customerId||null,'']),[note,setNote]=useState(''),[due,setDue]=useState(today);
  const {busy,run,error}=useAction();
  const submit=()=>run(async()=>{
    if(!person[0])throw Error('Selecciona un cliente para guardar el seguimiento.');
    await mutate('followup',{customerId:person[0],note,due:noteOnly?null:due},noteOnly?'Nota guardada.':'Seguimiento programado.');
    close();
  });
  return <Dialog title={noteOnly?'Agregar nota':'Nuevo seguimiento'} sub={customerMap.get(customerId)?.name} icon={noteOnly?'NotebookPen':'CalendarPlus'}
    guard busy={busy} error={error} onSubmit={submit} footer={<><Cancel disabled={busy}/><Button tone="primary" icon="Check" type="submit" busy={busy}>{noteOnly?'Guardar nota':'Programar'}</Button></>}>
    <div className="form-stack">
      {!customerId&&<Field label="Cliente"><CustomerPicker id={person[0]} text={person[1]} set={(id,text)=>{mark(true);setPerson([id,text]);}}/></Field>}
      <Input as="textarea" label={noteOnly?'Nota interna':'Actividad'} value={note} onChange={setNote} rows={3} maxLength={1000}
        placeholder={noteOnly?'Escribe una nota sobre el cliente.':'Ej. Llamar para confirmar el siguiente abono.'} required data-focus/>
      {!noteOnly&&<Input label="Fecha de seguimiento" type="date" value={due} min="1900-01-01" max="2199-12-31" onChange={setDue} required
        hint="Aparecerá en los avisos dentro de la aplicación."/>}
    </div>
  </Dialog>;
}
export function TaskList({list,customer=false}){
  const {customerMap,open,mutate,today,toast}=useCRM();
  async function toggle(item){
    try{await mutate('closeTask',{taskId:item.id,closed:!item.closed_at},item.closed_at?'Seguimiento reabierto.':'Seguimiento completado.');}
    catch(e){toast(e.message,'error');}
  }
  return <div className="task-list">{list.map(item=>{
    const c=customerMap.get(item.customer_id);
    return <div className={cn('task-line',item.closed_at&&'done')} key={item.id}>
      {item.due?<IB name={item.closed_at?'CircleCheck':'Circle'} disabled={!c.active} label={item.closed_at?'Reabrir seguimiento':'Completar seguimiento'} onClick={()=>toggle(item)} size={21}/>:
        <Icon name="NotebookPen" size={18}/>}
      <div className="grow">
        {!customer&&<button className="name-link" onClick={()=>open('customer',{id:c.id})}>{c.name}</button>}
        <p className="wrap">{item.note}</p>
        <small>{item.closed_at?'Completado el '+shortDate(item.closed_at):'Registro del '+shortDate(item.created_at)}</small>
      </div>
      {item.due&&!item.closed_at&&<span className={cn('due-tag',item.due<today&&'late',item.due===today&&'now')}>{item.due===today?'Hoy':shortDate(item.due)}</span>}
      {item.closed_at&&<Badge value="Completado"/>}
    </div>;
  })}</div>;
}
export function CustomerDetail({id}){
  const {customerMap,totals,sales,followups,open,print}=useCRM();
  const {m}=useCRM();
  const c=customerMap.get(id),info=totals.get(id);
  const [tab,setTab]=useState('sales');
  const history=sales.filter(s=>s.customer_id===id),notes=followups.filter(n=>n.customer_id===id);
  const doc={kind:'statement',customerId:id};
  return <Dialog title={c.name} sub={series(id,'C')+(c.active?'':' · Archivado')} size="large" icon="UserRound"
    footer={<><Button icon="Pencil" tone="plain" className="left-btn" onClick={()=>open('customerEdit',{id})}>Editar</Button>
      <IB name="Printer" label="Imprimir estado de cuenta" onClick={()=>print(doc,'print')}/>
      <Button icon="FileDown" onClick={()=>print(doc)}>Estado de cuenta</Button>{!!c.active&&<NewSale customerId={id}/>}</>}>
    <div className="contact-row">{[[c.phone,'Phone'],[c.email,'Mail'],[c.address,'MapPin']].map(([text,icon])=>text&&<span key={icon}><Icon name={icon} size={15}/>{text}</span>)}</div>
    {c.notes&&<div className="note-text">{c.notes}</div>}
    <div className="detail-stat"><div><span>Ventas ({info.count})</span><b>{m(info.total)}</b></div>
      <div className="blue-text"><span>Por cobrar</span><b>{m(info.balance)}</b></div>
      <div className={info.late?'error-text':''}><span>Vencido</span><b>{m(info.late)}</b></div></div>
    <div className="spread customer-tabs"><Tabs value={tab} onChange={setTab} items={[['sales','Ventas'],['activity','Seguimientos y notas',notes.length]]}/>
      {!!c.active&&<div className="inline"><Button small icon="NotebookPen" onClick={()=>{setTab('activity');open('task',{customerId:id,noteOnly:true});}}>Nota</Button>
        <Button small icon="CalendarPlus" tone="soft" onClick={()=>{setTab('activity');open('task',{customerId:id});}}>Seguimiento</Button></div>}</div>
    {tab==='sales'?<Paged items={history} size={6} empty={<Blank mini title="Aún no tiene ventas." icon="ShoppingBag"/>}>
      {rows=><SalesTable rows={rows} hideClient/>}</Paged>:<Paged items={notes} size={6} empty={<Blank mini title="Aún no hay seguimientos ni notas." icon="NotebookPen"/>}>
      {rows=><TaskList list={rows} customer/>}</Paged>}
  </Dialog>;
}
export function Customers({tab='people'}){
  const {people,totals,open,today,followups,tasks,customerMap,m}=useCRM();
  const [view,setView]=useState(tab),[filter,setFilter]=useState(tab==='tasks'?'pending':'active'),[q,setQ]=useState('');
  const clients=view==='people';
  const change=value=>{setView(value);setFilter(value==='people'?'active':'pending');setQ('');};
  const list=clients?people.filter(c=>matches(q,c.name,c.phone,c.email,series(c.id,'C'))&&
    (filter==='archive'?!c.active:filter==='debt'?totals.get(c.id).balance>0:!!c.active)):
    (filter==='closed'?followups.filter(n=>n.closed_at):tasks.filter(n=>filter==='pending'||n.due<=today))
    .filter(n=>matches(q,n.note,customerMap.get(n.customer_id).name));
  const add=()=>open(clients?'customerEdit':'task');
  return <>
    <Heading title="Clientes" subtitle="Contactos, historial de compra y próximas actividades.">
      <Button tone="primary" icon={clients?'UserPlus':'CalendarPlus'} onClick={add}>{clients?'Nuevo cliente':'Nuevo seguimiento'}</Button></Heading>
    <section className="card">
      <div className="table-tabs"><Tabs value={view} onChange={change} items={[['people','Directorio'],['tasks','Seguimientos',tasks.length]]}/></div>
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder={clients?'Nombre, teléfono o correo':'Buscar cliente o actividad'}/>
        <Select value={filter} onChange={setFilter} label="Filtrar registros" options={clients?[['active','Clientes activos'],['debt','Con saldo pendiente'],['archive','Archivados']]:
          [['pending','Pendientes'],['now','Para hoy y atrasados'],['closed','Completados']]}/>
      </div>
      <Paged items={list} reset={q+view+filter} empty={!people.length&&clients?<Blank icon="UsersRound" title="Registra a tus clientes"
        text="Consulta sus compras, saldos y próximos seguimientos en un solo lugar." action={<Button icon="UserPlus" tone="primary" onClick={add}>Nuevo cliente</Button>}/>:
        !clients&&!tasks.length&&!q&&filter==='pending'?<Blank icon="CalendarCheck" title="No hay seguimientos pendientes" text="Programa una llamada, una visita o un recordatorio de pago."/>:undefined}>
        {rows=>clients?<div className="table-wrap"><table className="click-table">
          <thead><tr><th>Cliente</th><th>Teléfono</th><th>Última venta</th><th className="num">Ventas</th><th className="num">Total vendido</th><th className="num">Por cobrar</th><th className="end-cell"/></tr></thead>
          <tbody>{rows.map(c=>{
            const info=totals.get(c.id);
            return <tr key={c.id} {...rowKey(()=>open('customer',{id:c.id}))}><td className="customer-cell"><Person id={c.id} name={c.name} sub={c.email||series(c.id,'C')}/></td>
              <td><span className="phone-text ell">{c.phone||'—'}</span></td><td>{shortDate(info.latest)}</td>
              <td className="num">{info.count}</td><td className="num">{m(info.total)}</td>
              <td className={cn('num semibold',info.late?'error-text':info.balance?'blue-text':'')}>{m(info.balance)}</td><td className="end-cell"><Icon name="ChevronRight" size={16}/></td></tr>;
          })}</tbody></table></div>:<div className="task-pad"><TaskList list={rows}/></div>}</Paged>
    </section></>;
}
export function Catalog(){
  const {catalog,m,settings,open}=useCRM();
  const [filter,setFilter]=useState('active'),[query,setQuery]=useState('');
  const items=catalog.filter(p=>!!p.active===(filter==='active')&&matches(query,p.name,p.sku));
  const create=<Button tone="primary" icon="Plus" onClick={()=>open('product')}>Nuevo concepto</Button>;
  return <>
    <Heading title="Catálogo" subtitle="Productos y servicios para agilizar la captura de ventas.">{create}</Heading>
    <section className="card">
      <div className="toolbar"><Search value={query} onChange={setQuery} placeholder="Buscar nombre o código"/>
        <Select label="Estado" value={filter} onChange={setFilter} options={[['active','Conceptos activos'],['archive','Archivados']]}/></div>
      <Paged items={items} reset={query+filter} empty={!catalog.length&&<Blank icon="Package" title="Guarda tus productos o servicios"
        text="Agrega aquí lo que más vendes. También puedes escribir un concepto directamente en cada venta." action={create}/>}>
        {rows=><div className="table-wrap"><table className="click-table">
          <thead><tr><th>Producto o servicio</th><th>Código</th><th className="num">Precio · {settings.currency}</th><th/></tr></thead>
          <tbody>{rows.map(p=><tr key={p.id} {...rowKey(()=>open('product',{id:p.id}))}>
            <td className="catalog-cell"><span className="person"><span className="square"><Icon name="Package" size={17}/></span><strong className="ell" title={p.name}>{p.name}</strong></span></td>
            <td><span className="ell phone-text">{p.sku||'—'}</span></td><td className="num semibold">{m(p.price)}</td>
            <td className="num"><div className="mini-actions justify-end">{!!p.active&&<Button small tone="soft" icon="Plus" onClick={e=>{e.stopPropagation();open('sale',{productId:p.id});}}>Vender</Button>}
              <IB name="Pencil" label="Editar concepto" size={16} onClick={e=>{e.stopPropagation();open('product',{id:p.id});}}/></div></td></tr>)}</tbody>
        </table></div>}</Paged>
    </section></>;
}


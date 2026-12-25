'use strict';
const {Store}=require('./store.cjs');
const {localDate,addDays}=require('./rules.cjs');

function demoData(today=localDate()) {
  const store=new Store(':memory:',()=>today);
  const names=['Lucía Martínez','Carlos Herrera','Sofía Vargas','Diego Navarro','Ana López','Valeria Ríos','Gabriel Torres',
    'Emilia Mendoza','Daniel Castillo','Fernanda Ruiz','Hugo Gómez','Isabel Ortiz','Martín Flores','Julia Ortega','Andrea Pérez','Mateo Ramos'];
  const people=names.map((name,i)=>store.saveCustomer({name,phone:'55 0100 '+(1010+i),email:'cliente'+(i+1)+'@example.com'}));
  const catalog=[['Libreta de pasta dura',145],['Juego de bolígrafos',95],['Organizador de escritorio',480],
    ['Impresión a color',12],['Paquete de hojas',159],['Lámpara de escritorio',850],['Carpeta ejecutiva',280],
    ['Kit de oficina',1250],['Encuadernación',88],['Juego de marcadores',165],['Mochila para portátil',1490],
    ['Agenda semanal',320],['Portadocumentos',240],['Servicio de diseño',980]];
  const products=catalog.map(([name,price],i)=>({name,price:price*100,productId:store.saveProduct({name,sku:'P-'+(100+i),price:price*100})}));
  let k=0;
  function add(back,p,i,q,terms=null,advance=0,payment=0,other=null) {
    const token='ejemplo-'+(++k), date=addDays(today,-back);
    const items=[{...products[i],qty:q*1000}];
    if(other!=null) items.push({...products[other],qty:1000});
    const saleId=store.createSale({token,date,items,customerId:people[p],kind:terms==null?'cash':'credit',
      due:terms==null?null:addDays(date,terms),advance:advance*100,method:['Efectivo','Tarjeta','Transferencia'][k%3]});
    if(payment) store.pay({saleId,token,amount:payment*100,date:addDays(date,Math.min(5,back)),method:'Transferencia'});
  }
  let seed=503;
  function random(n){seed=(seed*16807)%2147483647;return seed%n;}
  for(let d=63;d>1;d--){
    const count=1+random(4);
    for(let n=0;n<count;n++) {
      const i=random(products.length),q=1+random(4),p=random(people.length+3);
      if((k+1)%4===0 && d>9) add(d,p%16,i,q,15,0,q*catalog[i][1]);
      else add(d,p,i,q);
    }
  }
  add(35,3,7,3,20,1000,500);
  add(24,6,2,5,20,400);
  add(17,0,10,1,15,0,650);
  add(15,5,5,4,15,850,0,11);
  add(12,1,7,2,14,0,500);
  add(11,7,3,100,15,0,0,8);
  add(7,10,6,4,14,350);
  add(3,11,2,2,14);
  add(1,2,7,1,15,250);
  add(1,16,5,1);
  add(0,4,0,4,null,0,0,1);
  add(0,9,10,2,30,1000);
  add(0,1,7,1,null,0,0,11);
  store.followup({customerId:people[3],note:'Llamar para acordar la fecha del siguiente abono.',due:today});
  store.followup({customerId:people[2],note:'Confirmar si necesita otro kit de oficina.',due:addDays(today,2)});
  store.followup({customerId:people[1],note:'Prefiere recibir sus comprobantes por correo.'});
  return store;
}
module.exports={demoData};


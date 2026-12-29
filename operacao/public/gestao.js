const by=id=>document.getElementById(id);
const format=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const cash=cents=>format.format(cents/100);
const shortDate=day=>day.split('-').reverse().join('/');
const localDate=date=>new Date(date).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const reservationLabels={reservada:'Reservada',confirmada:'Confirmada',chegou:'Chegou',cancelada:'Cancelada',faltou:'Não compareceu',encerrada:'Encerrada'};
const pendingReservation=row=>['reservada','confirmada'].includes(row.status);
const sum=entries=>entries.reduce((total,row)=>total+row.cents,0);

export function operationViews({el,button,link,photo,request,load,operate,announce,normalize,monthLabel}){
  let data,person;
  const currentMonth=()=>data.management.months.at(-1);
  const section=(title,value,subtitle)=>{
    const card=el('article');
    card.append(el('span',title),el('strong',value),el('small',subtitle));
    return card;
  };
  function write(payload,message){
    return operate(async()=>{
      const result=await request('/api/painel/gestao',{...payload,key:crypto.randomUUID()});
      await load(true);
      announce(message);
      return result;
    });
  }
  function drawPulse(){
    const month=currentMonth();
    const today=data.reservations.filter(row=>row.date===data.sales.today&&pendingReservation(row));
    const bills=data.management.entries.filter(row=>row.kind==='conta'&&!row.paid_at);
    const links=[
      ['Vendas do mês',cash(month.gross),'faturamento'],
      ['Saldo de caixa',cash(month.net),'financeiro'],
      ['Reservas de hoje',String(today.length),'reservas'],
      ['Contas a pagar',cash(sum(bills)),'financeiro'],
      ['Saldo da equipe',cash(data.management.members.reduce((total,member)=>total+member.balance,0)),'equipe']
    ];
    by('ops-pulse').replaceChildren(...links.map(([title,value,target])=>{
      const card=link('','#'+target);
      card.append(el('span',title),el('strong',value));
      return card;
    }));
    by('reserve-count').textContent=today.length||'';
  }
  function drawReservations(){
    const today=data.sales.today, date=by('reserve-date').value, filter=by('reserve-filter').value;
    const term=normalize(by('reserve-search').value);
    const rows=data.reservations.filter(row=>{
      if(!normalize(row.name+' '+row.table.id+' '+row.table.zone).includes(term))return false;
      if(date)return row.date===date;
      if(filter==='today')return row.date===today;
      return filter==='all'||row.date>=today&&(pendingReservation(row)||row.status==='chegou');
    });
    const expected=rows.filter(pendingReservation);
    by('reserve-summary').textContent=expected.length+(expected.length===1?' reserva prevista · ':' reservas previstas · ')+expected.reduce((n,row)=>n+row.guests,0)+' pessoas';
    by('reserve-list').replaceChildren(...rows.map(row=>{
      const card=el('article',null,'ops-record');
      const when=el('div',null,'ops-record-date');
      when.append(el('strong',row.time),el('small',row.date===today?'Hoje':shortDate(row.date)));
      const info=el('div');
      info.append(el('strong',row.name),el('p','Mesa '+row.table.id+' · '+row.table.zone+' · '+row.guests+' pessoas'),
        el('small',row.phone+' · '+row.id));
      const controls=el('div',null,'ops-record-actions');
      const update=(label,status,css)=>button(label,()=>operate(async()=>{
        if(['cancelada','faltou'].includes(status)&&!confirm(label+' a reserva de '+row.name+'?'))return;
        await request('/api/painel/reservas',{id:row.id,status});
        await load(true);
        announce(row.name+' · '+reservationLabels[status]);
      }),css);
      controls.append(el('span',reservationLabels[row.status],'ops-badge'));
      if(row.status==='reservada')controls.append(update('Confirmar','confirmada'));
      if(pendingReservation(row)){
        controls.append(update('Chegou','chegou','ops-primary'),update('Cancelar','cancelada','ops-danger'));
        if(row.date<=today)controls.append(update('Marcar falta','faltou'));
      }
      if(row.status==='chegou')controls.append(update('Encerrar','encerrada'));
      card.append(when,info,controls);
      return card;
    }));
    if(!rows.length)by('reserve-list').append(el('p','Nenhuma reserva nesse período.','ops-empty'));
  }
  by('reserve-date').onchange=drawReservations;
  by('reserve-search').oninput=drawReservations;
  by('reserve-filter').onchange=()=>{by('reserve-date').value='';drawReservations();};
  function drawFinance(){
    const {months,entries,uncollected,categories}=data.management;
    const picker=by('finance-month');
    if(picker.lastElementChild?.value!==currentMonth().month){
      picker.replaceChildren(...months.map(row=>new Option(monthLabel(row.month),row.month)));
      picker.value=currentMonth().month;
    }
    const month=months.find(row=>row.month===picker.value);
    const bills=entries.filter(row=>row.kind==='conta'&&(!row.paid_at||localDate(row.paid_at).split('/').reverse().join('-').startsWith(month.month)));
    const pending=bills.filter(row=>!row.paid_at);
    by('finance-summary').replaceChildren(
      section('Saldo de caixa',cash(month.net),'Entradas menos pagamentos'),
      section('Recebido',cash(month.received+month.staffReceived),'Vendas e acertos da equipe'),
      section('Contas pagas',cash(month.paid),'Pró-labore incluído'),
      section('A pagar',cash(sum(pending)),'Todos os vencimentos'));
    by('finance-split').replaceChildren(...[
      ['Vendas do mês',month.gross],['Recebido em vendas',month.received],['Acertos da equipe',month.staffReceived],['Pró-labore pago',month.proLabore]
    ].map(([title,cents])=>el('span',title+' · '+cash(cents))));
    by('add-bill').hidden=!data.canManage;
    if(!data.canManage)by('bill-form').hidden=true;
    if(!by('bill-category').length)by('bill-category').replaceChildren(...categories.map(name=>new Option(name,name)));
    const renderBill=row=>{
      const card=el('article',null,'ops-record');
      const details=el('div');
      details.append(el('strong',row.description),el('p',row.category+' · Vencimento '+shortDate(row.due)),
        el('small',row.paid_at?'Paga em '+localDate(row.paid_at)+' · '+row.paid_by:row.due<data.sales.today?'Vencida':'Em aberto'));
      card.append(details,el('strong',cash(row.cents)));
      if(!row.paid_at&&data.canManage)card.append(button('Marcar paga',()=>{
        if(confirm('Registrar pagamento de '+cash(row.cents)+' para '+row.description+'?'))write({action:'pagar',id:row.id},'Conta paga.');
      },'ops-primary'));
      return card;
    };
    by('bill-list').replaceChildren(...bills.map(renderBill));
    if(!bills.length)by('bill-list').append(el('p','Sem contas registradas para este período.','ops-empty'));
    by('receivables').replaceChildren(...uncollected.map(row=>{
      const card=el('article',null,'ops-record');
      card.append(el('strong',row.id+' · '+localDate(row.date)),el('strong',cash(row.cents)),
        button('Confirmar recebimento',()=>{
          if(confirm('O caixa recebeu '+cash(row.cents)+' do pedido '+row.id+'?'))write({action:'recebimento',order:row.id},'Recebimento registrado.');
        }));
      return card;
    }));
    if(!uncollected.length)by('receivables').append(el('p','Sem recebimentos pendentes.','ops-empty'));
  }
  by('finance-month').onchange=drawFinance;
  by('add-bill').onclick=()=>{
    const form=by('bill-form');
    form.hidden=!form.hidden;
    if(!form.hidden){form.elements.due.value=data.sales.today;form.elements.description.focus();}
  };
  by('bill-form').onsubmit=event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const {description,category,due,amount,paid}=form.elements;
    write({action:'conta',description:description.value,category:category.value,due:due.value,cents:Math.round(amount.valueAsNumber*100),paid:paid.checked},'Conta registrada.')
      .then(result=>{if(result){form.reset();form.hidden=true;}});
  };
  function drawTeam(){
    const {members,entries}=data.management;
    const member=members.find(row=>row.id===person)||members[0];
    by('add-person').hidden=!data.canManage;
    by('team-list').replaceChildren(...members.map(item=>{
      const card=button('',()=>{person=item.id;drawTeam();},'ops-person');
      card.setAttribute('aria-pressed',String(member===item));
      card.append(el('strong',item.name),el('span',cash(item.balance)));
      return card;
    }));
    const form=by('consume-form');
    form.hidden=!member;
    if(!member){by('team-heading').textContent='Cadastre um funcionário para começar.';return;}
    person=member.id;
    by('team-heading').textContent=member.name+' · '+cash(member.balance);
    const select=form.elements.sku;
    const previous=select.value;
    const previousFocus=document.activeElement===select;
    select.replaceChildren(...data.products.filter(item=>!item.pending&&item.cents&&item.available&&item.group!=='Pratos').map(item=>
      new Option(item.name+' · '+cash(item.cents),item.id)));
    if([...select.options].some(option=>option.value===previous))select.value=previous;
    else if(data.products.some(item=>item.id==='delivery-coca-cola'&&item.available))select.value='delivery-coca-cola';
    if(previousFocus)select.focus({preventScroll:true});
    by('settle-person').disabled=!member.balance;
    by('team-history').replaceChildren(...entries.filter(row=>row.person===person).map(row=>{
      const card=el('article',null,'ops-record');
      const info=el('div');
      info.append(el('strong',(row.quantity?row.quantity+' × ':'')+row.description),
        el('small',localDate(row.created_at)+' · '+row.actor+(row.reversed_at?' · Estornado':'')));
      const product=data.products.find(item=>item.id===row.sku);
      if(product)card.append(photo(product));
      card.append(info,el('strong',(row.kind==='acerto'?'− ':'')+cash(row.cents)));
      if(row.kind==='consumo'&&!row.reversed_at&&data.canManage)card.append(button('Estornar',()=>{
        if(confirm('Estornar o consumo e devolver o item ao estoque?'))write({action:'estornar',id:row.id},'Consumo estornado.');
      }));
      return card;
    }));
    if(!by('team-history').children.length)by('team-history').append(el('p','Nenhum lançamento para este funcionário.','ops-empty'));
  }
  by('add-person').onclick=()=>{by('person-form').hidden=!by('person-form').hidden;};
  by('person-form').onsubmit=event=>{
    event.preventDefault();
    const form=event.currentTarget;
    write({action:'cadastrar',name:form.elements.name.value},'Funcionário cadastrado.').then(result=>{
      if(result){form.reset();form.hidden=true;}
    });
  };
  by('consume-form').onsubmit=event=>{
    event.preventDefault();
    const form=event.currentTarget;
    write({action:'consumo',person,sku:form.elements.sku.value,quantity:form.elements.quantity.valueAsNumber},'Consumo registrado.');
  };
  by('settle-person').onclick=()=>{
    const member=data.management.members.find(item=>item.id===person);
    if(confirm('Recebeu '+cash(member.balance)+' de '+member.name+'?'))write({action:'acerto',person,cents:member.balance},'Acerto registrado.');
  };
  function update(next){
    data=next;
    drawPulse();
    drawReservations();
    drawFinance();
    drawTeam();
  }
  return {update};
}

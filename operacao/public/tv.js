(function(){
  var by=function(id){return document.getElementById(id);};
  var el=function(tag,content){var item=document.createElement(tag);if(content)item.textContent=content;return item;};
  var status=by('tv-status');
  var labels={novo:'Novos',preparo:'Em preparo',pronto:'Prontos',em_entrega:'Em rota'};
  var prior='';
  function render(state){
    var serialized=JSON.stringify(state);
    if(serialized===prior)return;
    prior=serialized;
    var columns=by('tv-columns');
    columns.textContent='';
    Object.keys(labels).forEach(function(key){
      var group=el('section'), list=el('ul');
      var matching=state.orders.filter(function(order){return order.status===key;});
      group.appendChild(el('h3',labels[key]+' · '+matching.length));
      if(!matching.length)group.appendChild(el('p','Nenhum pedido'));
      matching.slice(0,8).forEach(function(order){
        var line=el('li');
        line.appendChild(el('strong',order.id));
        line.appendChild(el('small',order.mode==='delivery'?'Entrega':'Retirada'));
        list.appendChild(line);
      });
      if(matching.length>8)list.appendChild(el('li','+'+(matching.length-8)+' pedidos'));
      group.appendChild(list);
      columns.appendChild(group);
    });
    var tables=by('tv-tables');
    tables.textContent='';
    for(var i=1;i<=60;i++){
      var number=i<10?'0'+i:String(i);
      var occupied=state.tables.indexOf(number)>=0;
      var chip=el('div',number);
      chip.className='tv-chip'+(occupied?' occupied':'');
      chip.setAttribute('aria-label','Mesa '+number+(occupied?' ocupada':' livre'));
      tables.appendChild(chip);
    }
    by('tv-table-count').textContent=state.tables.length+' ocupadas · '+(60-state.tables.length)+' livres';
  }
  function poll(){
    var xhr=new XMLHttpRequest();
    xhr.open('GET','/estado');
    xhr.timeout=4500;
    xhr.onload=function(){
      if(xhr.status!==200){offline();return;}
      try {
        render(JSON.parse(xhr.responseText));
        status.dataset.offline='false';
        status.textContent='Atualizado às '+new Date().toLocaleTimeString('pt-BR');
      } catch(error) {offline();}
    };
    xhr.onerror=xhr.ontimeout=offline;
    xhr.onloadend=function(){setTimeout(poll,4000);};
    xhr.send();
  }
  function offline(){
    status.dataset.offline='true';
    status.textContent='Sem conexão com a operação. Reconectando…';
  }
  poll();
})();

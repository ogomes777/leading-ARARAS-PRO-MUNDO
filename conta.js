import {translate} from './idioma.js';

const delivery=document.body.classList.contains('delivery-page');
const dialog=document.createElement('dialog');
dialog.id='house-welcome';
dialog.className='house-welcome ar-conta';
dialog.setAttribute('aria-labelledby','conta-titulo');
dialog.innerHTML=`
  <div class="conta-capa">
    <img src="/assets/logo.svg" alt="Araras" width="128" height="52">
    <img class="conta-arara" src="/assets/brandmark.webp" alt="" width="220" height="300">
    <p>O bar que voa alto.</p>
  </div>
  <div class="conta-corpo">
    <button type="button" class="welcome-close" aria-label="Fechar">×</button>
    <h2 id="conta-titulo" tabindex="-1"></h2>
    <section id="conta-acesso">
      <p>Uma conta para o site e o delivery.</p>
      <a id="conta-google" href="/api/cliente/google?page=${delivery?'delivery':'site'}">
        <span aria-hidden="true">G</span> Entrar com Google
      </a>
      <small id="conta-google-aviso" hidden>Google em configuração. Use seu e-mail de teste.</small>
      <form id="house-account-form">
        <label>Seu e-mail<input name="email" type="email" required autocomplete="email" maxlength="254"></label>
        <label>Sua senha<input name="password" type="password" required minlength="10" maxlength="128" autocomplete="current-password" placeholder="Mínimo de 10 caracteres"></label>
        <div class="conta-acoes">
          <button class="conta-principal" value="login">Entrar</button>
          <button value="register">Criar conta</button>
        </div>
      </form>
      <button type="button" id="conta-visitante">Continuar como visitante</button>
    </section>
    <section id="conta-perfil" hidden>
      <p id="conta-email" data-no-translate></p>
      <div id="conta-locais"></div>
      <form id="conta-endereco">
        <div class="conta-acoes">
          <label>Salvar como<select name="label"><option>Casa</option><option>Trabalho</option><option>Outro</option></select></label>
          <button type="button" id="conta-gps">Usar minha localização</button>
        </div>
        <p id="conta-posicao"></p>
        <div class="conta-acoes">
          <label>CEP<input name="cep" required inputmode="numeric" autocomplete="postal-code" maxlength="9" pattern="[0-9]{5}-?[0-9]{3}"></label>
          <label>Número<input name="number" required inputmode="numeric" maxlength="5" pattern="[0-9]{1,5}"></label>
        </div>
        <label>Rua e bairro<input name="street" required maxlength="120" autocomplete="address-line1"></label>
        <label>Complemento (opcional)<input name="extra" maxlength="80" autocomplete="address-line2"></label>
        <small>Teste local. Use o CEP 00000-001 ou 00000-002 para simular a entrega.</small>
        <button class="conta-principal">Salvar endereço</button>
      </form>
      <div class="conta-acoes">
        <button type="button" id="conta-continuar">${delivery?'Voltar ao delivery':'Explorar a casa'}</button>
        <button type="button" id="conta-sair">Sair da conta</button>
      </div>
    </section>
    <p role="status" id="conta-status"></p>
    <a class="conta-whatsapp" href="https://wa.me/5534984085190" target="_blank" rel="noopener noreferrer">Falar com o Araras pelo WhatsApp ↗</a>
  </div>`;
document.body.append(dialog);
const by=id=>document.getElementById(id);
const access=by('house-account-form'), address=by('conta-endereco');
const status=by('conta-status'), gps=by('conta-gps'), position=by('conta-posicao');
let profile={email:null,addresses:[]}, coordinates=null, busy=false, revision=0;
const google=by('conta-google');
const action=(label,fn)=>{
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.onclick=fn;
  return button;
};
function publish(selected){
  document.dispatchEvent(new CustomEvent('araras:conta',{detail:{profile,selected}}));
}
function editAddress(item){
  coordinates=null;
  address.reset();
  gps.disabled=false;
  position.textContent='';
  if(item){
    for(const key of ['label','cep','street','number','extra'])address.elements[key].value=item[key];
    if(item.latitude!==null){
      coordinates={latitude:item.latitude,longitude:item.longitude};
      position.textContent='Localização salva.';
    }
  }else if(profile.addresses.some(item=>item.label==='Casa'))address.elements.label.value='Trabalho';
}
function render(){
  by('conta-titulo').textContent=profile.email?'Meus endereços':'Bem-vindo ao Araras.';
  by('conta-acesso').hidden=Boolean(profile.email);
  by('conta-perfil').hidden=!profile.email;
  google.setAttribute('aria-disabled',String(!profile.google));
  by('conta-google-aviso').hidden=profile.google;
  by('conta-email').textContent=profile.email||'';
  by('conta-locais').replaceChildren(...profile.addresses.map(item=>{
    const row=document.createElement('div');
    const text=document.createElement('span');
    text.textContent=item.street+', '+item.number;
    text.dataset.noTranslate='';
    const choose=action(item.label,()=>{
      if(delivery){publish(item);dialog.close();}
      else editAddress(item);
    });
    row.append(choose,text,action('Editar',()=>editAddress(item)),action('Remover',()=>request('remove',{id:item.id})));
    return row;
  }));
  for(const button of document.querySelectorAll('[data-house-account]')){
    button.setAttribute('aria-label',translate(profile.email?'Minha conta':'Entrar'));
    button.dataset.logged=String(Boolean(profile.email));
  }
}
async function request(type,body){
  if(busy)return;
  const requestId=++revision;
  const refresh=type==='session';
  if(!refresh){
    busy=true;
    status.textContent='';
    for(const button of dialog.querySelectorAll('button'))button.disabled=true;
  }
  try{
    const response=await fetch('/api/cliente/'+type,refresh?{cache:'no-store'}:{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    const result=await response.json();
    if(requestId!==revision)return;
    if(!response.ok)throw Error(result.error);
    const changed=profile.email!==result.email;
    profile=result;
    if(changed||!refresh)editAddress();
    if(changed||!refresh||requestId===1)render();
    if(changed||!refresh||requestId===1)publish(type==='address'?profile.addresses.find(item=>item.label===body.label):null);
    if(type==='address'){
      status.textContent='Endereço salvo.';
      if(delivery)dialog.close();
    }
    if(type==='logout')dialog.close();
    if(type==='login'||type==='register')access.reset();
  }catch(error){
    if(!refresh)status.textContent=error.message||'Tente novamente.';
  }finally{
    if(!refresh){
      busy=false;
      for(const button of dialog.querySelectorAll('button'))button.disabled=false;
    }
  }
}
function show(){
  const menu=document.querySelector('#menu[open],#delivery-menu[open]');
  if(menu)menu.close();
  if(dialog.open)return;
  render();
  dialog.showModal();
  by('conta-titulo').focus({preventScroll:true});
}
for(const trigger of document.querySelectorAll('[data-house-account]'))trigger.onclick=show;
dialog.querySelector('.welcome-close').onclick=by('conta-visitante').onclick=by('conta-continuar').onclick=()=>dialog.close();
dialog.onclose=()=>{
  access.reset();
  editAddress();
  status.textContent='';
};
by('conta-sair').onclick=()=>request('logout',{});
google.onclick=event=>{if(!profile.google)event.preventDefault();};
access.onsubmit=event=>{
  event.preventDefault();
  request(event.submitter.value,Object.fromEntries(new FormData(access)));
};
address.onsubmit=event=>{
  event.preventDefault();
  request('address',{...Object.fromEntries(new FormData(address)),...coordinates});
};
gps.onclick=()=>{
  if(!navigator.geolocation){
    position.textContent='Localização indisponível. Preencha o endereço.';
    return;
  }
  gps.disabled=true;
  position.textContent='Localizando…';
  const version=revision;
  navigator.geolocation.getCurrentPosition(({coords})=>{
    gps.disabled=false;
    if(version!==revision||!dialog.open)return;
    coordinates={latitude:coords.latitude,longitude:coords.longitude};
    position.textContent='Localização encontrada. Confirme a rua, o CEP e o número.';
    const map=document.createElement('a');
    map.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(coords.latitude+','+coords.longitude);
    map.textContent='Ver no mapa';
    map.target='_blank';
    map.rel='noopener noreferrer';
    position.append(' ',map);
  },()=>{
    gps.disabled=false;
    position.textContent='Sem acesso à localização. Preencha o endereço.';
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
};
const url=new URL(location.href);
const result=url.searchParams.get('conta');
const initial=request('session');
if(result){
  url.searchParams.delete('conta');
  history.replaceState(history.state,'',url);
  initial.then(()=>{
    show();
    if(result==='erro')status.textContent='Não foi possível entrar com Google. Tente novamente.';
  });
}
document.addEventListener('araras:abertura',()=>{
  initial.then(()=>{
    if(!profile.email&&!sessionStorage.getItem('araras-intro-seen')){
      sessionStorage.setItem('araras-intro-seen','1');
      show();
    }
  });
});
window.addEventListener('pageshow',event=>{if(event.persisted)request('session');});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)request('session');});

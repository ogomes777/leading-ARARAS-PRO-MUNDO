import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

export function connectMatrix(directory, house, snapshot){
  const path=join(directory,'vinculo-matriz.json');
  if(!existsSync(path))return;
  const config=JSON.parse(readFileSync(path,'utf8'));
  if(!/^[a-z0-9-]{1,50}$/.test(config.id)||!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(config.url)||
     !/^[a-f0-9]{64}$/.test(config.key))throw Error('Confira o vínculo local da Matriz Fênix.');
  let pending=false;
  async function publish(){
    if(pending)return;
    pending=true;
    try{
      const summary=snapshot();
      const payload={house:house.name,city:house.city,...summary};
      if(!config.shareOperations)delete payload.operations;
      const result=await fetch(config.url+'/api/conexoes/'+config.id,{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),
        headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json'},
        body:JSON.stringify(payload)
      });
      if(!result.ok)throw Error();
    }catch{
      // A operação local continua disponível mesmo se a matriz estiver fora do ar.
      console.warn('Matriz indisponível. Nova tentativa no próximo envio.');
    }finally{pending=false;}
  }
  publish();
  setInterval(publish,15000).unref();
}

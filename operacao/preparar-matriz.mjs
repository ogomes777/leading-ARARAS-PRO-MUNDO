import {createHash,randomBytes} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const data=fileURLToPath(new URL('./dados-teste/',import.meta.url));
const matrix=join(data,'matriz-77');
const registry=join(matrix,'casas.json');
const demo=join(data,'matriz-casa-modelo');
const araras=join(data,'demonstracao-delivery');
if(!existsSync(join(araras,'pedidos.sqlite')))throw Error('Inicie primeiro o piloto do Araras.');
mkdirSync(matrix,{recursive:true});
mkdirSync(demo,{recursive:true});
const write=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2),{flag:'wx',mode:0o600});
if(!existsSync(join(demo,'central.json'))){
  write(join(demo,'central.json'),{name:'Casa Modelo',city:'Araxá',products:[
    {id:'porcao-01',name:'Batata com bacon',cents:3200,stock:20,group:'Porções',image:'assets/menu-acervo/batata-frita-com-bacon-360.webp'}
  ]});
}
const houses=[
  {id:'araras',name:'Araras',city:'Araxá',directory:araras},
  {id:'casa-modelo',name:'Casa Modelo',city:'Araxá',directory:demo,demo:true}
];
if(existsSync(registry)||houses.some(house=>existsSync(join(house.directory,'vinculo-matriz.json')))){
  console.log('Vínculos existentes preservados.');
}else{
  const rows=houses.map(({directory,...house})=>{
    const key=randomBytes(32).toString('hex');
    write(join(directory,'vinculo-matriz.json'),{id:house.id,key,url:'http://127.0.0.1:4179',shareOperations:true});
    return {...house,enabled:true,operations:true,keyHash:createHash('sha256').update(key).digest('hex')};
  });
  write(registry,rows);
  console.log('Duas conexões locais preparadas.');
}

import cardapio from '../cardapio-araras.js';

// Referências do iFood e do PDV para o piloto, sem vigência comercial.
const webp = name => 'assets/menu-acervo/'+name+'-360.webp';
const { menu } = cardapio;

function menuItem(id,name,cents,group,note,image,extra={}) {
  return {id,name,cents,group,note,image,station:'cozinha',stock:20,variants:[],addons:[],source:'ifood',...extra};
}

function platedDish(id,name,cents,group,note,extra={}) {
  const photo = group === 'Parmegianas' ? 'parmegiana' : id;
  return menuItem(id,name,cents,group,note,webp('delivery-'+photo),{
    detailImage:group==='Parmegianas'?'assets/menu-acervo/marmita-araras.png':'assets/menu-acervo/delivery-'+photo+'-820.webp',...extra
  });
}

// A versão para dois usa metade da carne. Reservamos 20% do preço para os custos fixos.
function familyDish(id,name,forFour,note){
  const forTwo=Math.round((forFour*.6-90)/100)*100+90;
  return platedDish(id,name,forTwo,'Pratos',note,{
    variantRequired:true,variantLabel:'Para quantas pessoas?',
    variants:[{id:'duas',name:'2 pessoas',cents:0},{id:'quatro',name:'4 pessoas',cents:forFour-forTwo}]
  });
}
const pilotCatalog = [
  platedDish('parme-tilapia','Parmegiana Araras de Tilápia',2600,'Parmegianas','Filé empanado com molho, queijo gratinado, arroz e batata frita.',{
    source:'pdv'
  }),
  platedDish('parme-frango','Parmegiana Araras de Frango',1990,'Parmegianas','Filé de frango com queijo gratinado, arroz e batata frita.',{source:'pdv'}),
  platedDish('parme-mignon','Parmegiana Araras de Filé Mignon',2750,'Parmegianas','Filé mignon com queijo gratinado, arroz e batata frita.',{source:'pdv'}),
  platedDish('parme-alcatra','Parmegiana Araras de Alcatra',2300,'Parmegianas','Alcatra empanada com molho, queijo gratinado, arroz e batata frita.',{source:'pdv'}),
  platedDish('premium','Picanha do Araras à la carte',49590,'Pratos','Picanha com molho Canastra, mandioca, fritas com cheddar e bacon, anéis de cebola, arroz, tropeiro e salada.',{serves:6}),
  familyDish('contra-carte','Contra-filé à la carte simples',22190,'Contra-filé com arroz, tropeiro, mandioca e salada.'),
  familyDish('contra-carte-completo','Contra-filé à la carte completo',25790,'Contra-filé com arroz, tropeiro, mandioca, salada e molho Canastra.'),
  familyDish('lombo-carte','Lombo suíno à la carte simples',15790,'Lombo suíno com arroz, tropeiro, mandioca e salada.'),
  familyDish('lombo-carte-completo','Lombo suíno à la carte completo',18790,'Lombo suíno com arroz, tropeiro, mandioca, salada e molho Canastra.'),
  menuItem('linguica','Linguiça Mineira',6800,'Porções','Linguiça ao creme de queijo Canastra, com tomate-cereja, cebola roxa e pimenta biquinho.',webp('linguica-mineira'),{menuName:'Linguiça Mineira'}),
  menuItem('porcao-fraldinha-completa','Fraldinha Completa',18900,'Porções','Fraldinha em picadinho com mandioca e molho Canastra.',webp('fraldinha-completa'),{
    variantLabel:'Mandioca',variants:[{id:'cozida',name:'Mandioca cozida',cents:0},{id:'frita',name:'Mandioca frita',cents:0}]
  }),
  menuItem('batata-completa','Batata Frita Completa',4500,'Porções','Batata frita com cream cheese, cheddar e bacon.',webp('batata-frita-completa')),
  menuItem('mandioca-completa','Mandioca Palito Completa',4000,'Porções','Mandioca palito com cream cheese, cheddar e bacon.',webp('mandioca-palito-completa'),{menuName:'Mandioca Palito Completa'}),
  menuItem('bolinha-canastra','Bolinha de Queijo Canastra',5000,'Porções','Bolinha recheada com queijo Canastra.',null),
  menuItem('salaminho','Salaminho',4000,'Porções','Porção de salaminho.',webp('salaminho-araras'),{menuName:'Salaminho Araras'}),
  menuItem('croquete-costela','Croquete de Costela com Canastra',5270,'Porções','Croquete de costela recheado com queijo Canastra.',webp('croquete-costela-file-mingnon-e-carne-seca'),{menuName:'Croquete de Costela'}),
  menuItem('isca-frango','Isca de Frango',4000,'Porções','Iscas empanadas com molhos verde e rosé.',webp('file-de-tilapia-e-file-de-frango')),
  menuItem('isca-tilapia','Isca de Tilápia',8900,'Porções','Iscas de tilápia empanadas com molhos verde e rosé.',webp('file-de-tilapia-e-file-de-frango')),
  menuItem('picadinho-suino','Picadinho Suíno',7001,'Porções','Picadinho de lombo com mandioca temperada.',null,{pending:true,starting:true}),
  menuItem('mandioca-palito','Mandioca Palito',2501,'Porções','Mandioca palito frita.',webp('mandioca-palito-simples'),{pending:true,starting:true}),
  menuItem('batata-frita','Batata Frita',3501,'Porções','Batata com molhos verde e rosé.',webp('batata-frita-simples'),{pending:true,starting:true}),
  menuItem('picadinho-contra','Picadinho de Contra-filé',15901,'Porções','Contra-filé com mandioca cozida e temperada.',null,{pending:true,starting:true}),
  menuItem('picanha','Picanha do Araras',25000,'Seleção do bairro','Picanha na chapa com mandioca, fritas e anéis de cebola.',webp('picanha-do-araras'),{menuName:'Picanha do Araras',source:'pdv'}),
  menuItem('panceta-romeu','Panceta Romeu e Julieta',8000,'Seleção do bairro','Panceta crocante com molho de goiabada e mandioca.',webp('panceta-romeu-e-julieta-com-mandioca'),{
    menuName:'Panceta Romeu e Julieta',source:'pdv',variantLabel:'Preparo',
    variants:[
      {id:'mucarela',name:'Com muçarela maçaricada',cents:0},
      {id:'crocante',name:'Crocante sem muçarela',cents:0}
    ],
    addons:[
      {id:'goiabada-parte',name:'Goiabada à parte',cents:0,choice:'goiabada'},
      {id:'sem-goiabada',name:'Sem goiabada',cents:0,choice:'goiabada'}
    ]
  }),
  menuItem('bolinho','Bolinho 4 Queijos',5200,'Seleção do bairro','Bolinho crocante com recheio cremoso.',webp('bolinho-4-queijos'),{menuName:'Bolinho 4 Queijos',source:'pdv'}),
  menuItem('bolinho-arroz','Bolinho de Arroz com Canastra',3300,'Seleção do bairro','Bolinho de arroz recheado com queijo Canastra.',webp('bolinho-de-arroz-recheado-com-queijo-canastra'),{menuName:'Bolinho de Arroz',source:'pdv'}),
  menuItem('ceviche','Ceviche de Tilápia',5000,'Seleção do bairro','Ceviche de tilápia.',webp('ceviche-de-tilapia'),{menuName:'Ceviche de Tilápia',source:'pdv'}),
  menuItem('quibe','Quibe Recheado',3300,'Seleção do bairro','Quibe recheado com queijo Canastra.',webp('quibe-recheado-com-queijo-canastra'),{source:'pdv'}),
  menuItem('picanha-completa','Picanha Completa',21800,'Seleção do bairro','Picanha completa servida na chapa.',webp('picanha-completa'),{menuName:'Picanha Completa',source:'pdv'}),
  menuItem('picanha-simples','Picanha Simples',17000,'Seleção do bairro','Picanha simples servida na chapa.',webp('picanha-simples'),{menuName:'Picanha Simples',source:'pdv'}),
  menuItem('contra-completo','Contra-filé Completo',15600,'Seleção do bairro','Contra-filé na chapa com os acompanhamentos da versão completa.',webp('contra-file-completo'),{menuName:'Contra Filé Completo',source:'pdv'}),
  menuItem('contra-simples','Contra-filé Simples',10400,'Seleção do bairro','Contra-filé simples na chapa.',webp('contra-file-simples'),{menuName:'Contra Filé Simples',source:'pdv'}),
  ...[
    ['maracuja-com-morango','Maracujá com Morango',2000],
    ['maracuja','Maracujá · 500 ml',1600],
    ['morango','Morango · 500 ml',1600],
    ['acerola','Acerola · 500 ml',1600],
    ['amora','Amora · 500 ml',1600],
    ['frutas-vermelhas','Frutas Vermelhas',1600]
  ].map(([id,fruit,cents])=>menuItem('suco-'+id,'Suco de '+fruit,cents,'Bebidas','Suco natural.',
    webp('delivery-suco-'+id),{station:'balcao',category:'Sucos',detailImage:'assets/menu-acervo/delivery-suco-'+id+'-820.webp'})),
  ...menu['Sucos em lata'].map(({name,thumb,src,cents=700})=>{
    const flavor=name.replace('Del Valle ','');
    const key=flavor.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const id=key==='pessego'?'del-valle-pessego':'delivery-del-valle-'+key;
    return menuItem(id,name+' · '+(key==='uva'?'310':'290')+' ml',cents,'Bebidas','Suco em lata.',thumb,{
      station:'caixa',category:'Sucos em lata',detailImage:src
    });
  })
];

// Somente as bebidas com preço aprovado para os dois cardápios.
const drinks = ['Águas','Refrigerantes','Energéticos','Long Necks'].flatMap(group =>
  menu[group].filter(item=>item.thumb && Number.isInteger(item.cents)).map(item=>{
    const id = item.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
    const name = group==='Águas' && item.name.startsWith('Água mineral') ? item.name+' · 500 ml' : item.name;
    return menuItem('delivery-'+id,name,item.cents,'Bebidas',group,item.thumb,{
      category:group,station:'caixa',detailImage:item.src,source:'cardapio'
    });
  })
);

const pilotByName = new Map(pilotCatalog.map(item => [item.menuName || item.name, item]));
pilotByName.set('Mandioca Palito Simples', pilotCatalog.find(item => item.id === 'mandioca-palito'));
pilotByName.set('Batata Frita Simples', pilotCatalog.find(item => item.id === 'batata-frita'));
const included = new Set();
const canastra = [
  {id:'canastra-parte',name:'Molho Canastra à parte',cents:0,choice:'canastra'},
  {id:'sem-canastra',name:'Sem molho Canastra',cents:0,choice:'canastra'}
];
export const sauces = [
  {id:'molho-rose',name:'Molho rosé',cents:500,photo:'rose'},
  {id:'molho-verde',name:'Molho verde',cents:500,photo:'verde'},
  {id:'geleia-pimenta',name:'Geleia de pimenta',cents:750,photo:'pimenta'},
  {id:'canastra-pequeno',name:'Molho de queijo Canastra pequeno',cents:2500,choice:'canastra-extra',photo:'canastra'},
  {id:'canastra-extra',name:'Molho de queijo Canastra grande',cents:4000,choice:'canastra-extra',photo:'canastra'}
].map(sauce=>({...sauce,image:sauce.photo==='verde'?'assets/menu-acervo/molho-verde.png':'assets/menu-acervo/molhos.png'}));
const noOnion = {id:'sem-cebola',name:'Sem cebola',cents:0};
const customizations = {
  linguica:[...canastra,noOnion,{id:'sem-tomate',name:'Sem tomate-cereja',cents:0},{id:'sem-pimenta',name:'Sem pimenta biquinho',cents:0}],
  picanha:[{id:'sem-aneis',name:'Sem anéis de cebola',cents:0}],
  premium:[...canastra,noOnion,{id:'sem-bacon',name:'Sem bacon',cents:0}],
  'picanha-completa':canastra,
  'porcao-fraldinha-completa':canastra,
  'porcao-contrafile-completo':canastra,
  'porcao-lombo-suino-completo':canastra,
  'contra-carte-completo':canastra,
  'lombo-carte-completo':canastra,
  'porcao-batata-frita-com-bacon':[{id:'sem-bacon',name:'Sem bacon',cents:0}],
  'porcao-mandioca-palito-com-bacon':[{id:'sem-bacon',name:'Sem bacon',cents:0}],
  'batata-completa':[{id:'sem-bacon',name:'Sem bacon',cents:0},{id:'sem-cheddar',name:'Sem cheddar',cents:0}],
  'mandioca-completa':[{id:'sem-bacon',name:'Sem bacon',cents:0},{id:'sem-cheddar',name:'Sem cheddar',cents:0}]
};
// Preços do delivery em centavos, independentes do salão.
const portionPrices = {
  'porcao-fraldinha-simples':15490, 'porcao-contrafile-completo':15590,
  'porcao-contrafile-simples':11990, 'porcao-lombo-suino-completo':9990, 'porcao-lombo-suino-simples':6990,
  'porcao-saladinha-canastra':3490, 'croquete-costela':4990,
  'porcao-croquete-de-carne-seca':4990, 'porcao-croquete-de-file-mignon':5490,
  'porcao-file-de-frango':3990, 'porcao-file-de-tilapia':7490,
  'porcao-traira-desossada':23990, 'porcao-bombom-de-camarao':5490,
  'porcao-jilozinho-do-araras':1490, 'porcao-couvinha-do-araras':1490,
  'porcao-ceviche-de-salmao':5990, ceviche:4990, 'porcao-frios-araras':8990,
  'porcao-mandioca-cozida':1490, 'porcao-fraldinha-completa':18990,
  'batata-completa':4490, 'porcao-batata-frita-com-bacon':3890, 'batata-frita':2990,
  'mandioca-completa':3990, 'porcao-mandioca-palito-com-bacon':3490, 'mandioca-palito':2490,
  'porcao-aneis-de-cebola':2490, 'porcao-batata-frita-kids':4990
};
const portions = cardapio.catalog.map(dish => {
  const {name, category} = dish;
  const priced = pilotByName.get(name);
  if (priced) included.add(priced.id);
  const id = 'porcao-' + name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return {
    ...(priced || menuItem(id, name, null, 'Porções', dish.story, dish.thumb, {pending:true,stock:0,source:'cardapio'})),
    displayName: name === 'Bolinho 4 Queijos' ? 'Bolinho Quatro Queijos' : name,
    group: 'Porções',
    category,
    image: dish.thumb,
    detailImage: dish.src,
    ...(dish.alternate && {alternateImage:dish.alternate.src})
  };
});

export const deliveryCatalog = [
  ...portions,
  ...pilotCatalog.filter(item => !included.has(item.id) && !['Porções','Seleção do bairro'].includes(item.group)),
  ...drinks
].map(item=>{
  if(item.group==='Bebidas')return item;
  const price=portionPrices[item.id];
  if(price)item={...item,cents:price,pending:false,starting:false,stock:item.stock||20};
  else if(item.group!=='Parmegianas'&&item.cents&&item.cents%100===0)item={...item,cents:item.cents-10};
  if(item.pending)return item;
  return {...item,addons:[...(customizations[item.id]||item.addons),...sauces]};
});

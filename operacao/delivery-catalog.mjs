import cardapio from '../cardapio-araras.js';

// Referências do iFood e do PDV para o piloto, sem vigência comercial.
const webp = name => 'assets/menu-acervo/'+name+'-360.webp';
const { menu } = cardapio;

function menuItem(id,name,cents,group,note,image,extra={}) {
  return {id,name,cents,group,note,image,station:'cozinha',stock:20,variants:[],addons:[],source:'ifood',...extra};
}

const pilotCatalog = [
  menuItem('parme-tilapia','Parmegiana de Filé de Tilápia',2600,'Parmegianas','Filé empanado com molho, queijo gratinado, arroz e batata frita.',null,{
    source:'pdv',variantRequired:true,variantLabel:'Tamanho',
    variants:[{id:'p',name:'Pequena',cents:0},{id:'m',name:'Média',cents:400},{id:'g',name:'Grande',cents:1000}]
  }),
  menuItem('parme-frango','Parmegiana de Filé de Frango',2601,'Parmegianas','Filé de frango com queijo gratinado, arroz e batata frita.',null,{pending:true,starting:true}),
  menuItem('parme-mignon','Parmegiana de Filé Mignon',2601,'Parmegianas','Filé mignon com queijo gratinado, arroz e batata frita.',null,{pending:true,starting:true}),
  menuItem('parme-alcatra','Parmegiana de Alcatra',2601,'Parmegianas','Filé de alcatra à parmegiana.',null,{pending:true,starting:true}),
  menuItem('premium','Picanha Família Premium',49600,'Pratos','Picanha grelhada com molho Canastra, mandioca, batata com cheddar e bacon e anéis de cebola.',null),
  menuItem('tilapia-espalmada-3','Tilápia espalmada à la carte',17900,'Pratos','Tilápia inteira e crocante com batata, palmito, tomate e cebola. Para 3 pessoas.',null),
  menuItem('contra-carte','Contra-filé à la carte',15001,'Pratos','Contra-filé com arroz gratinado, tropeiro, batata e salada.',null,{pending:true,starting:true}),
  menuItem('contra-carte-completo','Contra-filé à la carte completo',25800,'Pratos','Contra-filé com arroz gratinado, tropeiro, fritas, salada e molho Canastra.',null),
  menuItem('lombo-carte','Lombo suíno à la carte',13801,'Pratos','Lombo suíno com arroz gratinado, tropeiro, batata e salada.',null,{pending:true,starting:true}),
  menuItem('lombo-carte-completo','Lombo suíno à la carte completo',18800,'Pratos','Lombo suíno com acompanhamentos e molho Canastra.',null),
  menuItem('peixe-carte','Peixe à la carte',13000,'Pratos','Filé de tilápia dourado com arroz gratinado, tropeiro e salada.',null),
  menuItem('frango-carte','Isca de frango à la carte',8300,'Pratos','Filé de frango dourado com arroz gratinado, tropeiro e salada.',null),
  menuItem('linguica','Linguiça Mineira',6100,'Porções','Linguiça ao creme de queijo Canastra, com tomate-cereja e pimenta biquinho.',webp('linguica-mineira'),{menuName:'Linguiça Mineira'}),
  menuItem('batata-completa','Batata Frita Completa',4500,'Porções','Batata frita com cream cheese, cheddar e bacon.',webp('batata-frita-completa')),
  menuItem('mandioca-completa','Mandioca Palito Completa',4000,'Porções','Mandioca palito com cream cheese, cheddar e bacon.',webp('mandioca-palito-completa'),{menuName:'Mandioca Palito Completa'}),
  menuItem('bolinha-canastra','Bolinha de Queijo Canastra',5000,'Porções','Bolinha recheada com queijo Canastra.',null),
  menuItem('salaminho','Salaminho',4000,'Porções','Porção de salaminho.',webp('salaminho-araras'),{menuName:'Salaminho Araras'}),
  menuItem('croquete-costela','Croquete de Costela com Canastra',5270,'Porções','Croquete de costela recheado com queijo Canastra.',webp('croquete-costela-file-mingnon-e-carne-seca'),{menuName:'Croquete de Costela'}),
  menuItem('isca-frango','Isca de Frango',4000,'Porções','Iscas empanadas com molhos de alho e rosé.',webp('file-de-tilapia-e-file-de-frango')),
  menuItem('isca-tilapia','Isca de Tilápia',8900,'Porções','Iscas de tilápia empanadas com molhos de alho e rosé.',webp('file-de-tilapia-e-file-de-frango')),
  menuItem('picadinho-suino','Picadinho Suíno',7001,'Porções','Picadinho de lombo com mandioca temperada.',null,{pending:true,starting:true}),
  menuItem('mandioca-palito','Mandioca Palito',2501,'Porções','Mandioca palito frita.',webp('mandioca-palito-simples'),{pending:true,starting:true}),
  menuItem('batata-frita','Batata Frita',3501,'Porções','Batata com molhos de alho e rosé.',webp('batata-frita-simples'),{pending:true,starting:true}),
  menuItem('panceta-crocante','Panceta Suína Crocante',4501,'Porções','Panceta com mandioca temperada e molho de goiabada.',null,{pending:true,starting:true}),
  menuItem('picadinho-contra','Picadinho de Contra-filé',15901,'Porções','Contra-filé com mandioca cozida e temperada.',null,{pending:true,starting:true}),
  menuItem('picanha','Picanha do Araras',25000,'Seleção do bairro','Picanha na chapa com mandioca, fritas e anéis de cebola.',webp('picanha-do-araras'),{menuName:'Picanha do Araras',source:'pdv'}),
  menuItem('panceta-romeu','Panceta Romeu e Julieta',8000,'Seleção do bairro','Panceta com muçarela, goiabada e mandioca.',webp('panceta-romeu-e-julieta-com-mandioca'),{menuName:'Panceta Romeu e Julieta',source:'pdv'}),
  menuItem('bolinho','Bolinho 4 Queijos',5200,'Seleção do bairro','Bolinho crocante com recheio cremoso.',webp('bolinho-4-queijos'),{menuName:'Bolinho 4 Queijos',source:'pdv'}),
  menuItem('bolinho-arroz','Bolinho de Arroz com Canastra',3300,'Seleção do bairro','Bolinho de arroz recheado com queijo Canastra.',webp('bolinho-de-arroz-recheado-com-queijo-canastra'),{menuName:'Bolinho de Arroz',source:'pdv'}),
  menuItem('ceviche','Ceviche de Tilápia',5000,'Seleção do bairro','Ceviche de tilápia.',webp('ceviche-de-tilapia'),{menuName:'Ceviche de Tilápia',source:'pdv'}),
  menuItem('quibe','Quibe Recheado',3300,'Seleção do bairro','Quibe recheado com queijo Canastra.',webp('quibe-recheado-com-queijo-canastra'),{source:'pdv'}),
  menuItem('picanha-completa','Picanha Completa',21800,'Seleção do bairro','Picanha completa servida na chapa.',webp('picanha-completa'),{menuName:'Picanha Completa',source:'pdv'}),
  menuItem('picanha-simples','Picanha Simples',17000,'Seleção do bairro','Picanha simples servida na chapa.',webp('picanha-simples'),{menuName:'Picanha Simples',source:'pdv'}),
  menuItem('contra-completo','Contra-filé Completo',15600,'Seleção do bairro','Contra-filé na chapa com os acompanhamentos da versão completa.',webp('contra-file-completo'),{menuName:'Contra Filé Completo',source:'pdv'}),
  menuItem('contra-simples','Contra-filé Simples',10400,'Seleção do bairro','Contra-filé simples na chapa.',webp('contra-file-simples'),{menuName:'Contra Filé Simples',source:'pdv'}),
  ...[
    ['maracuja','Maracujá'],
    ['morango','Morango'],
    ['acerola','Acerola'],
    ['amora','Amora']
  ].map(([id,fruit])=>menuItem('suco-'+id,'Suco de '+fruit+' · 500 ml',1600,'Bebidas','Suco natural.',
    webp('delivery-suco-'+id),{station:'balcao',category:'Sucos',detailImage:'assets/menu-acervo/delivery-suco-'+id+'-820.webp'})),
  menuItem('del-valle-pessego','Del Valle Pêssego · 290 ml',700,'Bebidas','Suco de pêssego em lata.',
    menu['Sucos em lata'].find(item=>item.name==='Del Valle Pêssego').thumb,{station:'caixa',category:'Sucos em lata'})
];

// A carta do salão fornece as fotos. O preço de entrega precisa de aprovação própria.
const pendingDrink = (id, name, category, image, station='caixa') =>
  menuItem(id,name,null,'Bebidas',category,image,{category,station,pending:true,stock:0,source:'cardapio'});
const drinks = [
  pendingDrink('suco-maracuja-com-morango','Suco de Maracujá com Morango','Sucos',webp('delivery-suco-maracuja-com-morango'),'balcao'),
  pendingDrink('suco-frutas-vermelhas','Suco de Frutas Vermelhas','Sucos',webp('delivery-suco-frutas-vermelhas'),'balcao'),
  pendingDrink('agua-de-coco','Água de coco','Águas',null),
  ...['Águas','Refrigerantes','Sucos em lata','Energéticos','Cervejas 600 ml','Long Necks','Doses'].flatMap(group =>
    menu[group].filter(item=>item.thumb && item.name!=='Del Valle Pêssego').map(item=>{
      const id = item.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
      const category = group==='Doses' && !['Cîroc','Tequila José Cuervo','Campari Lindolandia'].includes(item.name) ? 'Uísques' : group;
      const name = group==='Águas' && item.name.startsWith('Água mineral') ? item.name+' · 500 ml' : item.name;
      return pendingDrink('delivery-'+id,name,category,item.thumb,group==='Doses'?'balcao':'caixa');
    })
  )
];

const pilotByName = new Map(pilotCatalog.map(item => [item.menuName || item.name, item]));
pilotByName.set('Mandioca Palito Simples', pilotCatalog.find(item => item.id === 'mandioca-palito'));
pilotByName.set('Batata Frita Simples', pilotCatalog.find(item => item.id === 'batata-frita'));
const dishes = new Map(cardapio.catalog.map(dish => [dish.name, dish]));
const orderedNames = new Set([...cardapio.foods, ...dishes.keys()]);
const included = new Set();
const portions = Array.from(orderedNames, name => {
  const dish = dishes.get(name);
  const priced = pilotByName.get(name);
  if (priced) included.add(priced.id);
  const id = 'porcao-' + name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return {
    ...(priced || menuItem(id, name, null, 'Porções', dish.story, dish.thumb, {pending:true,stock:0,source:'cardapio'})),
    displayName: name === 'Bolinho 4 Queijos' ? 'Bolinho Quatro Queijos' : name,
    group: 'Porções',
    image: dish.thumb
  };
});

export const deliveryCatalog = [
  ...portions,
  ...pilotCatalog.filter(item => !included.has(item.id) && !['Porções','Seleção do bairro'].includes(item.group)),
  ...drinks
];

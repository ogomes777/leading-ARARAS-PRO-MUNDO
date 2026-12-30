// Dados sintéticos para validar o fluxo. O cardápio editorial continua separado.
export const catalog = [
  {
    id: 'linguica', menuName: 'Linguiça Mineira', name: 'Linguiça mineira',
    note: 'Uma clássica porção da casa.', cents: 3990, stock: 24, station:'cozinha',
    variants: [{id:'tradicional', name:'Tradicional', cents:0}, {id:'sem-molho', name:'Sem molho', cents:0}],
    addons: [{id:'molho-extra', name:'Molho extra de teste', cents:500}]
  },
  {
    id: 'traira', menuName: 'Traíra Desossada', name: 'Traíra desossada',
    note: 'Para compartilhar na mesa.', cents: 6990, stock: 15, station:'cozinha',
    variants: [{id:'tradicional', name:'Tradicional', cents:0}, {id:'maior', name:'Versão maior de teste', cents:1500}],
    addons: []
  },
  {
    id: 'bolinho', menuName: 'Bolinho 4 Queijos', name: 'Bolinho quatro queijos',
    note: 'Crocante por fora, cremoso por dentro.', cents: 3590, stock: 30, station:'cozinha',
    variants: [], addons: []
  }
];

export const roomCatalog = [
  ...catalog,
  {id:'picanha', name:'Picanha do Araras', cents:10990, stock:18, station:'cozinha', variants:[], addons:[]},
  {id:'lion', name:'Lion de Maracujá', cents:2490, stock:30, station:'balcao', variants:[], addons:[]},
  {id:'cerveja', name:'Cerveja 600 ml', cents:1490, stock:60, station:'caixa', variants:[], addons:[]}
];

export const pickupMinutes = [20, 30];
export const zones = {
  'zona-a': {name:'Zona de Teste A', cep:'00000001', street:'Rua de Teste A', cents:800, minutes:[35, 50]},
  'zona-b': {name:'Zona de Teste B', cep:'00000002', street:'Rua de Teste B', cents:1200, minutes:[45, 65]}
};

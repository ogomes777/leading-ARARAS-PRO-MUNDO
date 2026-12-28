export const eventCategories = [
  ['all', 'Toda a agenda'], ['month', 'Eventos do mês'], ['live', 'Shows ao vivo'],
  ['business', 'Negócios'], ['tasting', 'Degustação'], ['seasonal', 'Datas especiais']
];

export const agendaAraras = [
  {
    id: 'ninho', title: 'Ninho', dateLabel: 'Data em definição', categories: ['business', 'tasting'],
    image: 'assets/galeria-inicio/foto-08-detalhe.avif',
    description: 'Encontro de empreendedores em Araxá, com novas conexões e uma degustação da cozinha do Araras.',
    details: 'Vamos apresentar o projeto do Araras a marcas interessadas em patrocinar a casa. Sua marca pode aparecer nas TVs do bar, no site e na experiência web, nos cardápios e nas capas de cerveja.'
  },
  {
    id: 'carnaval-2027', title: 'Carnaval Araras', at: '2027-02-06T18:00:00-03:00',
    dateLabel: '6 a 9 de fevereiro · datas propostas', categories: ['live', 'seasonal'],
    image: 'assets/galeria-inicio/foto-01-detalhe.avif',
    description: 'Música, drinks da casa e mesa de amigos no nosso Carnaval.',
    cents: 3500, capacity: 24
  },
  ...[
    ['marco-mulheres', 'Março no Araras', '2027-03-08', '8 de março', 'Encontro e música em torno do Dia Internacional da Mulher.', ['live']],
    ['pascoa', 'Páscoa à mesa', '2027-03-28', '28 de março', 'Uma mesa para reunir a família no domingo de Páscoa.', ['tasting']],
    ['maes', 'Dia das Mães no Araras', '2027-05-09', '9 de maio', 'Um almoço para reunir a família.', []],
    ['namorados', 'Noite dos Namorados', '2027-06-12', '12 de junho', 'Jantar a dois, carta de vinhos e harmonizações da casa.', ['tasting']],
    ['arraia', 'Arraiá do Araras', '2027-06-24', 'Junho', 'Música ao vivo e sabores de festa junina.', ['live']],
    ['pais', 'Dia dos Pais no Araras', '2027-08-08', '8 de agosto', 'Porções para compartilhar em família.', []],
    ['criancas', 'Dia das Crianças', '2027-10-12', '12 de outubro', 'Encontro em família com drinks sem álcool e espaço para os pequenos.', []],
    ['natal', 'Natal no Araras', '2027-12-25', 'Dezembro', 'Encontros de fim de ano e confraternizações.', []],
    ['reveillon', 'Virada do Araras', '2027-12-31', '31 de dezembro', 'Uma noite de música e brindes para receber o ano novo.', ['live']]
  ].map(([id, title, day, dateLabel, description, categories]) => ({
    id, title, at: day + 'T18:00:00-03:00', dateLabel: dateLabel + ' · em planejamento',
    description, categories: ['seasonal', ...categories]
  }))
];

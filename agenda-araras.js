export const eventCategories = [
  ['all', 'Toda a agenda'], ['month', 'Eventos do mês'], ['live', 'Shows ao vivo'],
  ['business', 'Negócios'], ['tasting', 'Degustação'], ['seasonal', 'Datas especiais']
];

export const agendaAraras = [
  {
    id: 'ninho', title: 'Ninho', dateLabel: 'Data em definição', categories: ['business', 'tasting'],
    image: 'assets/galeria-inicio/foto-08-detalhe.avif',
    description: 'Encontro de vendedores em Aracaju para trocar experiências, fazer conexões e provar a cozinha do Araras.'
  },
  {
    id: 'carnaval-2027', title: 'Carnaval Araras', at: '2027-02-06T18:00:00-03:00',
    dateLabel: 'Fevereiro de 2027', categories: ['live', 'seasonal'],
    image: 'assets/galeria-inicio/foto-01-detalhe.avif'
  },
  ...[
    ['marco-mulheres', 'Março no Araras', '2027-03-08', '8 de março', ['live']],
    ['pascoa', 'Páscoa à mesa', '2027-03-28', '28 de março', ['tasting']],
    ['maes', 'Dia das Mães no Araras', '2027-05-09', '9 de maio', []],
    ['namorados', 'Noite dos Namorados', '2027-06-12', '12 de junho', ['tasting']],
    ['arraia', 'Arraiá do Araras', '2027-06-24', 'Junho', ['live']],
    ['pais', 'Dia dos Pais no Araras', '2027-08-08', '8 de agosto', []],
    ['criancas', 'Dia das Crianças', '2027-10-12', '12 de outubro', []],
    ['natal', 'Natal no Araras', '2027-12-25', 'Dezembro', []],
    ['reveillon', 'Virada do Araras', '2027-12-31', '31 de dezembro', ['live']]
  ].map(([id, title, day, dateLabel, categories]) => ({
    id, title, at: day + 'T18:00:00-03:00', dateLabel,
    categories: ['seasonal', ...categories]
  }))
];

export const reservationZones = [
  {
    id: 'salao', name: 'Salão', caption: 'Mesas junto à parede e à janela', view: '04',
    alt: 'Madeira e mural no interior do Araras', box: [0, 0, 37, 100],
    tables: [
      ['S1', 4, 18, 21], ['S2', 4, 18, 37], ['S3', 4, 18, 53],
      ['S4', 4, 18, 69], ['S5', 4, 18, 85], ['J1', 4, 48, 85, 'round'],
      ['S6', 4, 76, 29], ['S7', 4, 76, 49], ['S8', 4, 76, 69]
    ]
  },
  {
    id: 'parreiras', name: 'Perto do balcão', caption: 'Salão e balcão de drinks', view: '08',
    alt: 'Vegetação iluminada na decoração do Araras', box: [37, 0, 29, 100],
    tables: [
      ['B1', 6, 30, 25, 'round'], ['B2', 4, 70, 41, 'round'],
      ['B3', 4, 57, 59], ['B4', 4, 57, 74], ['B5', 4, 57, 89]
    ]
  },
  {
    id: 'entrada', name: 'Tetos retráteis', caption: 'Da entrada até o fundo da casa', view: '01',
    alt: 'Fachada iluminada do Araras', box: [66, 0, 34, 100],
    tables: [
      ['T3', 6, 34, 22], ['T2', 4, 34, 36], ['T1', 4, 34, 50],
      ['T4', 20, 34, 76], ['E1', 4, 80, 87], ['E2', 4, 80, 73],
      ['E3', 4, 80, 59], ['E4', 4, 80, 45], ['E5', 4, 80, 31]
    ]
  }
];

export const reservationTimes = Array.from({ length: 11 }, (_, index) => {
  const hour = 17 + Math.floor(index / 2);
  return hour + (index % 2 ? ':30' : ':00');
});

export const reservationDaysAhead = 60;

export function localDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const f = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return f.year + '-' + f.month + '-' + f.day;
}

export function lastReservationDate(now = new Date()) {
  const last = new Date(localDate(now) + 'T12:00:00Z');
  last.setUTCDate(last.getUTCDate() + reservationDaysAhead);
  return localDate(last);
}

import { randomBytes } from 'node:crypto';
import { lastReservationDate, reservationTimes, reservationZones } from '../mapa-reservas.js';
import { agendaAraras } from '../agenda-araras.js';
import qrcode from './vendor/qrcode-generator.cjs';

const tables = new Map(reservationZones.flatMap(zone =>
  zone.tables.map(([id, seats]) => [id, { id, seats, zone: zone.name }])
));
const twoHours = 120 * 60 * 1000;

export function visits({ db, transaction, fail, keyFrom, sign, events=agendaAraras }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pilot_reservations (
      id TEXT PRIMARY KEY, idem TEXT UNIQUE NOT NULL, signature TEXT NOT NULL,
      table_id TEXT NOT NULL, starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL,
      receipt TEXT NOT NULL CHECK (json_valid(receipt)), contact TEXT NOT NULL CHECK (json_valid(contact))
    );
    CREATE INDEX IF NOT EXISTS pilot_reservations_by_table
      ON pilot_reservations (table_id, starts_at, ends_at);
    CREATE TABLE IF NOT EXISTS reservation_events (
      id INTEGER PRIMARY KEY, reservation TEXT REFERENCES pilot_reservations(id),
      status TEXT NOT NULL, actor TEXT NOT NULL, changed_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reservation_events_by_id ON reservation_events(reservation,id);
    CREATE TABLE IF NOT EXISTS event_alerts (
      event_id TEXT NOT NULL, email TEXT NOT NULL, requested_at TEXT NOT NULL,
      PRIMARY KEY (event_id,email)
    );
    CREATE TABLE IF NOT EXISTS pilot_tickets (
      id TEXT PRIMARY KEY, idem TEXT UNIQUE NOT NULL, signature TEXT NOT NULL,
      event_id TEXT NOT NULL, quantity INTEGER NOT NULL CHECK (quantity > 0),
      receipt TEXT NOT NULL CHECK (json_valid(receipt))
    );
    CREATE INDEX IF NOT EXISTS pilot_tickets_by_event ON pilot_tickets (event_id);
    CREATE TABLE IF NOT EXISTS pilot_admissions (
      token TEXT PRIMARY KEY, ticket_id TEXT NOT NULL, position INTEGER NOT NULL
    );
  `);

  const overlaps = db.prepare(`SELECT table_id FROM pilot_reservations WHERE starts_at < ? AND ends_at > ?
    AND NOT EXISTS (SELECT 1 FROM reservation_events WHERE reservation=pilot_reservations.id AND status='cancelada')`);
  const reservations=db.prepare(`SELECT receipt,contact,
    COALESCE((SELECT status FROM reservation_events WHERE reservation=pilot_reservations.id ORDER BY id DESC LIMIT 1),'reservada') AS status
    FROM pilot_reservations WHERE starts_at>=? ORDER BY starts_at,table_id`);
  const lastStatus=db.prepare('SELECT status FROM reservation_events WHERE reservation=? ORDER BY id DESC LIMIT 1');
  const existingReservation = db.prepare('SELECT signature, receipt FROM pilot_reservations WHERE idem = ?');
  const existingTicket = db.prepare('SELECT signature, receipt FROM pilot_tickets WHERE idem = ?');
  const saveReservation = db.prepare('INSERT INTO pilot_reservations VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const saveTicket = db.prepare('INSERT INTO pilot_tickets VALUES (?, ?, ?, ?, ?, ?)');
  const sold = db.prepare(`SELECT COALESCE(SUM(quantity), 0) AS units FROM pilot_tickets WHERE event_id = ?
    AND (json_extract(receipt, '$.paymentStatus') <> 'aguardando_pix' OR json_extract(receipt, '$.expiresAt') > ?)`);
  const updateTicket = db.prepare('UPDATE pilot_tickets SET receipt = ? WHERE idem = ?');
  const addAdmission = db.prepare('INSERT INTO pilot_admissions VALUES (?, ?, ?)');
  const findAdmission = db.prepare(`SELECT receipt, position FROM pilot_admissions
    JOIN pilot_tickets ON ticket_id = pilot_tickets.id WHERE token = ?`);

  function replay(query, key, signature) {
    const existing = query.get(key);
    if (!existing) return null;
    if (existing.signature !== signature) throw fail(409, 'O código deste envio já foi usado com outra escolha.');
    return [200, JSON.parse(existing.receipt)];
  }

  function slot({ date, time, guests }, now) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !reservationTimes.includes(time) || !Number.isInteger(guests) || guests < 1 || guests > 20) {
      throw fail(400, 'Escolha uma data, um horário disponível e um grupo de até 20 pessoas.');
    }
    const start = Date.parse(date + 'T' + time + ':00-03:00');
    if (!Number.isFinite(start) || new Date(date + 'T12:00:00Z').toISOString().slice(0, 10) !== date) {
      throw fail(400, 'Escolha uma data válida.');
    }
    if (start <= now || date > lastReservationDate(new Date(now))) {
      throw fail(422, 'Escolha um horário futuro dentro dos próximos 60 dias.');
    }
    return [start, start + twoHours];
  }

  function occupied(start, end) {
    return new Set(overlaps.all(end, start).map(row => row.table_id));
  }

  return {
    list(){
      return reservations.all(Date.now()-90*86400000).map(row=>({
        ...JSON.parse(row.receipt),...JSON.parse(row.contact),status:row.status
      }));
    },
    change({id,status},actor){
      if(typeof id!=='string'||!db.prepare('SELECT 1 FROM pilot_reservations WHERE id=?').get(id))throw fail(404,'Reserva não encontrada.');
      const previous=lastStatus.get(id)?.status||'reservada';
      if(previous===status)return {id,status};
      const permitted={reservada:['confirmada','chegou','cancelada','faltou'],confirmada:['chegou','cancelada','faltou'],chegou:['encerrada']};
      if(!permitted[previous]?.includes(status))throw fail(409,'Confira o estado atual da reserva.');
      db.prepare('INSERT INTO reservation_events(reservation,status,actor,changed_at) VALUES (?,?,?,?)').run(id,status,actor,new Date().toISOString());
      return {id,status};
    },
    availability(input) {
      const taken = occupied(...slot(input, Date.now()));
      return { available: Array.from(tables.values())
        .filter(table => table.seats >= input.guests && !taken.has(table.id)).map(table => table.id) };
    },
    reserve(input) {
      const key = keyFrom(input.key);
      const { date, time, guests, tableId } = input;
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      const phone = typeof input.phone === 'string' ? input.phone.replace(/[ ()-]/g, '') : '';
      if (name.length < 2 || name.length > 70 || !/^\d{10,11}$/.test(phone)) {
        throw fail(400, 'Informe um nome e um telefone de teste com DDD.');
      }
      const signature = sign([date, time, guests, tableId, name, phone]);
      return transaction(() => {
        const saved = replay(existingReservation, key, signature);
        if (saved) return saved;
        const [start, end] = slot(input, Date.now());
        const table = tables.get(tableId);
        if (!table || table.seats < guests) throw fail(400, 'Escolha uma mesa que comporte o grupo.');
        if (occupied(start, end).has(tableId)) throw fail(409, 'Essa mesa acabou de ser reservada. Escolha outra.');
        const id = 'RES-' + randomBytes(6).toString('hex').toUpperCase();
        const receipt = { id, date, time, guests, table, status: 'reserva_teste' };
        saveReservation.run(id, key, signature, tableId, start, end, JSON.stringify(receipt), JSON.stringify({ name, phone }));
        return [201, receipt];
      });
    },
    agenda() {
      const now = Date.now();
      return { demo: true, events: events.filter(event => !event.at || Date.parse(event.at) > now).map(({ capacity, ...event }) => ({
        ...event, available: capacity ? capacity - sold.get(event.id, now).units : null
      })) };
    },
    requestAlert(input) {
      const {eventId,email}=input||{};
      const event=events.find(item=>item.id===eventId && (!item.at || Date.parse(item.at)>Date.now()));
      if(!event)throw fail(404,'Evento indisponível.');
      if(typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw fail(400,'Informe um e-mail válido.');
      db.prepare('INSERT OR IGNORE INTO event_alerts VALUES (?,?,?)').run(eventId,email.toLowerCase(),new Date().toISOString());
      return {message:'Pedido de aviso registrado. O envio por e-mail ainda está em preparação.'};
    },
    bookTickets(input) {
      const key = keyFrom(input.key);
      const { eventId, quantity, expectedCents } = input;
      const signature = sign([eventId, quantity, expectedCents]);
      return transaction(() => {
        const saved = replay(existingTicket, key, signature);
        if (saved) {
          const receipt = saved[1];
          if (receipt.paymentStatus === 'aguardando_pix' && receipt.expiresAt <= Date.now()) throw fail(410, 'O Pix de teste expirou.');
          return saved;
        }
        const event = events.find(item => item.id === eventId && item.capacity && Date.parse(item.at) > Date.now());
        if (!event) throw fail(404, 'Esse evento já saiu da agenda.');
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 6) throw fail(400, 'Escolha de 1 a 6 ingressos.');
        if (event.cents !== expectedCents) throw fail(409, 'O valor do ingresso mudou. Confira a agenda novamente.');
        if (quantity > event.capacity - sold.get(event.id, Date.now()).units) throw fail(409, 'A quantidade solicitada não está mais disponível.');
        const id = 'EVT-' + randomBytes(6).toString('hex').toUpperCase();
        const receipt = { id, title: event.title, at: event.at, quantity, total: quantity * event.cents,
          paymentStatus: 'aguardando_pix', expiresAt: Date.now() + 15 * 60 * 1000, pixCode: 'PIX-TESTE-' + id };
        saveTicket.run(id, key, signature, eventId, quantity, JSON.stringify(receipt));
        return [201, receipt];
      });
    },
    simulatePix(input) {
      const key = keyFrom(input.key);
      return transaction(() => {
        const saved = existingTicket.get(key);
        if (!saved) throw fail(404, 'Compra de teste não localizada.');
        const receipt = JSON.parse(saved.receipt);
        if (receipt.paymentStatus === 'pix_simulado') return receipt;
        if (receipt.paymentStatus !== 'aguardando_pix' || receipt.expiresAt <= Date.now()) throw fail(410, 'O Pix de teste expirou.');
        receipt.admissions = Array.from({ length: receipt.quantity }, (_, index) => {
          const token = randomBytes(16).toString('hex');
          addAdmission.run(token, receipt.id, index + 1);
          return token;
        });
        receipt.paymentStatus = 'pix_simulado';
        updateTicket.run(JSON.stringify(receipt), key);
        return receipt;
      });
    },
    admission(token) {
      const row = findAdmission.get(token);
      if (!row) throw fail(404, 'Ingresso não localizado.');
      const { title, at, quantity } = JSON.parse(row.receipt);
      return { title, at, quantity, position: row.position };
    },
    qr(token, origin) {
      this.admission(token);
      const code = qrcode(0, 'M');
      code.addData(origin + '/ingresso.html?codigo=' + token);
      code.make();
      return code.createSvgTag({ cellSize: 5, margin: 20, scalable: true });
    }
  };
}

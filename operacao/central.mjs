import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

// Uma pasta de dados por casa. Sem configuração, mantém o piloto original.
export function houseConfig(directory, delivery, room, legacy) {
  const file = join(directory, 'central.json');
  const config = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const house = {name:config.name || 'Araras', city:config.city || 'Araxá', custom:!!config.products};
  const drinks = delivery.filter(item => ['Águas','Refrigerantes'].includes(item.category));
  const products = config.products?.map(item => {
    if (!/^[a-z0-9-]+$/.test(item.id) || !item.name || !Number.isSafeInteger(item.cents) ||
        item.cents <= 0 || !Number.isSafeInteger(item.stock) || item.stock < 0) {
      throw Error('Confira SKU, nome, preço em centavos e estoque em central.json.');
    }
    return {group:'Porções', station:'cozinha', variants:[], addons:[], ...item};
  });
  const menu = products ? [...products, ...drinks] : delivery;
  if (new Set(menu.map(item => item.id)).size !== menu.length) throw Error('SKU repetido no catálogo.');
  return {
    house, delivery:menu, room:products ? menu : room, legacy:products ? menu : legacy,
    photos:config.ingredientPhotos || {}, recipes:config.recipes || {}
  };
}

// Sugestões de montagem baseadas nos itens do cardápio. A cozinha revisa a ficha.
const araras = {
  'porcao-traira-desossada':['Traíra','Batata','Palmito','Tomate','Cebola roxa'],
  traira:['Traíra','Batata','Palmito','Tomate','Cebola roxa'],
  picanha:['Picanha','Mandioca','Batata','Cebola'],
  linguica:['Linguiça','Queijo Canastra','Tomate-cereja','Pimenta biquinho','Cebola roxa'],
  'panceta-romeu':['Panceta','Muçarela','Goiabada','Mandioca'],
  'porcao-fraldinha-simples':['Fraldinha','Mandioca'],
  'porcao-contrafile-completo':['Contrafilé','Mandioca','Queijo Canastra'],
  'porcao-contrafile-simples':['Contrafilé','Mandioca'],
  'porcao-lombo-suino-completo':['Lombo suíno','Mandioca','Queijo Canastra'],
  'porcao-lombo-suino-simples':['Lombo suíno','Mandioca'],
  'porcao-fraldinha-completa':['Fraldinha','Mandioca','Queijo Canastra'],
  bolinho:['Massa','Mistura de quatro queijos'],
  'porcao-bombom-de-camarao':['Camarão'],
  'bolinho-arroz':['Arroz','Queijo Canastra'],
  'croquete-costela':['Costela','Queijo Canastra'],
  'batata-completa':['Batata','Cream cheese','Cheddar','Bacon'],
  'mandioca-completa':['Mandioca','Cream cheese','Cheddar','Bacon'],
  'parme-tilapia':['Tilápia','Molho','Queijo','Arroz','Batata'],
  'parme-frango':['Frango','Molho','Queijo','Arroz','Batata'],
  'parme-mignon':['Filé mignon','Molho','Queijo','Arroz','Batata'],
  'parme-alcatra':['Alcatra','Molho','Queijo','Arroz','Batata'],
  premium:['Picanha','Queijo Canastra','Mandioca','Batata','Cheddar','Bacon','Cebola','Arroz','Tropeiro','Salada'],
  'contra-carte':['Contrafilé','Arroz','Tropeiro','Mandioca','Salada'],
  'contra-carte-completo':['Contrafilé','Arroz','Tropeiro','Mandioca','Salada','Queijo Canastra'],
  'lombo-carte':['Lombo suíno','Arroz','Tropeiro','Mandioca','Salada'],
  'lombo-carte-completo':['Lombo suíno','Arroz','Tropeiro','Mandioca','Salada','Queijo Canastra'],
  'porcao-aneis-de-cebola':['Cebola'],
  'porcao-croquete-de-file-mignon':['Filé mignon'],
  'porcao-croquete-de-carne-seca':['Carne seca'],
  'porcao-mandioca-palito-com-bacon':['Mandioca','Bacon'],
  'porcao-batata-frita-com-bacon':['Batata','Bacon']
};

export function central(db, config, products, fail) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS central_recipes (
      sku TEXT PRIMARY KEY, ingredients TEXT NOT NULL, version INTEGER NOT NULL, actor TEXT NOT NULL, changed_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS central_notes (
      id INTEGER PRIMARY KEY, note TEXT NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL
    );
  `);
  const recipes = db.prepare('SELECT sku, ingredients, version FROM central_recipes');
  const notes = db.prepare('SELECT note, actor, created_at FROM central_notes ORDER BY id DESC LIMIT 100');
  const templates = config.house.custom ? config.recipes : {...araras, ...config.recipes};
  const ingredients = item => {
    const names = templates[item.id] || (item.category === 'Sucos'
      ? item.name.split(' · ')[0].replace(/^Suco de /,'').split(' com ')
      : [item.displayName || item.name]);
    return names.map(name => ({name, grams:null}));
  };
  return {
    snapshot() {
      const saved = new Map(recipes.all().map(row => [row.sku, row]));
      return {
        house:config.house, photos:config.photos, notes:notes.all(),
        recipes:config.delivery.filter(item => item.station !== 'caixa').map(item => {
          const row = saved.get(item.id);
          return {id:item.id, version:row?.version || 0, ingredients:row ? JSON.parse(row.ingredients) : ingredients(item)};
        })
      };
    },
    note(input, actor) {
      if (typeof input.note !== 'string' || !input.note.trim() || input.note.length > 500) {
        throw fail(400,'Escreva uma anotação de até 500 caracteres.');
      }
      db.prepare('INSERT INTO central_notes(note,actor,created_at) VALUES (?,?,?)').run(input.note.trim(),actor,new Date().toISOString());
    },
    save(input, actor) {
      const {id, version, ingredients:rows} = input;
      if (!products.has(id) || products.get(id).station === 'caixa' || !Number.isSafeInteger(version) ||
          !Array.isArray(rows) || !rows.length || rows.length > 30) throw fail(400,'Ficha inválida.');
      const clean = rows.map(row => {
        if (typeof row?.name !== 'string' || !row.name.trim() || row.name.length > 80 ||
            (row.grams !== null && (!Number.isFinite(row.grams) || row.grams <= 0 || row.grams > 50000))) {
          throw fail(400,'Confira o ingrediente e a gramatura por porção.');
        }
        return {name:row.name.trim(), grams:row.grams};
      });
      const current = db.prepare('SELECT version FROM central_recipes WHERE sku=?').get(id);
      if ((current?.version || 0) !== version) throw fail(409,'Outra pessoa alterou esta ficha. Reabra para conferir.');
      db.prepare('INSERT OR REPLACE INTO central_recipes VALUES (?,?,?,?,?)').run(id,JSON.stringify(clean),version+1,actor,new Date().toISOString());
    }
  };
}

// A sacola e o servidor aplicam as mesmas regras. Só o servidor confirma o estoque.
export function comboGifts(offers, mode, count, choices = {}) {
  const allocated = new Map();
  const gifts = [];
  for (const offer of offers) {
    if (!offer.enabled || (!offer.eligible && !offer.always) || !offer.requires || (!offer.always && mode !== 'delivery')) continue;
    if (!offer.requires.every(group => group.some(id => count(id)))) continue;
    const qty = offer.perUnit ? offer.requires[0].reduce((sum, id) => sum + count(id), 0) : offer.units;
    const options = offer.options.map(option => ({
      ...option, remaining: option.balance - (allocated.get(option.id) || 0)
    }));
    const selected = options.find(option => option.flavor === choices[offer.id])
      || options.find(option => option.remaining >= qty) || options[0];
    if (selected.remaining < qty && !offer.always && !choices[offer.id]) continue;
    allocated.set(selected.id, (allocated.get(selected.id) || 0) + qty);
    gifts.push({offer, options, selected, qty});
  }
  return gifts;
}

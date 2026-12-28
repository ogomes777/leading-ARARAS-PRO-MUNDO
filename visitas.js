export async function visitRequest(path, data) {
  const response = await fetch(path, data === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw Object.assign(new Error(result?.error || 'Serviço indisponível. Tente novamente.'), { status: response.status });
  }
  return result;
}

export function sendVisit(path) {
  let previous;
  return data => {
    const signature = JSON.stringify(data);
    if (signature !== previous?.signature) previous = { signature, key: crypto.randomUUID() };
    return visitRequest(path, { ...data, key: previous.key });
  };
}

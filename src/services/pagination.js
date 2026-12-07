function count(value, fallback) {
  if (value == null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export function normalizePage(body, { rowsKey = 'data', page = 1, size = 20 } = {}) {
  const rows = Array.isArray(body?.[rowsKey]) ? body[rowsKey] : [];
  return {
    [rowsKey]: rows,
    total: count(body?.total, rows.length),
    page: count(body?.page, page) || page,
    size: count(body?.size ?? body?.limit, size) || size,
  };
}

export async function readAllPages(load, rowsKey) {
  const first = await load(1);
  const rows = [...first[rowsKey]];
  const pages = Math.ceil(first.total / first.size);
  for (let page = 2; page <= pages; page += 1) {
    const next = await load(page);
    rows.push(...next[rowsKey]);
  }
  return rows;
}

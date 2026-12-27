import { api } from "./client.js";

export async function fetchListPage(path, { params, ...options } = {}) {
  const { data } = await api.get(path, { ...options, params });
  return data.data;
}

export async function fetchAllItems(path, options) {
  const entries = [];
  for (let page = 1; ; page++) {
    const { items, pagination } = await fetchListPage(path, { ...options, params: { ...options?.params, page, pageSize: 100 } });
    entries.push(...items);
    if (!items.length || page * pagination.pageSize >= pagination.total) return entries;
  }
}

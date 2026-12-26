import { api } from "./client.js";

export async function fetchAllItems(path, options) {
  const entries = [];
  for (let page = 1; ; page++) {
    const { data } = await api.get(path, { ...options, params: { ...options?.params, page, pageSize: 100 } });
    const { items, pagination } = data.data;
    entries.push(...items);
    if (!items.length || page * pagination.pageSize >= pagination.total) return entries;
  }
}

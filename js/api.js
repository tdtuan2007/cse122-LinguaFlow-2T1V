const API_BASE_URL = "http://localhost:3000";
const REQUEST_TIMEOUT = 800;
const STORAGE_PREFIX = "linguaflow_db_";
const SEED_FLAG_KEY = "linguaflow_seeded";
const SEED_URL = new URL("../assets/data/seed.json", import.meta.url).href;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function ensureSeeded() {
  if (localStorage.getItem(SEED_FLAG_KEY) === "true") return;

  const response = await fetch(SEED_URL);
  if (!response.ok) {
    throw new Error("Failed to load seed.json");
  }

  const seedData = await response.json();
  for (const [entity, list] of Object.entries(seedData)) {
    if (!localStorage.getItem(`${STORAGE_PREFIX}${entity}`)) {
      localStorage.setItem(`${STORAGE_PREFIX}${entity}`, JSON.stringify(list));
    }
  }
  localStorage.setItem(SEED_FLAG_KEY, "true");
}

async function getLocalList(entity) {
  await ensureSeeded();
  const raw = localStorage.getItem(`${STORAGE_PREFIX}${entity}`);
  return raw ? JSON.parse(raw) : [];
}

function saveLocalList(entity, list) {
  localStorage.setItem(`${STORAGE_PREFIX}${entity}`, JSON.stringify(list));
}

function filterByQuery(list, query) {
  if (!query) return list;
  const params = new URLSearchParams(query);
  return list.filter((item) => {
    for (const [key, value] of params.entries()) {
      if (String(item[key]) !== String(value)) return false;
    }
    return true;
  });
}

export const api = {
  async getAll(entity, query = "") {
    const path = `/${entity}${query ? `?${query}` : ""}`;
    try {
      return await request(path);
    } catch {
      const list = await getLocalList(entity);
      return filterByQuery(list, query);
    }
  },

  async getById(entity, id) {
    try {
      return await request(`/${entity}/${id}`);
    } catch {
      const list = await getLocalList(entity);
      return list.find((item) => String(item.id) === String(id)) || null;
    }
  },

  async create(entity, obj) {
    const now = new Date().toISOString();
    const newItem = {
      id: obj.id ?? Date.now(),
      ...obj,
      createdAt: obj.createdAt ?? now,
      updatedAt: now,
    };

    try {
      return await request(`/${entity}`, {
        method: "POST",
        body: JSON.stringify(newItem),
      });
    } catch {
      const list = await getLocalList(entity);
      list.push(newItem);
      saveLocalList(entity, list);
      return newItem;
    }
  },

  async update(entity, id, patch) {
    const payload = {
      ...patch,
      updatedAt: new Date().toISOString(),
    };

    try {
      return await request(`/${entity}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    } catch {
      const list = await getLocalList(entity);
      const index = list.findIndex((item) => String(item.id) === String(id));
      if (index === -1) return null;

      list[index] = { ...list[index], ...payload };
      saveLocalList(entity, list);
      return list[index];
    }
  },

  async archive(entity, id) {
    return this.update(entity, id, { status: "archived" });
  },
};

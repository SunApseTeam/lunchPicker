import { DEFAULT_TEAM } from '../domain/team.js';

// Store port on this browser's localStorage, for development and as the fallback when no
// Supabase project is configured.
const KEY = 'lunch-plinko:v1';

// crypto.randomUUID only exists on https and localhost; a LAN http URL must still work.
const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function createLocalStore() {
  let state = { votes: [], ...(load() ?? { menus: [], visits: [] }) };
  // The plinko page and the stats page may be open side by side; read the latest copy before
  // every change so one tab never saves over what the other just wrote.
  const fresh = () => {
    state = { votes: [], ...(load() ?? state) };
  };
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      throw new Error('브라우저 저장소에 저장하지 못했어요');
    }
  };
  const insert = (list, rows) => {
    list.push(...rows);
    try {
      save();
    } catch (err) {
      list.splice(-rows.length);
      throw err;
    }
    return rows.map((r) => ({ ...r }));
  };

  return {
    // The team is only kept in the shared store; this browser uses the built-in one, with the
    // lines changed here (state.lines: member id -> { situation: [line, ...] }).
    async listMembers() {
      fresh();
      return DEFAULT_TEAM.map((m) => ({ ...m, lines: { ...m.lines, ...state.lines?.[m.id] } }));
    },
    async updateMember(id, { lines }) {
      fresh();
      state.lines = { ...state.lines, [id]: { ...state.lines?.[id], ...lines } };
      save();
    },
    async listMenus() {
      fresh();
      // Menus saved before tags existed have none.
      return state.menus.map((m) => ({ tags: [], ...m }));
    },
    async insertMenus(menus) {
      fresh();
      const createdAt = new Date().toISOString();
      return insert(state.menus, menus.map(({ name, tags }) => ({ id: newId(), name, hidden: false, tags, createdAt })));
    },
    async updateMenu(id, patch) {
      fresh();
      Object.assign(state.menus.find((m) => m.id === id), patch);
      save();
    },
    async listVisits() {
      fresh();
      // Visits saved before members were recorded have no memberId.
      return state.visits.map((v) => ({ memberId: null, ...v }));
    },
    async insertVisits(rows) {
      fresh();
      const createdAt = new Date().toISOString();
      insert(state.visits, rows.map((r) => ({ id: newId(), ...r, canceled: false, createdAt })));
    },
    async updateVisit(id, patch) {
      fresh();
      Object.assign(state.visits.find((v) => v.id === id), patch);
      save();
    },
    async listVotes() {
      fresh();
      return state.votes.map((v) => ({ ...v }));
    },
    async insertVotes(rows) {
      fresh();
      const createdAt = new Date().toISOString();
      insert(state.votes, rows.map((r) => ({ id: newId(), ...r, createdAt })));
    },
  };
}

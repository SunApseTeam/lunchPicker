// Store port on Supabase's REST API (PostgREST) called with fetch, so the page still needs no
// build step or client library. The row policies in supabase/schema.sql decide what anon may do.
import { SITUATIONS } from '../domain/team.js';

const PAGE = 1000;
// Each situation's lines have a column of their own: lines_pick, lines_wait, ...
const WHENS = Object.keys(SITUATIONS);

const toMenu = (r) => ({ id: r.id, name: r.name, hidden: r.hidden, icon: r.icon ?? null, tags: r.tags ?? [], createdAt: r.created_at });
const toMember = (r) => ({
  id: r.id,
  name: r.name,
  color: r.color,
  scale: r.scale,
  softness: r.softness,
  bounce: r.bounce,
  active: r.active,
  lines: Object.fromEntries(WHENS.map((when) => [when, r[`lines_${when}`]])),
});
const toVisit = (r) => ({
  id: r.id,
  menuId: r.menu_id,
  memberId: r.member_id ?? null,
  visitedOn: r.visited_on,
  source: r.source,
  canceled: r.canceled,
  createdAt: r.created_at,
});

const toVote = (r) => ({ id: r.id, memberId: r.member_id, menuId: r.menu_id, balls: r.balls, votedOn: r.voted_on, createdAt: r.created_at });

export function createSupabaseStore(url, key) {
  async function request(path, { method = 'GET', body, prefer } = {}) {
    let res;
    try {
      res = await fetch(`${url}/rest/v1/${path}`, {
        method,
        headers: { apikey: key, 'Content-Type': 'application/json', ...(prefer && { Prefer: prefer }) },
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new Error('공유 저장소에 연결하지 못했어요. 인터넷 연결을 확인해 주세요');
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (err.code === '23505') throw new Error('같은 이름의 메뉴가 이미 있어요');
      throw Object.assign(new Error(`공유 저장소 오류 (${err.code ?? res.status})`), { code: err.code });
    }
    // Writes without Prefer: return=representation answer with an empty body.
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // Supabase caps one response at 1000 rows, so read in pages until a short one comes back.
  async function getAll(path) {
    const rows = [];
    for (let offset = 0; ; offset += PAGE) {
      const page = await request(`${path}&limit=${PAGE}&offset=${offset}`);
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  }

  return {
    async listMenus() {
      return (await getAll('menus?select=*&order=created_at.asc,name.asc')).map(toMenu);
    },
    async insertMenus(menus) {
      const rows = await request('menus', {
        method: 'POST',
        body: menus.map(({ name, tags }) => ({ name, tags })),
        prefer: 'return=representation',
      });
      return rows.map(toMenu);
    },
    async updateMenu(id, patch) {
      await request(`menus?id=eq.${id}`, { method: 'PATCH', body: patch });
    },
    async listVisits() {
      return (await getAll('visits?select=*&order=visited_on.desc,created_at.desc')).map(toVisit);
    },
    async insertVisits(rows) {
      await request('visits', {
        method: 'POST',
        body: rows.map((r) => ({ menu_id: r.menuId, member_id: r.memberId ?? null, visited_on: r.visitedOn, source: r.source })),
      });
    },
    async updateVisit(id, patch) {
      const body = {};
      if ('canceled' in patch) body.canceled = patch.canceled;
      if ('menuId' in patch) body.menu_id = patch.menuId;
      await request(`visits?id=eq.${id}`, { method: 'PATCH', body });
    },
    async listMembers() {
      return (await request('members?select=*&order=created_at.asc')).map(toMember);
    },
    async updateMember(id, { lines }) {
      const body = Object.fromEntries(Object.entries(lines).map(([when, said]) => [`lines_${when}`, said]));
      let rows;
      try {
        rows = await request(`members?id=eq.${encodeURIComponent(id)}&select=id`, { method: 'PATCH', body, prefer: 'return=representation' });
      } catch (err) {
        // Not allowed to write, or no such column: schema.sql has not been run since lines became
        // editable.
        if (err.code === '42501' || err.code === 'PGRST204') throw new Error('공유 저장소가 아직 멘트 수정을 받지 않아요. supabase/schema.sql을 한 번 실행해 주세요');
        throw err;
      }
      // An update no row answers to is not an error to the server.
      if (rows.length === 0) throw new Error('멘트를 저장하지 못했어요');
    },
    async listVotes() {
      return (await getAll('votes?select=*&order=voted_on.desc,created_at.desc')).map(toVote);
    },
    async insertVotes(rows) {
      await request('votes', {
        method: 'POST',
        body: rows.map((r) => ({ member_id: r.memberId, menu_id: r.menuId, balls: r.balls, voted_on: r.votedOn })),
      });
    },
  };
}

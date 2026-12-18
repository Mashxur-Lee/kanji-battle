// 0.9.9.9.9.9 (round 14, the owner: "the monthly allowance compute is at 91% right now, i dont think we will make it till the 12 days
// till 1st january"): the whole database copied into another one. Neon's free hours are counted per project, so a full month's worth is a
// new project away. The tables are made in the new place by the game itself (PgStore.init), then every row goes over as JSON that
// Postgres itself writes and reads (exact for every type here), table by table, and the counts are compared. Used by scripts/move-db.mts.
import postgres from 'postgres';
import { cleanUrl, PgStore } from './PgStore';

const open = (raw: string) => { const url = cleanUrl(raw); return postgres(url, { ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : 'require', max: 1, idle_timeout: 20, onnotice: () => {} }); };
const ident = (s: string) => `"${s.replaceAll('"', '""')}"`;
export interface Copied { table: string; rows: number }

/** `from` is only read. `to` must be empty (no accounts) unless `overwrite`. */
export async function copyDb(from: string, to: string, opts: { overwrite?: boolean; log?: (line: string) => void } = {}): Promise<Copied[]> {
  const log = opts.log ?? (() => {});
  const same = (u: string) => { const x = new URL(cleanUrl(u)); return `${x.hostname.replace('-pooler', '')}${x.pathname}`; };
  if (same(from) === same(to)) throw new Error('Both addresses are the same database');
  const a = open(from), b = open(to);
  try {
    const tables = (await a<{ t: string }[]>`select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' and table_name like 'kw\\_%'`).map((x) => x.t);
    if (!tables.includes('kw_users')) throw new Error('The old database has no Kanji Wizards tables: is the first address right?');
    const made = new PgStore(to);
    await made.init(); await made.close();
    const there = Number((await b`select count(*) as n from kw_users`)[0].n);
    if (there && !opts.overwrite) throw new Error(`The new database already has ${there} accounts. Use a new, empty one.`);
    // every table that points at another comes after it
    const refs = await a<{ t: string; r: string }[]>`select c.conrelid::regclass::text as t, c.confrelid::regclass::text as r from pg_constraint c where c.contype = 'f'`;
    const order: string[] = [];
    const add = (t: string, path: string[] = []) => { if (order.includes(t) || path.includes(t)) return; for (const x of refs) if (x.t === t && x.r !== t && tables.includes(x.r)) add(x.r, [...path, t]); order.push(t); };
    for (const t of [...tables].sort()) add(t);
    const out: Copied[] = [];
    await b.unsafe(`truncate ${order.map(ident).join(', ')} cascade`);
    for (const t of order) {
      const cols = async (sql: postgres.Sql) => new Set((await sql<{ c: string }[]>`select column_name as c from information_schema.columns where table_schema = 'public' and table_name = ${t} and is_generated = 'NEVER'`).map((x) => x.c));
      const mine = await cols(a), theirs = await cols(b), both = [...mine].filter((c) => theirs.has(c));
      const lost = [...mine].filter((c) => !theirs.has(c));
      if (!both.length) throw new Error(`The new database has no table ${t}`);
      if (lost.length) log(`  (${t}: ${lost.join(', ')} is not used any more and stays behind)`);
      const list = both.map(ident).join(', ');
      const put = async (rows: string[]) => { if (rows.length) await b.unsafe(`insert into public.${ident(t)} (${list}) select ${list} from jsonb_populate_recordset(null::public.${ident(t)}, $1::text::jsonb)`, [`[${rows.join(',')}]`]); };
      let batch: string[] = [], size = 0;
      for await (const rows of a.unsafe<{ j: string }[]>(`select to_jsonb(x)::text as j from public.${ident(t)} x`).cursor(50)) {
        for (const { j } of rows) { batch.push(j); size += j.length; }
        if (batch.length >= 1000 || size > 3_000_000) { await put(batch); batch = []; size = 0; }
      }
      await put(batch);
      const n = async (sql: postgres.Sql) => Number((await sql.unsafe(`select count(*) as n from public.${ident(t)}`))[0].n);
      const [x, y] = [await n(a), await n(b)];
      if (y < x) throw new Error(`${t}: only ${y} of ${x} rows arrived`);
      log(`  ${t}: ${y}`);
      out.push({ table: t, rows: y });
      // the counters behind numbered rows go on from the last one
      for (const c of both) {
        const seq = (await b<{ s: string | null }[]>`select pg_get_serial_sequence(${`public.${t}`}, ${c}) as s`)[0].s;
        if (seq) await b.unsafe(`select setval('${seq}', greatest((select coalesce(max(${ident(c)}), 0) from public.${ident(t)}), 1))`);
      }
    }
    return out;
  } finally { await Promise.all([a.end({ timeout: 5 }), b.end({ timeout: 5 })]); }
}

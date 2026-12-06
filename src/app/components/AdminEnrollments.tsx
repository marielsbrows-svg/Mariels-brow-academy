import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';

/* Mariel's own test accounts — hidden from counts unless "Show test accounts" is on */
export const TEST_EMAILS = [
  'marielsbrows@gmail.com',
  'marielalvarado92@gmail.com',
  'malvarado4@mwcc.edu',
];

export type EnrollRow = {
  id: string;
  userId: string;
  name: string;
  email: string;
  courseTitle: string;
  language: string;
  kind: 'paid' | 'free';
  status: 'paid' | 'gifted' | 'free';
  amount: number;
  enrolledAt: string;
  completedAt: string | null;
  done: number;
  total: number;
  isTest: boolean;
};

export type EmailRow = { id: string; email: string; language: string | null; createdAt: string; isTest: boolean; hasAccount: boolean };

export type EnrollmentData = { rows: EnrollRow[]; emails: EmailRow[]; revenue: number };

const isTestEmail = (e?: string | null) => !!e && TEST_EMAILS.includes(e.trim().toLowerCase());

export async function loadEnrollmentData(): Promise<EnrollmentData> {
  const [enr, prof, crs, pay, mods, les, prog, wl] = await Promise.all([
    supabase.from('enrollments').select('id, user_id, course_id, enrolled_at, completed_at'),
    supabase.from('profiles').select('id, email, full_name, is_admin'),
    supabase.from('courses').select('id, title, language, price'),
    supabase.from('payments').select('user_id, course_id, amount, status').eq('status', 'completed'),
    supabase.from('course_modules').select('id, course_id'),
    supabase.from('lessons').select('id, module_id'),
    supabase.from('lesson_progress').select('user_id, lesson_id, completed').eq('completed', true),
    supabase.from('waitlist').select('id, email, language, source, created_at').eq('source', 'mini-class').order('created_at', { ascending: false }),
  ]);

  const profiles = new Map((prof.data || []).map((p: any) => [p.id, p]));
  const courses = new Map((crs.data || []).map((c: any) => [c.id, c]));
  const modCourse = new Map((mods.data || []).map((m: any) => [m.id, m.course_id]));
  const lessonCourse = new Map((les.data || []).map((l: any) => [l.id, modCourse.get(l.module_id)]));

  const lessonsPerCourse = new Map<string, number>();
  (les.data || []).forEach((l: any) => {
    const c = modCourse.get(l.module_id);
    if (c) lessonsPerCourse.set(c, (lessonsPerCourse.get(c) || 0) + 1);
  });

  const doneKey = new Map<string, number>();
  (prog.data || []).forEach((p: any) => {
    const c = lessonCourse.get(p.lesson_id);
    if (!c) return;
    const k = `${p.user_id}|${c}`;
    doneKey.set(k, (doneKey.get(k) || 0) + 1);
  });

  const paidKey = new Map<string, number>();
  let revenue = 0;
  (pay.data || []).forEach((p: any) => {
    const amt = Number(p.amount) || 0;
    if (p.user_id) paidKey.set(`${p.user_id}|${p.course_id}`, amt);
    if (!isTestEmail(profiles.get(p.user_id)?.email)) revenue += amt;
  });

  const rows: EnrollRow[] = (enr.data || []).map((e: any): EnrollRow => {
    const p: any = profiles.get(e.user_id) || {};
    const c: any = courses.get(e.course_id) || {};
    const paidCourse = Number(c.price) > 0;
    const amount = paidKey.get(`${e.user_id}|${e.course_id}`) || 0;
    return {
      id: e.id,
      userId: e.user_id,
      name: (p.full_name || '').trim() || '—',
      email: p.email || '',
      courseTitle: c.title || 'Unknown course',
      language: c.language || '',
      kind: paidCourse ? 'paid' : 'free',
      status: !paidCourse ? 'free' : amount > 0 ? 'paid' : 'gifted',
      amount,
      enrolledAt: e.enrolled_at,
      completedAt: e.completed_at,
      done: Math.min(doneKey.get(`${e.user_id}|${e.course_id}`) || 0, lessonsPerCourse.get(e.course_id) || 0),
      total: lessonsPerCourse.get(e.course_id) || 0,
      isTest: isTestEmail(p.email) || !!p.is_admin,
    };
  }).sort((a, b) => +new Date(b.enrolledAt) - +new Date(a.enrolledAt));

  const accountEmails = new Set((prof.data || []).map((p: any) => (p.email || '').toLowerCase()));
  const seen = new Set<string>();
  const emails: EmailRow[] = [];
  (wl.data || []).forEach((w: any) => {
    const em = (w.email || '').trim().toLowerCase();
    if (!em || seen.has(em)) return;
    seen.add(em);
    emails.push({ id: w.id, email: em, language: w.language, createdAt: w.created_at, isTest: isTestEmail(em), hasAccount: accountEmails.has(em) });
  });

  return { rows, emails, revenue };
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const CSS = `
.mba-enr .chip{padding:10px 16px;font-size:.6rem;letter-spacing:.2em;text-transform:uppercase;border:1px solid #d6d3d1;background:#fff;color:#78716c;transition:all .2s}
.mba-enr .chip.on{background:#191a1e;color:#fff;border-color:#191a1e}
.mba-enr .card{background:#fff;border-left:3px solid #191a1e;padding:18px 22px;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) 96px;gap:18px;align-items:center}
.mba-enr .card.test{opacity:.55;border-left-color:#a8a29e}
.mba-enr .lbl{font-size:.52rem;letter-spacing:.2em;text-transform:uppercase;color:#78716c}
.mba-enr .bar{height:3px;background:#e7e5e4;margin-top:6px}
.mba-enr .bar i{display:block;height:3px;background:#191a1e}
.mba-enr .badge{justify-self:end;padding:5px 10px;font-size:.52rem;letter-spacing:.15em;text-transform:uppercase;white-space:nowrap}
.mba-enr .badge.paid{background:#191a1e;color:#fff}
.mba-enr .badge.gifted{border:1px solid #191a1e;color:#191a1e}
.mba-enr .badge.free,.mba-enr .badge.lead{border:1px solid #d6d3d1;color:#78716c}
.mba-enr input.search{width:100%;max-width:320px;padding:10px 14px;border:1px solid #d6d3d1;background:#fff;font-size:.75rem;outline:none}
.mba-enr input.search:focus{border-color:#191a1e}
@media (max-width:820px){.mba-enr .card{grid-template-columns:1fr 1fr;gap:12px 18px}}
@media (max-width:520px){.mba-enr .card{grid-template-columns:1fr}}
`;

type View = 'paid' | 'free' | 'emails';

export const AdminEnrollments = ({ data }: { data: EnrollmentData | null }) => {
  const [view, setView] = useState<View>('paid');
  const [q, setQ] = useState('');
  const [showTest, setShowTest] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => { setCopied(false); }, [view]);

  const match = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());

  const paid = useMemo(() => (data?.rows || []).filter(r => r.kind === 'paid' && (showTest || !r.isTest) && (match(r.name) || match(r.email))), [data, showTest, q]);
  const free = useMemo(() => (data?.rows || []).filter(r => r.kind === 'free' && (showTest || !r.isTest) && (match(r.name) || match(r.email))), [data, showTest, q]);
  const emails = useMemo(() => (data?.emails || []).filter(e => (showTest || !e.isTest) && match(e.email)), [data, showTest, q]);

  if (!data) return <p className="text-xs text-stone-500 tracking-wide">Loading enrollments…</p>;

  const copyEmails = async () => {
    const list = (view === 'emails' ? emails.map(e => e.email) : (view === 'paid' ? paid : free).map(r => r.email)).filter(Boolean);
    try { await navigator.clipboard.writeText([...new Set(list)].join(', ')); setCopied(true); } catch { /* ignore */ }
  };

  const chips: { k: View; label: string; n: number }[] = [
    { k: 'paid', label: 'Brow Mapping Mastery', n: paid.length },
    { k: 'free', label: 'Free Class Accounts', n: free.length },
    { k: 'emails', label: 'Free Class Emails', n: emails.length },
  ];

  const rows = view === 'paid' ? paid : free;

  return (
    <div className="mba-enr">
      <style>{CSS}</style>

      <div className="flex flex-wrap gap-2 mb-6">
        {chips.map(c => (
          <button key={c.k} className={`chip ${view === c.k ? 'on' : ''}`} onClick={() => setView(c.k)}>
            {c.label} · {c.n}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-8">
        <input className="search" placeholder="Search name or email" value={q} onChange={e => setQ(e.target.value)} />
        <label className="flex items-center gap-2 text-[0.6rem] tracking-[0.15em] uppercase text-stone-500 cursor-pointer">
          <input type="checkbox" checked={showTest} onChange={e => setShowTest(e.target.checked)} />
          Show test accounts
        </label>
        <button onClick={copyEmails} className="text-[0.6rem] tracking-[0.15em] uppercase text-stone-600 hover:text-[#191a1e] underline underline-offset-4">
          {copied ? 'Emails copied' : 'Copy emails'}
        </button>
      </div>

      {view !== 'emails' && (
        rows.length ? (
          <div className="space-y-3">
            {rows.map(r => {
              const pct = r.completedAt ? 100 : r.total ? Math.round((r.done / r.total) * 100) : 0;
              return (
                <div key={r.id} className={`card ${r.isTest ? 'test' : ''}`}>
                  <div className="min-w-0">
                    <div className="disp text-sm text-[#191a1e] truncate">{r.name}</div>
                    <div className="text-xs text-stone-500 truncate mt-1">{r.email}</div>
                  </div>
                  <div>
                    <div className="lbl">{r.language === 'ES' ? 'Spanish' : 'English'} · Enrolled</div>
                    <div className="text-xs text-[#191a1e] mt-1">{fmtDate(r.enrolledAt)}</div>
                  </div>
                  <div>
                    <div className="lbl">{r.completedAt ? 'Completed' : `Progress · ${r.done}/${r.total} lessons`}</div>
                    <div className="bar"><i style={{ width: `${pct}%` }} /></div>
                  </div>
                  <span className={`badge ${r.status}`}>
                    {r.isTest ? 'Test' : r.status === 'paid' ? `Paid $${r.amount}` : r.status === 'gifted' ? 'Gifted' : 'Free'}
                  </span>
                </div>
              );
            })}
          </div>
        ) : <Empty text="No enrollments match" />
      )}

      {view === 'emails' && (
        emails.length ? (
          <div className="space-y-3">
            {emails.map(e => (
              <div key={e.id} className={`card ${e.isTest ? 'test' : ''}`}>
                <div className="min-w-0">
                  <div className="text-sm text-[#191a1e] truncate">{e.email}</div>
                </div>
                <div>
                  <div className="lbl">{e.language === 'ES' ? 'Spanish' : e.language === 'EN' ? 'English' : '—'} · Signed up</div>
                  <div className="text-xs text-[#191a1e] mt-1">{fmtDate(e.createdAt)}</div>
                </div>
                <div className="lbl">{e.hasAccount ? 'Has an account' : 'Email only'}</div>
                <span className="badge lead">{e.isTest ? 'Test' : 'Lead'}</span>
              </div>
            ))}
          </div>
        ) : <Empty text="No free class emails yet" />
      )}
    </div>
  );
};

const Empty = ({ text }: { text: string }) => (
  <div className="border border-stone-200 bg-white p-16 text-center">
    <h3 className="disp text-xl text-[#191a1e]">{text}</h3>
  </div>
);

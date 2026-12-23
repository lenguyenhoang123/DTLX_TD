import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { LICENSES, isMoto, type License } from './v16j-domain';
export type ReferenceMode = 'practical' | 'subjects' | 'tips' | 'licenses';
type Base = { n: number; t: number; p: number | null };
type ClassInfo = {
  id: License;
  grp: 'moto' | 'oto' | 'keo';
  v: string;
  age: number;
  term: string;
  cur: Base | null;
  nw: Base | null;
};
type Practical = {
  title: string;
  rules: string[];
  bai: { n: string; d: string[]; e: string }[];
  errs: [string, number | null][];
  later?: string;
};
type Content = {
  CLASSES: ClassInfo[];
  PR_MOTO: Practical;
  PR_OTO: Practical;
  ROADG: { t: string; s: string[]; e: [string, string][] }[];
  ROADC: [string, string][];
  ROADFLOW: [string, string][];
  ROADSK: [string, string, string[]][];
  ROADVP: [string, string, string][];
  ROADTIP: string[];
  KT: [string, string, string[], number, string][];
  MEO_FACTS: [string, [string, number][]][];
  MEO_GEN: [string, string][];
  MEO_CLS: Record<string, { name: string; sh: string[]; rieng: string[]; dt?: boolean }>;
  HDM: { id: string; t: string; src: string; d: string; l: [string, string, string[]][] }[];
};
const root = import.meta.env.BASE_URL + 'practice/v16j/';
const box = 'rounded-xl border border-slate-200 bg-white p-4 sm:p-6';
const note = 'rounded-lg bg-warning-soft p-3 text-sm text-warning';
function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
      {items.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ul>
  );
}
function Heading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
    </div>
  );
}
function Classes({ kind, onChange }: { kind: License; onChange: (k: License) => void }) {
  return (
    <label className="block text-sm font-medium">
      Hạng giấy phép
      <select
        className="mt-2 h-11 w-full max-w-xs rounded-lg border bg-white px-3"
        value={kind}
        onChange={(e) => onChange(e.target.value as License)}
      >
        {LICENSES.map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
    </label>
  );
}
function speak(text: string, onDone?: () => void) {
  if (!('speechSynthesis' in window)) return false;
  const v = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('vi'));
  if (!v) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v;
  u.lang = v.lang;
  u.onend = () => onDone?.();
  speechSynthesis.speak(u);
  return true;
}
function PenaltyTable({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y text-sm">
      {rows.map(([label, point], i) => (
        <div key={i} className="flex justify-between gap-4 py-3">
          <dt>{label}</dt>
          <dd className="shrink-0 font-semibold text-destructive">
            {point === 'TQ' ? 'Truất quyền' : point}
          </dd>
        </div>
      ))}
    </dl>
  );
}
function PracticalPage({
  data,
  kind,
  onChange,
}: {
  data: Content;
  kind: License;
  onChange: (k: License) => void;
}) {
  const moto = isMoto(kind),
    p = moto ? data.PR_MOTO : data.PR_OTO;
  const [tab, setTab] = useState<'yard' | 'road' | 'quiz'>('yard');
  const [faults, setFaults] = useState<number[]>([]);
  const [road, setRoad] = useState(0);
  const [quiz, setQuiz] = useState<null | [string, string, string[], number, string][]>(null);
  const [pos, setPos] = useState(0);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [audio, setAudio] = useState('');
  const stopped = faults.some((i) => p.errs[i]?.[1] === null),
    score = Math.max(0, 100 - faults.reduce((n, i) => n + (p.errs[i]?.[1] ?? 0), 0));
  const lesson = data.ROADG[road];
  function startQuiz(type: string) {
    const list =
      type === 'all'
        ? [...data.KT].sort(() => Math.random() - 0.5).slice(0, 20)
        : data.KT.filter((q) => q[0] === type);
    setQuiz(list);
    setSelected({});
    setPos(0);
  }
  return (
    <div className="space-y-5">
      <Heading
        title="Học thực hành"
        description="Sa hình, đường trường và tự kiểm tra theo chương trình v16j của khách hàng."
      />
      <div className={box}>
        <Classes
          kind={kind}
          onChange={(k) => {
            onChange(k);
            setFaults([]);
            setTab('yard');
            setQuiz(null);
          }}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {(['yard', ...(!moto ? ['road', 'quiz'] : [])] as const).map((t) => (
            <Button
              key={t}
              variant={tab === t ? 'default' : 'outline'}
              onClick={() => setTab(t as typeof tab)}
            >
              {t === 'yard' ? 'Sa hình' : t === 'road' ? 'Đường trường' : 'Kiểm tra thực hành'}
            </Button>
          ))}
        </div>
      </div>
      {tab === 'yard' && (
        <>
          {!moto && (
            <section className={box}>
              <h2 className="mb-3 font-semibold">Video và mô phỏng từng bài sa hình</h2>
              <iframe
                title="Mô phỏng sa hình v16j"
                src={root + 'simulator.html'}
                sandbox="allow-scripts"
                allow="fullscreen"
                className="h-[960px] w-full rounded-lg border bg-white"
                loading="lazy"
              />
            </section>
          )}
          <section className={box}>
            <h2 className="mb-4 text-lg font-semibold">{p.title}</h2>
            <List items={p.rules} />
            <div className="mt-4 divide-y">
              {p.bai.map((b, i) => (
                <details key={i} className="py-3">
                  <summary className="cursor-pointer font-semibold">
                    {i + 1}. {b.n}
                  </summary>
                  <div className="mt-3 space-y-3">
                    <List items={b.d} />
                    <p className={note}>{b.e}</p>
                  </div>
                </details>
              ))}
            </div>
            {p.later && <p className={note}>{p.later}</p>}
          </section>
          <section className={box}>
            <h2 className="font-semibold">Bảng tự chấm điểm</h2>
            <div className="my-4 flex items-center gap-4">
              <strong className="text-5xl tabular-nums">{score}</strong>
              <span className={stopped || score < 80 ? 'text-destructive' : 'text-success'}>
                {stopped ? 'Đình chỉ' : score >= 80 ? 'Đang đạt' : 'Chưa đạt'} · đạt từ 80/100
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {p.errs.map(([label, n], i) => (
                <Button
                  key={i}
                  variant="outline"
                  className="h-auto max-w-full whitespace-normal text-left"
                  disabled={stopped}
                  onClick={() => setFaults((a) => [...a, i])}
                >
                  {label} · {n === null ? 'Đình chỉ' : '−' + n}
                </Button>
              ))}
            </div>
            <div className="mt-4 space-y-2 text-sm">
              {faults.length ? (
                faults.map((i, j) => (
                  <p key={j}>
                    {p.errs[i]?.[0]} · {p.errs[i]?.[1] ?? 'Đình chỉ'}
                  </p>
                ))
              ) : (
                <p>Chưa ghi nhận lỗi nào.</p>
              )}
            </div>
            <Button className="mt-4" variant="outline" onClick={() => setFaults([])}>
              Lượt mới
            </Button>
          </section>
        </>
      )}
      {tab === 'road' && !moto && (
        <>
          <section className={box}>
            <h2 className="text-lg font-semibold">Hướng dẫn 12 nội dung đường trường</h2>
            <iframe
              title="Video hướng dẫn đường trường v16j"
              src={root + 'road-player.html'}
              sandbox="allow-scripts"
              className="mt-4 h-[520px] w-full rounded-lg border bg-white sm:h-[740px]"
              loading="lazy"
            />
            <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div className="space-y-4">
                <img
                  src={root + 'img/duong/' + (road + 1) + '.webp'}
                  alt={lesson.t}
                  className="w-full rounded-lg bg-slate-100 object-contain"
                />
                <h3 className="font-semibold">
                  Bài {road + 1}. {lesson.t}
                </h3>
                <List items={lesson.s} />
                <Button
                  variant="outline"
                  onClick={() =>
                    setAudio(
                      speak(lesson.t + '. ' + lesson.s.join('. '))
                        ? ''
                        : 'Chưa có giọng đọc tiếng Việt trên thiết bị.',
                    )
                  }
                >
                  Đọc hướng dẫn
                </Button>
                {audio && (
                  <p role="status" className="text-sm">
                    {audio}
                  </p>
                )}
                <PenaltyTable rows={lesson.e} />
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={road === 0}
                    onClick={() => setRoad((i) => i - 1)}
                  >
                    Bài trước
                  </Button>
                  <Button
                    disabled={road === data.ROADG.length - 1}
                    onClick={() => setRoad((i) => i + 1)}
                  >
                    Bài sau
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                {data.ROADG.map((r, i) => (
                  <button
                    key={i}
                    className={
                      'w-full rounded-lg border p-3 text-left text-sm ' +
                      (i === road ? 'border-primary bg-primary-soft' : 'bg-white')
                    }
                    onClick={() => setRoad(i)}
                  >
                    {i + 1}. {r.t}
                  </button>
                ))}
              </div>
            </div>
          </section>
          <section className={box}>
            <h2 className="mb-3 font-semibold">Trình tự một lượt thi</h2>
            {data.ROADFLOW.map(([t, d], i) => (
              <div key={i} className="border-t py-3 text-sm">
                <strong>
                  {i + 1}. {t}
                </strong>
                <p className="mt-1 text-slate-600">{d}</p>
              </div>
            ))}
          </section>
          <section className={box}>
            <h2 className="mb-4 font-semibold">Kỹ năng và lỗi thường gặp</h2>
            {data.ROADSK.map(([t, d, a], i) => (
              <div key={i} className="mb-4">
                <h3 className="font-semibold">{t}</h3>
                <p className="mb-2 text-sm text-slate-500">{d}</p>
                <List items={a} />
              </div>
            ))}
            {data.ROADVP.map(([t, d, tip], i) => (
              <div key={i} className="border-t py-3 text-sm">
                <strong>{t}</strong>
                <p>{d}</p>
                <p>{tip}</p>
              </div>
            ))}
            <List items={data.ROADTIP} />
            <PenaltyTable rows={data.ROADC} />
            <details className="mt-4">
              <summary className="cursor-pointer font-semibold">
                Áp phích hướng dẫn đường trường
              </summary>
              <img
                loading="lazy"
                src={root + 'img/duong/huongdan.webp'}
                alt="Áp phích hướng dẫn đường trường"
                className="mt-3 w-full object-contain"
              />
            </details>
          </section>
        </>
      )}
      {tab === 'quiz' && !moto && (
        <section className={box}>
          <h2 className="mb-4 font-semibold">Kiểm tra lý thuyết thực hành</h2>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => startQuiz('all')}>Tổng hợp 20 câu</Button>
            <Button variant="outline" onClick={() => startQuiz('sh')}>
              Sa hình (18 câu)
            </Button>
            <Button variant="outline" onClick={() => startQuiz('dt')}>
              Đường trường (10 câu)
            </Button>
          </div>
          {quiz && quiz[pos] && (
            <div className="mt-5 space-y-4">
              <p className="text-sm text-slate-500">
                Câu {pos + 1}/{quiz.length} · đúng{' '}
                {quiz.filter((q, i) => selected[i] === q[3]).length}
              </p>
              <h3 className="font-semibold">{quiz[pos][1]}</h3>
              {quiz[pos][2].map((x, i) => (
                <button
                  key={i}
                  className={
                    'block w-full rounded-lg border p-3 text-left text-sm ' +
                    (selected[pos] !== undefined && i === quiz[pos][3]
                      ? 'border-success bg-success-soft'
                      : selected[pos] === i
                        ? 'border-destructive bg-destructive-soft'
                        : '')
                  }
                  disabled={selected[pos] !== undefined}
                  onClick={() => setSelected((a) => ({ ...a, [pos]: i }))}
                >
                  {i + 1}. {x}
                </button>
              ))}
              {selected[pos] !== undefined && <p className={note}>{quiz[pos][4]}</p>}
              <div className="flex gap-2">
                <Button variant="outline" disabled={!pos} onClick={() => setPos((i) => i - 1)}>
                  Câu trước
                </Button>
                <Button disabled={pos === quiz.length - 1} onClick={() => setPos((i) => i + 1)}>
                  Câu tiếp
                </Button>
              </div>
            </div>
          )}
        </section>
      )}
      <p className={note}>
        Nội dung, mức trừ điểm và mốc áp dụng được lấy từ tài liệu khách hàng, chưa xác minh độc lập
        quy định hiện hành.
      </p>
    </div>
  );
}
function Subjects({
  data,
  onStudy,
}: {
  data: Content;
  onStudy: (topic?: string, filter?: string) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(false);
  const [part, setPart] = useState(0);
  const [message, setMessage] = useState('');
  const m = data.HDM[idx];
  useEffect(() => {
    if (!auto) return;
    const [title, , items] = m.l[part];
    const ok = speak(title + '. ' + items.join('. '), () => {
      if (part + 1 < m.l.length) setPart((p) => p + 1);
      else if (idx + 1 < data.HDM.length) {
        setIdx((i) => i + 1);
        setPart(0);
      } else setAuto(false);
    });
    if (!ok) {
      setMessage('Thiết bị chưa có giọng đọc tiếng Việt.');
      setAuto(false);
    }
    return () => {
      if ('speechSynthesis' in window) speechSynthesis.cancel();
    };
  }, [auto, idx, part, m, data]);
  return (
    <div className="space-y-5">
      <Heading
        title="Hướng dẫn các môn học"
        description="Giáo trình có hình minh họa, đọc nội dung và học tự động."
      />
      <div className="grid gap-4 xl:grid-cols-[250px_minmax(0,1fr)]">
        <nav className={box}>
          {data.HDM.map((x, i) => (
            <button
              key={x.id}
              onClick={() => {
                setAuto(false);
                setIdx(i);
                setPart(0);
              }}
              className={
                'mb-2 w-full rounded-lg border p-3 text-left text-sm ' +
                (idx === i ? 'bg-primary-soft border-primary' : '')
              }
            >
              {i + 1}. {x.t}
            </button>
          ))}
        </nav>
        <section className={box}>
          <h2 className="text-lg font-semibold">{m.t}</h2>
          <p className="mt-2 text-sm leading-relaxed">{m.d}</p>
          <p className="mt-2 text-xs text-slate-500">{m.src}</p>
          <div className="my-4">
            <Button
              onClick={() => {
                setMessage('');
                setAuto((a) => !a);
              }}
            >
              {auto ? 'Dừng học tự động' : 'Học tự động'}
            </Button>
            {message && (
              <p role="status" className="mt-2 text-sm">
                {message}
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {m.l.map(([title, image, items], i) => (
              <article
                className={
                  'rounded-lg border p-3 ' +
                  (auto && part === i ? 'border-primary bg-primary-soft' : '')
                }
                key={i}
              >
                <img
                  src={
                    root +
                    (image.startsWith('GT')
                      ? 'img/gt/' + image.slice(2) + '.webp'
                      : 'img/diagram/' + image + '.svg')
                  }
                  alt={title}
                  loading="lazy"
                  className="mb-3 max-h-52 w-full object-contain"
                />
                <h3 className="mb-2 font-semibold">
                  {i + 1}. {title}
                </h3>
                <List items={items} />
                <Button
                  className="mt-3"
                  variant="outline"
                  onClick={() => {
                    setAuto(false);
                    setMessage(
                      speak(title + '. ' + items.join('. '))
                        ? ''
                        : 'Thiết bị chưa có giọng đọc tiếng Việt.',
                    );
                  }}
                >
                  Đọc
                </Button>
              </article>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {(idx === 0 ? ['1', '5', '6'] : idx === 1 ? ['3'] : idx === 2 ? ['4'] : ['2']).map(
              (t) => (
                <Button key={t} variant="outline" onClick={() => onStudy(t)}>
                  Ôn câu hỏi nhóm {t}
                </Button>
              ),
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
function Tips({
  data,
  kind,
  onQuestion,
  onStudy,
  onExam,
  onPractical,
}: {
  data: Content;
  kind: License;
  onQuestion: (n: number) => void;
  onStudy: (t?: string, f?: string) => void;
  onExam: () => void;
  onPractical: () => void;
}) {
  const [sel, setSel] = useState(data.MEO_CLS[kind] ? kind : 'B');
  const m = data.MEO_CLS[sel],
    c = data.CLASSES.find((c) => c.id === sel);
  return (
    <div className="space-y-5">
      <Heading
        title="Mẹo học theo hạng"
        description="Ghi nhớ kiến thức, mở trực tiếp câu hỏi và luyện tập."
      />
      <div className="flex flex-wrap gap-2">
        {Object.keys(data.MEO_CLS).map((k) => (
          <Button
            key={k}
            variant={sel === k ? 'default' : 'outline'}
            onClick={() => setSel(k as License)}
          >
            Hạng {k}
          </Button>
        ))}
      </div>
      <section className={box}>
        <h2 className="mb-4 font-semibold">{m.name}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 font-semibold">Thi lý thuyết</h3>
            {c?.cur && (
              <p className="mb-2 text-sm">
                {c.cur.n} câu · {c.cur.t} phút · {c.cur.p ?? 'chưa xác minh'} điểm đạt
              </p>
            )}
            <List
              items={['Sai câu điểm liệt là không đạt.', 'Đọc kỹ mọi đáp án và ôn lại câu sai.']}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => onStudy('all', 'critical')}>
                Ôn điểm liệt
              </Button>
              <Button onClick={onExam}>Thi thử</Button>
            </div>
          </div>
          <div>
            <h3 className="mb-2 font-semibold">Thi thực hành trong sân</h3>
            <List items={m.sh} />
            <Button className="mt-3" variant="outline" onClick={onPractical}>
              Xem thực hành
            </Button>
          </div>
          <div>
            <h3 className="mb-2 font-semibold">Mẹo riêng hạng {sel}</h3>
            <List items={m.rieng} />
          </div>
        </div>
      </section>
      <section className={box}>
        <h2 className="mb-4 font-semibold">Mẹo nhớ nhanh số liệu trong bộ 600 câu</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {data.MEO_FACTS.map(([title, rows]) => (
            <div className="rounded-lg border p-4" key={title}>
              <h3 className="mb-2 font-semibold">{title}</h3>
              {rows.map(([label, n]) => (
                <div
                  key={n}
                  className="flex items-center justify-between gap-2 border-t py-3 text-sm"
                >
                  <span>{label}</span>
                  <Button variant="outline" onClick={() => onQuestion(n)}>
                    Câu {n}
                  </Button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
      <section className={box}>
        <h2 className="mb-3 font-semibold">Mẹo chung</h2>
        {data.MEO_GEN.map(([title, desc]) => (
          <div key={title} className="border-t py-3 text-sm">
            <strong>{title}</strong>
            <p className="mt-1">{desc}</p>
          </div>
        ))}
      </section>
      <p className={note}>
        Mẹo học trích từ v16j, không thay thế giáo trình hoặc quy định chính thức.
      </p>
    </div>
  );
}
function Licenses({
  data,
  kind,
  onChange,
}: {
  data: Content;
  kind: License;
  onChange: (k: License) => void;
}) {
  const c = data.CLASSES.find((x) => x.id === kind) ?? data.CLASSES[3];
  return (
    <div className="space-y-5">
      <Heading
        title="Các hạng giấy phép lái xe"
        description="Tra cứu loại xe, độ tuổi, thời hạn và cấu trúc bài thi theo dữ liệu v16j."
      />
      <section className={box}>
        {(['moto', 'oto', 'keo'] as const).map((g) => (
          <div className="mb-4" key={g}>
            <h2 className="mb-2 text-sm font-semibold">
              {g === 'moto' ? 'Mô tô' : g === 'oto' ? 'Ô tô' : 'Kéo rơ moóc'}
            </h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {data.CLASSES.filter((x) => x.grp === g).map((x) => (
                <button
                  key={x.id}
                  onClick={() => onChange(x.id)}
                  className={
                    'rounded-lg border p-3 text-center ' +
                    (kind === x.id ? 'border-primary bg-primary-soft' : '')
                  }
                >
                  <b>{x.id}</b>
                  <small className="block text-xs">từ {x.age} tuổi</small>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section className={box}>
        <h2 className="mb-4 text-lg font-semibold">Hạng {c.id}</h2>
        <dl className="space-y-3 text-sm">
          <dt className="font-semibold">Được lái</dt>
          <dd>{c.v}</dd>
          <dt className="font-semibold">Tuổi tối thiểu</dt>
          <dd>{c.age} tuổi</dd>
          <dt className="font-semibold">Thời hạn</dt>
          <dd>{c.term}</dd>
        </dl>
        <p className="mt-4 font-semibold text-primary-dark">
          {c.grp === 'moto'
            ? 'Lý thuyết → Thực hành trong hình'
            : 'Lý thuyết → Thực hành trong hình → Lái xe trên đường'}
        </p>
      </section>
      <section className={box}>
        <h2 className="mb-3 font-semibold">Bài thi lý thuyết</h2>
        {(
          [
            ['Đến hết 28/02/2027', c.cur],
            ['Từ 01/03/2027', c.nw],
          ] as const
        ).map(([label, x]) => (
          <div key={label} className="border-t py-4 text-sm">
            <strong>{label}</strong>
            <p>
              {x
                ? x.n + ' câu · ' + x.t + ' phút · điểm đạt ' + (x.p ?? 'chưa xác minh')
                : 'Chưa có cấu hình trong source'}
            </p>
          </div>
        ))}
        <p className={note}>
          Mốc áp dụng và dữ liệu theo bản khách hàng. Điểm chưa xác minh được tạm tính 90% khi thi
          thử.
        </p>
      </section>
    </div>
  );
}
export function ReferencePages({
  mode,
  kind,
  onChange,
  onStudy,
  onQuestion,
  onExam,
  onPractical,
}: {
  mode: ReferenceMode;
  kind: License;
  onChange: (k: License) => void;
  onStudy: (topic?: string, filter?: string) => void;
  onQuestion: (n: number) => void;
  onExam: () => void;
  onPractical: () => void;
}) {
  const [data, setData] = useState<Content | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch(root + 'content.json', { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error('missing');
        return r.json();
      })
      .then((d: Content) => {
        if (d.CLASSES?.length !== 15 || !d.HDM?.length || !d.ROADG?.length) throw Error('invalid');
        if (!c.signal.aborted) setData(d);
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, []);
  if (!data)
    return (
      <section className={box}>
        <h1 className="text-xl font-semibold">Tài liệu học tập v16j</h1>
        <p className="mt-2 text-sm">
          {error
            ? 'Chưa có tài liệu để hiển thị. Vui lòng liên hệ trung tâm.'
            : 'Đang tải dữ liệu…'}
        </p>
      </section>
    );
  return mode === 'practical' ? (
    <PracticalPage data={data} kind={kind} onChange={onChange} />
  ) : mode === 'subjects' ? (
    <Subjects data={data} onStudy={onStudy} />
  ) : mode === 'tips' ? (
    <Tips
      data={data}
      kind={kind}
      onQuestion={onQuestion}
      onStudy={onStudy}
      onExam={onExam}
      onPractical={onPractical}
    />
  ) : (
    <Licenses data={data} kind={kind} onChange={onChange} />
  );
}

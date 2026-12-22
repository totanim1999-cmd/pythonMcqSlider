import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Play,
  Download,
  Upload,
  Trash2,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Maximize,
  Monitor,
  FileText,
  X,
  Check,
  CheckCircle2,
  CodeXml,
  CloudCheck,
  Undo2,
} from "lucide-react";
import { example, parse, themes, type Quiz } from "./quiz";
import { draw, exportDeck, writingTop } from "./render";

function Slide({
  q,
  i,
  t,
  show = false,
  small = false,
}: {
  q: Quiz;
  i: number;
  t: number;
  show?: boolean;
  small?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    function paint() {
      if (active && ref.current) draw(ref.current, q, i, t, show, small);
    }
    paint();
    document.fonts.ready.then(paint);
    return () => {
      active = false;
    };
  }, [q, i, t, show, small]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`${i + 1}. ${q.title} ${q.code} ${q.options.join(", ")}`}
    />
  );
}
const saved = () => {
  try {
    return JSON.parse(localStorage.getItem("pyslides-v1") || "null");
  } catch {
    return null;
  }
};
export default function App() {
  const [init] = useState(saved),
    [raw, setRaw] = useState<string>(init?.raw ?? example),
    [deck, setDeck] = useState<string>(init?.deck ?? example),
    [theme, setTheme] = useState<number>(init?.theme ?? 0);
  const [notes, setNotes] = useState<Record<string, string>>(init?.notes ?? {});
  const [writing, setWriting] = useState(false);
  const [i, index] = useState(0),
    [show, reveal] = useState(false),
    [mode, setMode] = useState(""),
    [menu, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, say] = useState(""),
    [undo, backup] = useState(""),
    [stored, save] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    editor = useRef<HTMLTextAreaElement>(null),
    strip = useRef<HTMLDivElement>(null);
  const { slides, errors } = useMemo(() => parse(raw), [raw]),
    list = useMemo(() => parse(deck).slides, [deck]),
    q = list[i],
    count = list.length;
  const keys = useMemo(
    () => list.map((item, j) => JSON.stringify([j, item])),
    [list],
  );
  const note = notes[keys[i]] ?? "";
  function board(live: boolean) {
    const visible = !live || show || writing;
    return (
      <div className="board">
        <Slide q={q} i={i} t={theme} show={show} />
        <div
          className="writing"
          style={{ top: `${(writingTop(q) + 103) / 9}%` }}
        >
          {visible ? (
            <textarea
              key={keys[i]}
              aria-label="Teacher explanation"
              autoFocus={live && writing}
              placeholder="Write an explanation here…"
              value={note}
              onChange={(e) =>
                setNotes({ ...notes, [keys[i]]: e.target.value })
              }
            />
          ) : (
            <button onClick={() => setWriting(true)}>Click to write…</button>
          )}
        </div>
      </div>
    );
  }
  const present = mode === "present",
    expanded = present || mode === "expand";
  function go(j: number) {
    index(Math.max(0, Math.min(j, count - 1)));
    setWriting(false);
    reveal(false);
  }
  function generate() {
    if (!slides.length || errors) {
      say("Check the format: each question needs at least two choices.");
      return;
    }
    setDeck(raw);
    go(0);
    if (window.innerWidth <= 820)
      strip.current?.parentElement?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    say(`${slides.length} slide${slides.length === 1 ? "" : "s"} generated`);
  }
  useEffect(() => {
    try {
      localStorage.setItem(
        "pyslides-v1",
        JSON.stringify({ raw, deck, theme, notes }),
      );
      save(true);
    } catch {
      save(false);
    }
  }, [raw, deck, theme, notes]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => say(""), 3200);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    const el = strip.current?.children[i] as HTMLElement;
    if (el && strip.current)
      strip.current.scrollLeft =
        el.offsetLeft - (strip.current.clientWidth - el.clientWidth) / 2;
  }, [i, deck]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMode("");
        toggle(false);
      }
      if (!expanded || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft") go(i - 1);
      if (e.key === "ArrowRight") go(i + 1);
      if (e.code === "Space" && (q?.answer >= 0 || note)) {
        e.preventDefault();
        setWriting(false);
        reveal(!show);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function download() {
    setBusy(true);
    try {
      await exportDeck(
        list,
        theme,
        list.map((_, j) => notes[keys[j]] ?? ""),
      );
    } catch {
      say("Export failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function open(view: string) {
    setWriting(false);
    reveal(false);
    setMode(view);
  }
  const navigation = (
    <div className="navigation">
      <div className="step">
        <button
          aria-label="Previous slide"
          disabled={!i}
          onClick={() => go(i - 1)}
        >
          <ChevronLeft />
        </button>
        <span>
          Slide {count ? i + 1 : 0} <em>of</em> {count}
        </span>
        <button
          aria-label="Next slide"
          disabled={i >= count - 1}
          onClick={() => go(i + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <button
        className="answer"
        role="switch"
        aria-checked={show}
        disabled={!q || (q.answer < 0 && !note)}
        onClick={() => {
          setWriting(false);
          reveal(!show);
        }}
      >
        {q && q.answer < 0
          ? note
            ? "Show explanation"
            : "No answer key"
          : "Show answer"}
        <span className="switch" />
      </button>
    </div>
  );
  return (
    <>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <span>
              <CodeXml />
            </span>
            PySlides
          </div>
          <div className="actions">
            <button
              className="guide"
              onClick={() => open("guide")}
              aria-label="Format guide"
            >
              <BookOpen />
              <b>Format guide</b>
            </button>
            <div className="divider" />
            <button
              className="outline"
              disabled={!q}
              onClick={() => open("present")}
            >
              <Play />
              Present
            </button>
            <button
              className="primary"
              disabled={!q || busy}
              onClick={download}
            >
              <Download />
              {busy ? "Exporting…" : "Export PPTX"}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>Python MCQ Slide Maker</h1>
            <p>Paste your MCQs in bulk and turn each question into a slide.</p>
          </div>
          {stored && (
            <small>
              <CloudCheck />
              Saved locally
            </small>
          )}
        </div>
        <div className="workspace">
          <section className="panel left">
            <div className="heading">
              <h2>
                <FileText />
                MCQ Input
              </h2>
              <button className="import" onClick={() => input.current?.click()}>
                <Upload />
                Import .txt
              </button>
              <input
                type="file"
                hidden
                accept=".txt,text/plain"
                ref={input}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file)
                    try {
                      setRaw(await file.text());
                      backup("");
                    } catch {
                      say("Could not read this file");
                    }
                }}
              />
            </div>
            <div className="edit">
              <textarea
                ref={editor}
                aria-label="Bulk MCQ input"
                placeholder={
                  "Paste your MCQs here…\n\n" + example.split("\n\n2.")[0]
                }
                spellCheck={false}
                value={raw}
                onChange={(e) => {
                  setRaw(e.target.value);
                  backup("");
                }}
              />
            </div>
            <div className="status">
              <span className={errors ? "warning" : ""}>
                {slides.length > 0 && <CheckCircle2 />}
                {slides.length} MCQ{slides.length === 1 ? "" : "s"} detected
                {errors ? ` · ${errors} incomplete` : ""}
              </span>
              {undo ? (
                <button
                  onClick={() => {
                    setRaw(undo);
                    backup("");
                  }}
                >
                  <Undo2 />
                  Undo
                </button>
              ) : (
                <button
                  disabled={!raw}
                  onClick={() => {
                    backup(raw);
                    setRaw("");
                    editor.current?.focus();
                  }}
                >
                  <Trash2 />
                  Clear
                </button>
              )}
            </div>
            <button
              className="primary generate"
              disabled={!raw.trim()}
              onClick={generate}
            >
              <Sparkles />
              Generate Slides
            </button>
          </section>
          <section className="panel right">
            <div className="heading">
              <h2>
                <Monitor />
                Slide Preview
              </h2>
              <div className="themes">
                <button
                  className="outline"
                  onClick={() => toggle(!menu)}
                  aria-expanded={menu}
                >
                  <i style={{ background: themes[theme][3] }} />
                  Theme
                  <ChevronDown />
                </button>
                {menu && (
                  <>
                    <div className="back" onClick={() => toggle(false)} />
                    <div className="dropdown">
                      {themes.map(([name, , , color], j) => (
                        <button
                          key={name}
                          onClick={() => {
                            setTheme(j);
                            toggle(false);
                          }}
                        >
                          <i style={{ background: color }} />
                          {name}
                          {j === theme && <Check />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <button
                aria-label="Expand preview"
                className="expand"
                onClick={() => open("expand")}
              >
                <Maximize />
              </button>
            </div>
            {board(false)}
            {navigation}
            <div ref={strip} className="strip">
              {list.map((item, j) => (
                <button
                  className={j === i ? "current" : ""}
                  key={j}
                  onClick={() => go(j)}
                  aria-label={"Slide " + (j + 1)}
                >
                  <Slide q={item} i={j} t={theme} small />
                  <span>{j + 1}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>
      {mode && (
        <div className={"overlay " + mode} onClick={() => setMode("")}>
          <div
            className="dialog"
            role="dialog"
            aria-modal
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close"
              onClick={() => setMode("")}
            >
              <X />
            </button>
            {expanded ? (
              <>
                {board(true)}
                {navigation}
              </>
            ) : (
              <>
                <h2>
                  <BookOpen />
                  Format guide
                </h2>
                <p>
                  Start each question on a new line. Put Python code below the
                  question, then list 2–8 choices, one per line. Use A) or A.
                  for labels.
                </p>
                <pre>{example.split("\n\n2.")[0]}</pre>
                <p>
                  Repeat for each MCQ. An optional Answer line enables answer
                  reveal and adds the key to PowerPoint speaker notes. Write an
                  explanation in the preview to include it in the notes. During
                  presentation, reveal it with the answer or click the writing
                  area to edit it live.
                </p>
                <p>
                  Select Generate Slides after editing to update the preview and
                  export.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    setMode("");
                    editor.current?.focus();
                  }}
                >
                  Got it
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </>
  );
}

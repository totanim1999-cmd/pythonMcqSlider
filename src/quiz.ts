export const example = `1. What is the output of this code?
print(2 ** 3)

A) 6
B) 8
C) 9
D) 5
Answer: B

2. Which of these is a mutable data type in Python?

A) Tuple
B) String
C) List
D) Integer
Answer: C

3. What is the output of this code?
print(len("Python"))

A) 5
B) 6
C) 7
D) Error
Answer: B

4. Which keyword is used to define a function in Python?

A) func
B) define
C) function
D) def
Answer: D

5. What is the output of this code?
print(10 // 3)

A) 3
B) 3.33
C) 4
D) 1
Answer: A`;
export type Quiz = {
  title: string;
  code: string;
  options: string[];
  answer: number;
};
export const letters = "ABCDEFGH";
export function parse(text: string) {
  const slides: Quiz[] = [];
  let lines: string[] = [],
    options: string[] = [],
    answer = -1,
    fence = false,
    errors = 0;
  function finish() {
    if (!lines.length && !options.length) return;
    let title = lines.shift() || "";
    if (
      !title ||
      options.length < 2 ||
      options.length > 8 ||
      options.some((o) => !o.trim())
    )
      errors++;
    else
      slides.push({
        title,
        code: lines.join("\n").replace(/^\n+/, "").trimEnd(),
        options,
        answer: answer < options.length ? answer : -1,
      });
    lines = [];
    options = [];
    answer = -1;
  }
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const s = raw.trim();
    if (s.startsWith("```")) {
      fence = !fence;
      continue;
    }
    if (fence) {
      lines.push(raw);
      continue;
    }
    if (!s || /^-{3,}$/.test(s)) continue;
    const key = s.match(
      /^(?:correct\s*)?(?:answer|ans|key|option)(?:\s*(?:is|option))?\s*[:.=-]?\s*\(?(.+)$/i,
    );
    const choice = s.match(
      /^\(?([a-h])\s*(?:[)]|[.:\-](?![a-z_]\w*\())\s*(.*)$/i,
    );
    const q = s.match(/^(?:(?:question|q)\s*\.?\s*)?\d+\s*[).:\-]\s*(.*)$/i);
    if (key && options.length) {
      const val = key[1].trim(),
        exact = options.findIndex((o) => o.toLowerCase() === val.toLowerCase());
      answer = /^[a-h](?:\b|[).])/i.test(val)
        ? letters.indexOf(val[0].toUpperCase())
        : exact;
      finish();
    } else if (
      choice &&
      (lines.length || options.length) &&
      choice[1].toUpperCase() === letters[options.length]
    )
      options.push(choice[2]);
    else if (
      q &&
      lines.length &&
      Number(s.match(/\d+/)?.[0]) === options.length + 1 &&
      (!options.length ? s.startsWith("1") : true) &&
      !/^q/i.test(s)
    )
      options.push(q[1]);
    else if (options.length || (q && !lines.length)) {
      finish();
      lines.push(q ? q[1] : s);
    } else lines.push(lines.length ? raw : s);
  }
  finish();
  return { slides, errors };
}
export const themes = [
  ["Cosmic Violet", "#10112e", "#251663", "#9864ff"],
  ["Ocean Blue", "#04162e", "#073e73", "#36cafe"],
  ["Emerald", "#041e24", "#084b49", "#34efbb"],
  ["Rose", "#230c29", "#601d54", "#ff77ad"],
];

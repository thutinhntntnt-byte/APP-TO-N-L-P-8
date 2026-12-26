import { createServer } from 'node:http';
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { curriculum as baseCurriculum } from './curriculum.mjs';
import { questions as baseQuestions } from './questions.mjs';

const DEFAULT_ENCOURAGEMENT = 'Mỗi bài Toán em tự mình suy nghĩ hôm nay là một bước tiến vững chắc cho ngày mai. Đừng ngại thử sai — cứ làm từng bước một, em chắc chắn sẽ làm được!';
const STORE_DIR = new URL('./data/', import.meta.url);
const STORE_FILE = new URL('./data/teacher-store.json', import.meta.url);
const STORE_TMP = new URL('./data/teacher-store.tmp.json', import.meta.url);

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
]);
const baseLessonsById = new Map(
  baseCurriculum.flatMap(chapter => chapter.lessons.map(lesson => [lesson.id, { ...lesson, chapterId: chapter.id }])),
);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const identity = /^[\p{L}\p{N}][\p{L}\p{N} ._/-]{0,59}$/u;
const sheetsUrl = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
function getSheetsConfig() {
  const url = typeof process.env.SHEETS_WEB_APP_URL === 'string' ? process.env.SHEETS_WEB_APP_URL.trim() : '';
  const token = typeof process.env.SHEETS_TOKEN === 'string' ? process.env.SHEETS_TOKEN.trim() : '';
  return { url, token, ready: sheetsUrl.test(url) && Boolean(token) };
}
const limits = new Map();
const teacherSessions = new Map();
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

let store = {
  auth: null,
  encouragement: '',
  lessonOverrides: {},
  customQuestions: [],
  nextQuestionId: 1001,
};
let persistChain = Promise.resolve();

async function loadStore() {
  try {
    const raw = await readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      if (parsed.auth && typeof parsed.auth.salt === 'string' && typeof parsed.auth.hash === 'string') {
        store.auth = { salt: parsed.auth.salt, hash: parsed.auth.hash };
      }
      if (typeof parsed.encouragement === 'string') store.encouragement = parsed.encouragement.slice(0, 500);
      if (parsed.lessonOverrides && typeof parsed.lessonOverrides === 'object' && !Array.isArray(parsed.lessonOverrides)) {
        store.lessonOverrides = parsed.lessonOverrides;
      }
      if (Array.isArray(parsed.customQuestions)) {
        store.customQuestions = parsed.customQuestions.filter(q =>
          q && Number.isInteger(q.id) && baseLessonsById.has(q.lesson)
          && typeof q.prompt === 'string' && typeof q.correct === 'string'
          && Array.isArray(q.options) && q.options.length === 4 && typeof q.explanation === 'string',
        );
      }
      if (Number.isInteger(parsed.nextQuestionId) && parsed.nextQuestionId >= 1001) {
        store.nextQuestionId = parsed.nextQuestionId;
      }
    }
  } catch {
    // No saved teacher overrides yet; use defaults.
  }
}

function saveStore() {
  const snapshot = JSON.stringify(store, null, 2);
  persistChain = persistChain.then(async () => {
    await mkdir(STORE_DIR, { recursive: true });
    await writeFile(STORE_TMP, snapshot, 'utf8');
    await rename(STORE_TMP, STORE_FILE);
  });
  return persistChain;
}

await loadStore();

function envTeacherPassword() {
  return typeof process.env.TEACHER_PASSWORD === 'string' ? process.env.TEACHER_PASSWORD.trim() : '';
}

function teacherAuthMode() {
  if (envTeacherPassword()) return 'env';
  if (store.auth) return 'claimed';
  return 'unconfigured';
}

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifySecretEqual(input, expected) {
  const a = createHash('sha256').update(input).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

function verifyTeacherPassword(password) {
  if (typeof password !== 'string' || !password.length || password.length > 128) return false;
  const envPass = envTeacherPassword();
  if (envPass) {
    return verifySecretEqual(password, envPass);
  }
  if (!store.auth) return false;
  try {
    const derived = scryptSync(password, store.auth.salt, 64);
    const stored = Buffer.from(store.auth.hash, 'hex');
    return derived.length === stored.length && timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function issueTeacherToken() {
  const now = Date.now();
  for (const [token, expiresAt] of teacherSessions) {
    if (expiresAt <= now) teacherSessions.delete(token);
  }
  const token = randomBytes(32).toString('hex');
  teacherSessions.set(token, now + SESSION_TTL_MS);
  return token;
}

function extractBearerToken(request) {
  const header = request.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

function requireTeacher(request) {
  const token = extractBearerToken(request);
  if (!token) return null;
  const expiresAt = teacherSessions.get(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    teacherSessions.delete(token);
    return null;
  }
  return token;
}

function getEncouragement() {
  return store.encouragement.trim() || DEFAULT_ENCOURAGEMENT;
}

function getEffectiveCurriculum() {
  return baseCurriculum.map(chapter => ({
    ...chapter,
    lessons: chapter.lessons.map(lesson => {
      const override = store.lessonOverrides[String(lesson.id)];
      if (!override) return { ...lesson, extraExercise: '' };
      return {
        ...lesson,
        summary: override.summary || lesson.summary,
        example: override.example || lesson.example,
        extraExercise: override.extraExercise || '',
      };
    }),
  }));
}

function getChapterQuestionBank(chapterId) {
  const chapter = baseCurriculum.find(item => item.id === chapterId);
  if (!chapter) return null;
  const lessonIds = new Set(chapter.lessons.map(lesson => lesson.id));
  const builtin = baseQuestions.filter(question => lessonIds.has(question.lesson));
  const custom = store.customQuestions.filter(question => lessonIds.has(question.lesson));
  return { builtin, custom, all: [...builtin, ...custom] };
}

function allowed(route, ip, maximum, totalMaximum) {
  const minute = Math.floor(Date.now() / 60000);
  for (const [key, entry] of limits) {
    if (entry.minute !== minute) limits.delete(key);
  }
  const key = route + ':' + ip;
  const global = route + ':total';
  const count = limits.get(key)?.count ?? 0;
  const total = limits.get(global)?.count ?? 0;
  if (count >= maximum || total >= totalMaximum) return false;
  limits.set(key, { minute, count: count + 1 });
  limits.set(global, { minute, count: total + 1 });
  return true;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

async function readBody(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 32000) {
      const error = new Error('Dữ liệu gửi lên quá dài.');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SyntaxError();
  return value;
}

function grade(body, bank) {
  const submitted = body.answers;
  if (!bank || !Array.isArray(submitted) || submitted.length !== 10) return null;
  const byId = new Map(bank.map(question => [question.id, question]));
  const seen = new Set();
  for (const item of submitted) {
    if (!item || seen.has(item.id) || !byId.has(item.id)) return null;
    const q = byId.get(item.id);
    if (item.choice !== null && !q.options.includes(item.choice)) return null;
    seen.add(item.id);
  }
  const review = submitted.map(({ id, choice }) => {
    const q = byId.get(id);
    return { id, lesson: q.lesson, prompt: q.prompt, choice, correct: q.correct, ok: choice === q.correct, explanation: q.explanation };
  });
  return { score: review.filter(item => item.ok).length, total: 10, review };
}

const allowedActivities = new Set(['Đăng nhập', 'Hỏi trợ lý', 'Câu hỏi lên lớp']);

async function postToSheets(payload) {
  const { url, token, ready } = getSheetsConfig();
  if (!ready) return false;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, ...payload }),
      signal: AbortSignal.timeout(17000),
    });
    return response.ok && (await response.json()).ok === true;
  } catch {
    return false;
  }
}

async function recordAttempt(body, result, chapter) {
  return postToSheets({
    id: body.attemptId,
    activity: 'Ôn luyện',
    student: body.student,
    className: body.className,
    chapter: chapter.id,
    title: 'Chương ' + chapter.id + ' · ' + chapter.title,
    score: result.score,
    details: result.review.map(item => 'Bài ' + item.lesson + ' • ' + (item.ok ? 'Đúng' : item.choice === null ? 'Bỏ trống' : 'Sai') + ' • ' + item.prompt).join('\n'),
  });
}

function sanitizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  const clean = [];
  for (const item of raw.slice(-10)) {
    if (!item || (item.role !== 'user' && item.role !== 'model') || typeof item.text !== 'string') continue;
    const text = item.text.trim();
    if (!text || text.length > 1200) continue;
    if (!clean.length && item.role !== 'user') continue;
    if (clean.length && clean[clean.length - 1].role === item.role) continue;
    clean.push({ role: item.role, text });
  }
  if (clean.length && clean[clean.length - 1].role === 'user') clean.pop();
  return clean;
}

async function askGemini(question, lesson, history = []) {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  if (!key || !/^[a-z0-9.-]+$/.test(model)) return null;
  const systemText = [
    'Bạn là trợ lý học Toán lớp 8 thân thiện, nói tiếng Việt, xưng hô gần gũi với học sinh. Chỉ hỗ trợ Toán lớp 8 và không hỏi thông tin định danh.',
    'Bài đang học: ' + lesson.title,
    'Kiến thức ôn tập: ' + lesson.summary,
    '',
    'QUY TẮC BẮT BUỘC KHI HỌC SINH HỎI BÀI HOẶC MUỐN BIẾT ĐÁP ÁN:',
    '1. KHÔNG BAO GIỜ đưa ngay đáp án cuối cùng, kết quả số/biểu thức cuối cùng, phương án trắc nghiệm đúng hay lời giải trọn vẹn, kể cả khi học sinh yêu cầu trực tiếp (như "cho đáp án đi", "giải hộ em", "kết quả bằng bao nhiêu") hoặc gửi đề bài hoàn chỉnh.',
    '2. Nếu học sinh chưa trình bày bài làm của mình, BẮT BUỘC hỏi lại rõ ràng xem em đã suy nghĩ hoặc làm đến bước nào rồi (và hỏi thêm nếu đề bài thiếu dữ kiện).',
    '3. Mỗi lượt chỉ đưa ra ĐÚNG MỘT gợi ý nhỏ cho bước tiếp theo (ví dụ: nhắc định lí/công thức liên quan hoặc đặt câu hỏi dẫn dắt cho bước kế tiếp), rồi dừng lại chờ học sinh trả lời.',
    '4. Khi học sinh trả lời bước đang làm: nếu đúng thì khen ngắn gọn rồi gợi ý bước kế tiếp; nếu chưa đúng thì chỉ nhẹ nhàng chỗ cần xem lại để em tự sửa, tuyệt đối không tính hộ hoặc làm thay.',
    '5. Chỉ xác nhận đáp án đúng sau khi CHÍNH HỌC SINH tự tính và đưa ra kết quả cuối cùng, rồi nhắc em kiểm tra lại điều kiện xác định, dấu hoặc đơn vị.',
    '6. Trình bày ngắn gọn bằng văn bản thường và kí hiệu Toán Unicode dễ đọc (như x², ·, ≠, √, −b/a). TUYỆT ĐỐI không dùng cú pháp LaTeX (không viết dấu $ hay \\frac).',
  ].join('\n');
  const contents = [
    ...history.map(turn => ({ role: turn.role, parts: [{ text: turn.text }] })),
    { role: 'user', parts: [{ text: question }] },
  ];
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: { maxOutputTokens: 850 },
      }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('\n').trim() || null;
  } catch {
    return null;
  }
}

createServer(async (request, response) => {
  function json(status, value) {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(JSON.stringify(value));
  }
  try {
    const url = new URL(request.url, 'http://localhost');
    const path = url.pathname;
    const ip = request.socket.remoteAddress || 'unknown';

    if (request.method === 'GET' && assets.has(path)) {
      const [file, type] = assets.get(path);
      const bytes = await readFile(new URL('./public/' + file, import.meta.url));
      response.writeHead(200, { 'content-type': type, 'x-content-type-options': 'nosniff' });
      return response.end(bytes);
    }

    if (request.method === 'GET' && path === '/api/course') {
      return json(200, {
        curriculum: getEffectiveCurriculum(),
        encouragement: getEncouragement(),
        defaultEncouragement: DEFAULT_ENCOURAGEMENT,
        teacherAuthMode: teacherAuthMode(),
      });
    }

    if (request.method === 'GET' && path === '/api/teacher/status') {
      const mode = teacherAuthMode();
      return json(200, { configured: mode !== 'unconfigured', mode });
    }

    if (request.method === 'POST' && path === '/api/teacher/setup') {
      if (!allowed(path, ip, 10, 30)) {
        return json(429, { error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau một phút.' });
      }
      if (teacherAuthMode() !== 'unconfigured') {
        return json(409, { error: 'Mã mật khẩu giáo viên đã được thiết lập trước đó.' });
      }
      const body = await readBody(request);
      const password = typeof body.password === 'string' ? body.password.trim() : '';
      if (password.length < 6 || password.length > 128) {
        return json(400, { error: 'Mã mật khẩu giáo viên cần từ 6 đến 128 kí tự.' });
      }
      store.auth = hashPassword(password);
      await saveStore();
      return json(200, { token: issueTeacherToken(), mode: 'claimed' });
    }

    if (request.method === 'POST' && path === '/api/teacher/login') {
      if (!allowed(path, ip, 15, 60)) {
        return json(429, { error: 'Thử quá nhiều lần. Vui lòng chờ một phút rồi thử lại.' });
      }
      if (teacherAuthMode() === 'unconfigured') {
        return json(409, { error: 'Chưa thiết lập mã mật khẩu giáo viên.' });
      }
      const body = await readBody(request);
      const password = typeof body.password === 'string' ? body.password.trim() : '';
      if (!verifyTeacherPassword(password)) {
        return json(401, { error: 'Mã mật khẩu giáo viên chưa đúng.' });
      }
      return json(200, { token: issueTeacherToken(), mode: teacherAuthMode() });
    }

    if (request.method === 'POST' && path === '/api/teacher/logout') {
      const token = extractBearerToken(request);
      if (token) teacherSessions.delete(token);
      return json(200, { ok: true });
    }

    if (path.startsWith('/api/teacher/')) {
      const token = requireTeacher(request);
      if (!token) return json(401, { error: 'Phiên giáo viên đã hết hạn hoặc chưa đăng nhập.' });
      if (!allowed('/api/teacher', ip, 60, 180)) {
        return json(429, { error: 'Có nhiều yêu cầu. Vui lòng thử lại sau một phút.' });
      }

      if (request.method === 'GET' && path === '/api/teacher/data') {
        return json(200, {
          encouragement: getEncouragement(),
          isCustomEncouragement: Boolean(store.encouragement.trim()),
          defaultEncouragement: DEFAULT_ENCOURAGEMENT,
          lessonOverrides: store.lessonOverrides,
          customQuestions: store.customQuestions,
          mode: teacherAuthMode(),
        });
      }

      if (request.method === 'POST' && path === '/api/teacher/encouragement') {
        const body = await readBody(request);
        if (body.reset === true) {
          store.encouragement = '';
          await saveStore();
          return json(200, { encouragement: getEncouragement(), isCustomEncouragement: false });
        }
        const text = typeof body.encouragement === 'string' ? body.encouragement.trim() : '';
        if (text.length < 5 || text.length > 500) {
          return json(400, { error: 'Lời khích lệ cần từ 5 đến 500 kí tự.' });
        }
        store.encouragement = text;
        await saveStore();
        return json(200, { encouragement: getEncouragement(), isCustomEncouragement: true });
      }

      if (request.method === 'POST' && path === '/api/teacher/lesson') {
        const body = await readBody(request);
        const lessonId = Number(body.lessonId);
        if (!Number.isInteger(lessonId) || !baseLessonsById.has(lessonId)) {
          return json(400, { error: 'Bài học không hợp lệ.' });
        }
        if (body.reset === true) {
          delete store.lessonOverrides[String(lessonId)];
          await saveStore();
          return json(200, { curriculum: getEffectiveCurriculum(), lessonOverrides: store.lessonOverrides });
        }
        const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
        const example = typeof body.example === 'string' ? body.example.trim() : '';
        const extraExercise = typeof body.extraExercise === 'string' ? body.extraExercise.trim() : '';
        if (summary.length < 5 || summary.length > 2000 || example.length < 5 || example.length > 2000 || extraExercise.length > 2000) {
          return json(400, { error: 'Kiến thức trọng tâm và ví dụ cần từ 5 đến 2.000 kí tự; bài tập bổ sung tối đa 2.000 kí tự.' });
        }
        store.lessonOverrides[String(lessonId)] = { summary, example, extraExercise };
        await saveStore();
        return json(200, { curriculum: getEffectiveCurriculum(), lessonOverrides: store.lessonOverrides });
      }

      if (request.method === 'POST' && path === '/api/teacher/question') {
        const body = await readBody(request);
        const lesson = Number(body.lesson);
        const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
        const correct = typeof body.correct === 'string' ? body.correct.trim() : '';
        const explanation = typeof body.explanation === 'string' ? body.explanation.trim() : '';
        const distractors = Array.isArray(body.distractors)
          ? body.distractors.map(item => (typeof item === 'string' ? item.trim() : ''))
          : [];
        if (!Number.isInteger(lesson) || !baseLessonsById.has(lesson)) {
          return json(400, { error: 'Hãy chọn bài học hợp lệ.' });
        }
        if (prompt.length < 5 || prompt.length > 500 || explanation.length < 3 || explanation.length > 600) {
          return json(400, { error: 'Câu hỏi cần từ 5 đến 500 kí tự và lời giải từ 3 đến 600 kí tự.' });
        }
        if (!correct || correct.length > 200 || distractors.length !== 3 || distractors.some(d => !d || d.length > 200)) {
          return json(400, { error: 'Cần nhập đầy đủ 1 đáp án đúng và 3 phương án nhiễu (mỗi phương án tối đa 200 kí tự).' });
        }
        const options = [correct, ...distractors];
        if (new Set(options).size !== 4) {
          return json(400, { error: 'Bốn phương án trả lời phải khác nhau.' });
        }
        if (store.customQuestions.length >= 200) {
          return json(400, { error: 'Đã đạt giới hạn 200 câu hỏi bổ sung.' });
        }
        const created = { id: store.nextQuestionId++, lesson, prompt, correct, options, explanation };
        store.customQuestions.unshift(created);
        await saveStore();
        return json(200, { question: created, customQuestions: store.customQuestions });
      }

      if (request.method === 'POST' && path === '/api/teacher/question/delete') {
        const body = await readBody(request);
        const id = Number(body.id);
        const before = store.customQuestions.length;
        store.customQuestions = store.customQuestions.filter(item => item.id !== id);
        if (store.customQuestions.length === before) {
          return json(404, { error: 'Không tìm thấy câu hỏi cần xóa.' });
        }
        await saveStore();
        return json(200, { customQuestions: store.customQuestions });
      }

      return json(404, { error: 'Không tìm thấy chức năng giáo viên.' });
    }

    if (request.method === 'GET' && path === '/api/quiz') {
      const bank = getChapterQuestionBank(Number(url.searchParams.get('chapter')));
      if (!bank) return json(404, { error: 'Chương này chưa có đề ôn.' });
      const chosenCustom = shuffle(bank.custom).slice(0, 10);
      const chosenBuiltin = shuffle(bank.builtin).slice(0, Math.max(0, 10 - chosenCustom.length));
      const publicItems = shuffle([...chosenCustom, ...chosenBuiltin]).map(({ id, prompt, options }) => ({
        id, prompt, options: shuffle(options),
      }));
      return json(200, { attemptId: globalThis.crypto.randomUUID(), questions: publicItems });
    }

    if (request.method === 'POST' && path === '/api/activity') {
      if (!allowed(path, ip, 60, 240)) {
        return json(429, { error: 'Có nhiều lượt truy cập. Em thử lại sau một phút nhé.' });
      }
      const body = await readBody(request);
      const student = typeof body.student === 'string' ? body.student.trim() : '';
      const className = typeof body.className === 'string' ? body.className.trim() : '';
      const activity = typeof body.activity === 'string' ? body.activity.trim() : '';
      if (!identity.test(student) || !identity.test(className) || !allowedActivities.has(activity)) {
        return json(400, { error: 'Thông tin hoạt động không hợp lệ.' });
      }
      const lessonInfo = body.lesson !== undefined ? baseLessonsById.get(Number(body.lesson)) : null;
      const details = typeof body.details === 'string' ? body.details.trim().slice(0, 1200) : '';
      if (!getSheetsConfig().ready) return json(200, { recorded: false });
      const recorded = await postToSheets({
        id: globalThis.crypto.randomUUID(),
        activity,
        student,
        className,
        chapter: lessonInfo ? lessonInfo.chapterId : '',
        title: lessonInfo ? 'Bài ' + lessonInfo.id + ' · ' + lessonInfo.title : '',
        score: '',
        details,
      });
      return json(200, { recorded });
    }

    if (request.method === 'POST' && ['/api/grade', '/api/submit', '/api/ask'].includes(path)) {
      const maximum = path === '/api/ask' ? 40 : 100;
      if (!allowed(path, ip, maximum, maximum * 3)) {
        return json(429, { error: 'Có nhiều lượt truy cập. Em thử lại sau một phút nhé.' });
      }
      const body = await readBody(request);
      if (path === '/api/ask') {
        const lesson = getEffectiveCurriculum().flatMap(chapter => chapter.lessons).find(item => item.id === body.lesson);
        const history = sanitizeHistory(body.history);
        const question = typeof body.question === 'string' ? body.question.trim() : '';
        const minLen = history.length > 0 ? 1 : 5;
        if (!lesson || question.length < minLen || question.length > 1200) {
          return json(400, { error: history.length > 0 ? 'Em hãy nhập câu trả lời từ 1 đến 1.200 kí tự.' : 'Em hãy nhập câu hỏi từ 5 đến 1.200 kí tự.' });
        }
        const answer = await askGemini(question, lesson, history);
        return json(200, {
          answer: answer || 'Em hãy cho biết em đã làm đến bước nào và xem lại kiến thức trọng tâm sau nhé:\n\n' + lesson.summary + '\n\nVí dụ cùng bài: ' + lesson.example,
          fallback: !answer,
        });
      }

      const chapter = baseCurriculum.find(item => item.id === body.chapter);
      const bank = getChapterQuestionBank(body.chapter);
      const result = grade(body, bank?.all);
      if (!chapter || !result || !uuid.test(body.attemptId)) return json(400, { error: 'Đề hoặc câu trả lời không hợp lệ.' });
      if (path === '/api/grade') return json(200, result);
      if (typeof body.student !== 'string' || typeof body.className !== 'string'
        || !identity.test(body.student) || !identity.test(body.className)) {
        return json(400, { error: 'Kiểm tra lại họ và tên và lớp. Mỗi mục tối đa 60 kí tự.' });
      }
      if (!getSheetsConfig().ready) return json(503, { error: 'Ứng dụng chưa kết nối Google Sheets.' });
      if (!await recordAttempt(body, result, chapter)) {
        return json(502, { error: 'Chưa nhận được xác nhận từ Google Sheets.' });
      }
      return json(200, { saved: true });
    }
    return json(404, { error: 'Không tìm thấy trang.' });
  } catch (error) {
    return json(error.status || (error instanceof SyntaxError ? 400 : 500), { error: error.status === 413 ? error.message : 'Ứng dụng chưa xử lí được yêu cầu. Em hãy thử lại.' });
  }
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log('Góc Toán 8 đang chạy.');
});

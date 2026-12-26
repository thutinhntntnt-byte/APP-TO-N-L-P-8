const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const paneNames = ['lesson', 'ask', 'quiz', 'notes'];
const state = {
  pane: 'lesson', chapter: 1, lesson: 1, user: null,
  encouragement: '', teacherOpen: false, teacherMode: 'unconfigured', teacherToken: null, teacherData: null,
  quizzes: new Map(), notes: [], pending: [], notices: new Map(), sending: new Set(), askVersion: 0, askHistory: [],
};
const fieldPattern = /^[\p{L}\p{N}][\p{L}\p{N} ._/-]{0,59}$/u;
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const currentChapter = () => state.curriculum.find(chapter => chapter.id === state.chapter);
const currentLesson = () => currentChapter().lessons.find(lesson => lesson.id === state.lesson);

function element(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}
function button(text, handler, className = 'secondary') {
  const item = element('button', text, className);
  item.type = 'button';
  item.addEventListener('click', handler);
  return item;
}
function restore(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function persist(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}
function restoreUser() {
  try {
    const value = JSON.parse(localStorage.getItem('goctoan-user'));
    if (value && typeof value.fullName === 'string' && typeof value.className === 'string'
      && fieldPattern.test(value.fullName.trim()) && fieldPattern.test(value.className.trim())) {
      return { fullName: value.fullName.trim(), className: value.className.trim() };
    }
  } catch {}
  return null;
}
function renderAuth() {
  const loggedIn = Boolean(state.user);
  const teacherOpen = state.teacherOpen;
  $('teacher-panel').hidden = !teacherOpen;
  $('encouragement-banner').hidden = teacherOpen;
  $('login-screen').hidden = teacherOpen || loggedIn;
  $('app-content').hidden = teacherOpen || !loggedIn;
  $('user-bar').hidden = !loggedIn;
  $('series-label').hidden = loggedIn;
  if (loggedIn) {
    $('user-badge').textContent = state.user.fullName + ' · Lớp ' + state.user.className;
    $('quiz-student-summary').textContent = 'Học sinh: ' + state.user.fullName + ' · Lớp: ' + state.user.className;
    if (!teacherOpen && state.curriculum && state.pane === 'lesson' && !$('simulation').hidden) drawSimulation();
  } else if (!teacherOpen) {
    $('login-message').textContent = '';
    $('login-form').elements.fullName.focus();
  }
}
function handleLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const fullName = form.elements.fullName.value.trim();
  const className = form.elements.className.value.trim();
  if (!fieldPattern.test(fullName) || !fieldPattern.test(className)) {
    $('login-message').textContent = 'Em hãy kiểm tra lại họ và tên và lớp. Có thể dùng chữ, số, dấu cách, dấu chấm, dấu gạch chéo, gạch ngang hoặc gạch dưới.';
    return;
  }
  state.user = { fullName, className };
  persist(localStorage, 'goctoan-user', state.user);
  $('login-message').textContent = '';
  renderAuth();
  logActivity('Đăng nhập');
  if (state.curriculum) {
    renderCourse();
    showPane('lesson');
  }
}
function logActivity(activity, extra = {}) {
  if (!state.user) return;
  fetch('/api/activity', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ student: state.user.fullName, className: state.user.className, activity, ...extra }),
  }).catch(() => {});
}
function handleLogout() {
  try { localStorage.removeItem('goctoan-user'); } catch {}
  state.user = null;
  state.quizzes.clear();
  $('quiz-message').textContent = '';
  resetAsk();
  $('login-form').reset();
  renderAuth();
}
async function api(path, body, token) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = 'Bearer ' + token;
  const response = await fetch(path, body === undefined
    ? { cache: 'no-store', headers }
    : { method: 'POST', headers, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'Chưa kết nối được với ứng dụng.');
    error.status = response.status;
    throw error;
  }
  return data;
}
function fill(select, entries, selected) {
  select.replaceChildren(...entries.map(([id, title]) => {
    const option = element('option', title);
    option.value = id;
    return option;
  }));
  select.value = selected;
}
function renderEncouragement() {
  if (state.encouragement) $('encouragement-text').textContent = state.encouragement;
}
function renderCourse() {
  renderEncouragement();
  const chapter = currentChapter();
  const lesson = currentLesson();
  fill($('volume'), [[1, 'Tập 1'], [2, 'Tập 2']], chapter.volume);
  fill($('chapter'), state.curriculum.filter(item => item.volume === chapter.volume).map(item => [item.id, 'Chương ' + item.id + ' · ' + item.title]), chapter.id);
  fill($('lesson-select'), chapter.lessons.map(item => [item.id, 'Bài ' + item.id + ' · ' + item.title]), lesson.id);
  const context = 'Bài ' + lesson.id + ' · ' + lesson.title;
  $('lesson-title').textContent = context;
  $('ask-context').textContent = context;
  $('note-context').textContent = context;
  $('quiz-context').textContent = 'Chương ' + chapter.id + ' · ' + chapter.title;
  $('summary').textContent = lesson.summary;
  $('example').textContent = lesson.example;
  const extra = lesson.extraExercise || '';
  $('extra-exercise-block').hidden = !extra;
  $('extra-exercise').textContent = extra;
  configureSimulation(lesson.id);
  renderQuiz();
  renderNotes();
}

function showPane(name) {
  if (!state.curriculum) return;
  state.pane = name;
  for (const pane of paneNames) $(pane).hidden = pane !== name;
  for (const item of all('[data-pane]')) {
    if (item.dataset.pane === name) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  $('lesson-label').hidden = name === 'quiz';
  if (name === 'quiz') renderQuiz();
  if (name === 'lesson' && !$('simulation').hidden) drawSimulation();
}
function setLesson(chapter, lesson) {
  state.chapter = chapter.id;
  state.lesson = lesson?.id ?? chapter.lessons[0].id;
  resetAsk();
  renderCourse();
}

async function startQuiz(event) {
  event.preventDefault();
  if (!state.user) {
    renderAuth();
    return;
  }
  const student = state.user.fullName;
  const className = state.user.className;
  if (!fieldPattern.test(student) || !fieldPattern.test(className)) {
    $('quiz-message').textContent = 'Em hãy kiểm tra lại họ và tên và lớp trước khi làm bài.';
    return;
  }
  const chapter = state.chapter;
  const start = event.currentTarget.querySelector('button');
  start.disabled = true;
  $('quiz-message').textContent = 'Đang mở đề…';
  try {
    const data = await api('/api/quiz?chapter=' + chapter);
    state.quizzes.set(chapter, { ...data, student, className, answers: new Map() });
    if (state.chapter === chapter) {
      $('quiz-message').textContent = '';
      renderQuiz();
      $('question-list').querySelector('input')?.focus();
    }
  } catch (error) {
    if (state.chapter === chapter) $('quiz-message').textContent = error.message;
  } finally {
    start.disabled = false;
  }
}

function renderQuiz() {
  const quiz = state.quizzes.get(state.chapter);
  $('quiz-start').hidden = Boolean(quiz);
  $('quiz-form').hidden = !quiz || Boolean(quiz.result);
  $('result').hidden = !quiz?.result;
  if (!quiz) {
    $('question-list').replaceChildren();
    $('result').replaceChildren();
  } else if (quiz.result) {
    renderResult(quiz);
  } else {
    $('quiz-form').querySelector('button').disabled = Boolean(quiz.grading);
    const groups = quiz.questions.map((q, index) => {
      const field = element('fieldset');
      field.append(element('legend', (index + 1) + '. ' + q.prompt));
      for (const [optionIndex, option] of q.options.entries()) {
        const label = element('label', undefined, 'option');
        const input = element('input');
        input.type = 'radio';
        input.name = 'q-' + q.id;
        input.checked = quiz.answers.get(q.id) === option;
        input.disabled = Boolean(quiz.grading);
        input.addEventListener('change', () => { quiz.answers.set(q.id, option); renderProgress(quiz); });
        label.append(input, element('span', String.fromCharCode(65 + optionIndex) + '. ' + option));
        field.append(label);
      }
      return field;
    });
    $('question-list').replaceChildren(...groups);
    renderProgress(quiz);
  }
  renderDelivery();
}
function renderProgress(quiz) {
  $('progress').value = quiz.answers.size;
  $('progress-label').textContent = quiz.answers.size + '/10';
}

async function gradeQuiz(event) {
  event.preventDefault();
  const chapter = state.chapter;
  const quiz = state.quizzes.get(chapter);
  if (!quiz || quiz.result || quiz.grading) return;
  if (quiz.answers.size < 10 && !confirm('Em còn ' + (10 - quiz.answers.size) + ' câu bỏ trống. Nộp bài ngay?')) return;
  quiz.grading = true;
  renderQuiz();
  const body = {
    chapter, attemptId: quiz.attemptId, student: quiz.student, className: quiz.className,
    answers: quiz.questions.map(q => ({ id: q.id, choice: quiz.answers.get(q.id) ?? null })),
  };
  try {
    quiz.result = await api('/api/grade', body);
    state.pending.push(body);
    const durable = persist(sessionStorage, 'goctoan-pending', state.pending);
    if (state.chapter === chapter) {
      $('quiz-message').textContent = durable ? '' : 'Tab này không lưu được lượt chờ gửi khi tải lại.';
      renderQuiz();
      if (state.pane === 'quiz') $('result').focus();
    }
    await deliver(body);
  } catch (error) {
    if (state.chapter === chapter) $('quiz-message').textContent = error.message;
  } finally {
    quiz.grading = false;
    if (state.chapter === chapter && !quiz.result) renderQuiz();
  }
}
function renderResult(quiz) {
  const { score, total, review } = quiz.result;
  const heading = element('h3', 'Kết quả của em');
  const scoreLabel = element('strong', score + '/' + total + ' điểm', 'score');
  const retry = button('Làm lại chương này', () => {
    state.quizzes.delete(state.chapter);
    $('quiz-message').textContent = '';
    renderQuiz();
    $('quiz-start').querySelector('button')?.focus();
  });
  const reviewItems = review.map((item, index) => {
    const card = element('article', undefined, item.ok ? 'review correct' : 'review');
    const heading = (index + 1) + '. ' + item.prompt;
    card.append(element('h3', heading), element('p', (item.ok ? 'Đúng' : item.choice === null ? 'Bỏ trống' : 'Chưa đúng') + ' · Em chọn: ' + (item.choice ?? 'Chưa trả lời')),
      element('p', 'Đáp án: ' + item.correct), element('p', item.explanation));
    if (!item.ok) {
      card.append(button('Ghi điều chưa hiểu', () => {
        const lesson = currentChapter().lessons.find(l => l.id === item.lesson);
        setLesson(currentChapter(), lesson);
        delete $('note-form').dataset.edit;
        $('note-input').value = 'Về câu “' + item.prompt + '”, em chưa hiểu ';
        showPane('notes');
        $('note-input').focus();
      }));
    }
    return card;
  });
  $('result').replaceChildren(heading, scoreLabel, ...reviewItems, retry);
}
async function deliver(body) {
  const id = body.attemptId;
  if (state.sending.has(id)) return;
  state.sending.add(id);
  state.notices.set(id, 'Đang gửi điểm cho giáo viên…');
  renderDelivery();
  try {
    const data = await api('/api/submit', body);
    if (!data.saved) throw new Error('Chưa có xác nhận nhận điểm.');
    state.pending = state.pending.filter(entry => entry.attemptId !== id);
    persist(sessionStorage, 'goctoan-pending', state.pending);
    state.notices.set(id, 'Đã gửi điểm cho giáo viên · Chương ' + body.chapter + '.');
  } catch (error) {
    state.notices.set(id, 'Chưa gửi được điểm. ' + error.message);
  } finally {
    state.sending.delete(id);
    renderDelivery();
  }
}
function renderDelivery() {
  const output = $('delivery');
  const rows = state.pending.map(body => {
    const row = element('div', undefined, 'send-item');
    const pendingMessage = state.notices.get(body.attemptId) || 'Điểm còn chờ gửi.';
    row.append(element('p', 'Chương ' + body.chapter + ' (' + body.student + ' · ' + body.className + ') · ' + pendingMessage));
    if (!state.sending.has(body.attemptId)) row.append(button('Gửi lại điểm', () => deliver(body)));
    return row;
  });
  const current = state.quizzes.get(state.chapter);
  const message = current && state.notices.get(current.attemptId);
  if (message?.startsWith('Đã gửi')) rows.unshift(element('p', message, 'send-item'));
  output.hidden = rows.length === 0;
  output.replaceChildren(...rows);
}

function resetAsk() {
  state.askVersion++;
  state.askHistory = [];
  const input = $('ask-input');
  input.value = '';
  input.minLength = 5;
  input.placeholder = 'Ví dụ: Em nên bắt đầu từ đâu để chứng minh hai tam giác đồng dạng?';
  $('ask-input-label').textContent = 'Câu hỏi của em';
  const submit = $('ask-submit');
  submit.textContent = 'Nhận gợi ý';
  submit.disabled = false;
  $('ai-output').hidden = true;
  $('ai-output').replaceChildren();
  $('ask-reset').hidden = true;
  $('ask-to-note').hidden = true;
}

function renderAsk(statusText) {
  const output = $('ai-output');
  const items = state.askHistory.map(turn => {
    const card = element('div', undefined, turn.role === 'user' ? 'chat-turn student' : 'chat-turn');
    card.append(element('span', turn.role === 'user' ? 'Em' : 'Trợ lý Toán 8', 'chat-role'), document.createTextNode(turn.text));
    return card;
  });
  if (statusText) items.push(element('p', statusText, 'chat-status'));
  output.hidden = items.length === 0;
  output.replaceChildren(...items);
}

async function ask(event) {
  event.preventDefault();
  const input = $('ask-input');
  const question = input.value.trim();
  if (!question) return;
  const history = state.askHistory.slice(-10);
  const version = ++state.askVersion;
  const submit = $('ask-submit');
  submit.disabled = true;
  renderAsk('Đang suy nghĩ gợi ý…');
  try {
    if (history.length === 0) logActivity('Hỏi trợ lý', { lesson: state.lesson, details: question });
    const data = await api('/api/ask', { question, lesson: state.lesson, history });
    if (version !== state.askVersion) return;
    const reply = (data.fallback ? 'Trợ lý AI đang chưa khả dụng. Em có thể xem lại kiến thức của bài này.\n\n' : '') + data.answer;
    state.askHistory.push({ role: 'user', text: question }, { role: 'model', text: reply });
    input.value = '';
    input.minLength = 1;
    input.placeholder = 'Nhập bước em vừa làm hoặc câu trả lời cho gợi ý trên…';
    $('ask-input-label').textContent = 'Trả lời gợi ý hoặc bước em đang làm';
    submit.textContent = 'Gửi bước tiếp theo';
    renderAsk();
    $('ask-reset').hidden = false;
    $('ask-to-note').hidden = false;
    const firstQuestion = state.askHistory.find(turn => turn.role === 'user')?.text || question;
    $('ask-to-note').onclick = () => {
      delete $('note-form').dataset.edit;
      $('note-input').value = firstQuestion;
      showPane('notes');
      $('note-input').focus();
    };
    input.focus();
  } catch (error) {
    if (version === state.askVersion) renderAsk(error.message);
  } finally {
    if (version === state.askVersion) submit.disabled = false;
  }
}

function renderNotes() {
  const list = $('note-list');
  if (!state.notes.length) {
    list.replaceChildren(element('p', 'Em chưa lưu câu hỏi nào.', 'muted'));
    return;
  }
  list.replaceChildren(...state.notes.map(note => {
    const card = element('article', undefined, 'note');
    card.append(element('h3', 'Bài ' + note.lesson + ' · ' + note.title), element('p', note.text));
    const edit = button('Sửa câu hỏi', () => {
      const chapter = state.curriculum.find(c => c.lessons.some(l => l.id === note.lesson));
      if (chapter) setLesson(chapter, chapter.lessons.find(l => l.id === note.lesson));
      $('note-input').value = note.text;
      $('note-form').dataset.edit = note.id;
      $('note-input').focus();
    });
    const remove = button('Xóa', () => {
      if (!confirm('Xóa câu hỏi đã lưu?')) return;
      state.notes = state.notes.filter(item => item.id !== note.id);
      if ($('note-form').dataset.edit === note.id) {
        delete $('note-form').dataset.edit;
        $('note-input').value = '';
      }
      const saved = persist(localStorage, 'goctoan-notes', state.notes);
      $('notes-message').textContent = saved ? 'Đã xóa câu hỏi.' : 'Trình duyệt chưa lưu được thay đổi.';
      renderNotes();
    });
    card.append(edit, remove);
    return card;
  }));
}

const simulations = new Map([
  [15, ['Thử thay đổi vị trí D và E', 'Tỉ lệ AD/AB (%)', 15, 85, 50, 'thales']],
  [16, ['Khám phá đường trung bình', 'Độ dài BC (cm)', 6, 22, 14, 'midline']],
  [17, ['Tỉ số hai đoạn do đường phân giác tạo ra', 'Tỉ lệ hình vẽ', 6, 16, 10, 'bisector']],
  [33, ['So sánh hai tam giác đồng dạng', 'Tỉ số phóng to (%)', 55, 145, 110, 'similar']],
  [34, ['So sánh các cạnh tương ứng', 'Tỉ số phóng to (%)', 55, 145, 110, 'similar']],
  [35, ['Kiểm tra định lí Pythagore', 'Độ dài AC (cm)', 3, 16, 8, 'pythagoras']],
  [36, ['So sánh hai tam giác vuông đồng dạng', 'Tỉ số phóng to (%)', 55, 145, 110, 'similar']],
  [37, ['Phóng to và thu nhỏ hình', 'Tỉ số phóng to (%)', 55, 145, 110, 'similar']],
  [38, ['Chiều cao và thể tích hình chóp tam giác đều', 'Chiều cao (cm)', 3, 15, 8, 'pyramid3']],
  [39, ['Chiều cao và thể tích hình chóp tứ giác đều', 'Chiều cao (cm)', 3, 15, 8, 'pyramid4']],
]);
function configureSimulation(lesson) {
  const sim = simulations.get(lesson);
  $('simulation').hidden = !sim;
  if (!sim) return;
  const [title, label, min, max, value] = sim;
  $('sim-title').textContent = title;
  $('sim-label').textContent = label;
  const control = $('sim-control');
  control.min = min;
  control.max = max;
  control.value = value;
  drawSimulation();
}
function drawSimulation() {
  const sim = simulations.get(state.lesson);
  if (!sim) return;
  const mode = sim[5];
  const value = Number($('sim-control').value);
  const canvas = $('diagram');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.font = 'bold 25px system-ui';
  const line = (points, color = '#433099', fill = null, dashed = false) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.setLineDash(dashed ? [8, 9] : []);
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const mark = (point, label, dx = 9, dy = -10) => {
    const [x, y] = point;
    ctx.fillStyle = '#2a195e';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(label, x + dx, y + dy);
  };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const unit = n => number.format(n);
  let details;
  if (mode === 'thales' || mode === 'midline' || mode === 'bisector') {
    const scale = mode === 'midline' ? 0.68 + value / 42 : mode === 'bisector' ? 0.65 + value / 30 : 1;
    const a = [283, 40];
    const b = [330 - 245 * scale, 305];
    const c = [330 + 245 * scale, 305];
    line([a, b, c], '#433099', '#f1edff');
    mark(a, 'A'); mark(b, 'B', -25, -8); mark(c, 'C', 8, 4);
    if (mode === 'bisector') {
      const ab = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const ac = Math.hypot(a[0] - c[0], a[1] - c[1]);
      const d = mix(b, c, ab / (ab + ac));
      line([a, d], '#08745c'); mark(d, 'D', -3, 30);
      const start = Math.atan2(c[1] - a[1], c[0] - a[0]);
      const middle = Math.atan2(d[1] - a[1], d[0] - a[0]);
      const end = Math.atan2(b[1] - a[1], b[0] - a[0]);
      ctx.strokeStyle = '#08745c';
      for (const [from, to] of [[start, middle], [middle, end]]) {
        ctx.beginPath(); ctx.arc(a[0], a[1], 42, from + .025, to - .025); ctx.stroke();
      }
      details = 'AD là phân giác. BD/DC = AB/AC ≈ ' + unit(ab / ac) + '.';
    } else {
      const k = mode === 'midline' ? 0.5 : value / 100;
      const d = mix(a, b, k), e = mix(a, c, k);
      line([d, e], '#08745c'); mark(d, 'D', -25, 0); mark(e, 'E');
      details = mode === 'midline'
        ? 'D và E là hai trung điểm. DE ∥ BC và DE = ' + unit(value / 2) + ' cm khi BC = ' + value + ' cm.'
        : 'DE ∥ BC. AD/AB = AE/AC = DE/BC = ' + unit(k) + '.';
    }
  } else if (mode === 'pythagoras') {
    const a = [145, 295], b = [145, 151], c = [145 + 24 * value, 295];
    line([a, b, c], '#433099', '#f1edff');
    line([[145, 277], [163, 277], [163, 295]], '#08745c');
    mark(a, 'A', -30, 0); mark(b, 'B', -15, -12); mark(c, 'C', 12, 8);
    const ab = 6;
    details = 'Góc A vuông. BC = √(' + unit(ab) + '² + ' + value + '²) ≈ ' + unit(Math.hypot(ab, value)) + ' cm.';
  } else if (mode === 'similar') {
    const k = value / 100;
    const first = [[75, 250], [75, 115], [245, 250]];
    const second = first.map(([x, y]) => [350 + (x - 75) * k, 250 + (y - 250) * k]);
    line(first, '#433099', '#f1edff');
    line(second, '#08745c', '#dcf8e9');
    first.forEach((p, i) => mark(p, 'ABC'[i], i === 2 ? 10 : -27, i === 0 ? 22 : -8));
    second.forEach((p, i) => mark(p, 'DEF'[i], i === 2 ? 10 : -27, i === 0 ? 22 : -8));
    details = 'Các góc tương ứng không đổi. DE/AB = EF/BC = FD/CA = ' + unit(k) + '.';
  } else {
    const triangle = mode === 'pyramid3';
    const base = triangle ? [[330, 240], [160, 298], [515, 298]] : [[187, 235], [467, 235], [520, 300], [135, 300]];
    const foot = base.reduce((sum, point) => [sum[0] + point[0] / base.length, sum[1] + point[1] / base.length], [0, 0]);
    const top = [foot[0], 220 - value * 11];
    line(base, '#433099', '#dcf8e9');
    base.forEach(point => line([top, point], '#433099'));
    line([top, foot], '#08745c', null, true);
    mark(top, 'S'); mark(foot, 'O', 10, 20);
    const baseArea = triangle ? 9 * Math.sqrt(3) : 36;
    details = 'Phác họa hình chóp có cạnh đáy 6 cm. Chiều cao SO = ' + value + ' cm. Thể tích ≈ ' + unit(baseArea * value / 3) + ' cm³.';
  }
  $('sim-values').textContent = details;
  canvas.setAttribute('aria-label', details);
}
function setStatus(id, text, isError = false) {
  const el = $(id);
  el.textContent = text;
  el.className = text ? (isError ? 'error' : 'success') : '';
}
function allLessonsFlat() {
  return (state.curriculum || []).flatMap(chapter => chapter.lessons);
}
function renderTeacherView() {
  const unlocked = Boolean(state.teacherToken);
  const needsSetup = !unlocked && state.teacherMode === 'unconfigured';
  const needsLogin = !unlocked && state.teacherMode !== 'unconfigured';
  $('teacher-setup-view').hidden = !needsSetup;
  $('teacher-login-view').hidden = !needsLogin;
  $('teacher-dashboard-view').hidden = !unlocked;
  if (needsSetup) $('teacher-setup-form').elements.password.focus();
  else if (needsLogin) $('teacher-login-form').elements.password.focus();
}
function populateTeacherLessonFields(lessonId) {
  const lesson = allLessonsFlat().find(item => item.id === Number(lessonId));
  if (!lesson) return;
  $('teacher-lesson-summary').value = lesson.summary;
  $('teacher-lesson-example').value = lesson.example;
  $('teacher-lesson-extra').value = lesson.extraExercise || '';
}
function renderTeacherQuestionList() {
  const list = $('teacher-question-list');
  const items = state.teacherData?.customQuestions || [];
  if (!items.length) {
    list.replaceChildren(element('p', 'Chưa có câu hỏi bổ sung nào.', 'muted'));
    return;
  }
  const byId = new Map(allLessonsFlat().map(lesson => [lesson.id, lesson]));
  list.replaceChildren(...items.map(q => {
    const lesson = byId.get(q.lesson);
    const card = element('article', undefined, 'teacher-q-item');
    card.append(
      element('p', 'Bài ' + q.lesson + (lesson ? ' · ' + lesson.title : ''), 'context'),
      element('p', q.prompt),
      element('p', 'Đáp án đúng: ' + q.correct),
      element('p', 'Giải thích: ' + q.explanation, 'muted'),
      button('Xóa câu hỏi', () => deleteTeacherQuestion(q.id)),
    );
    return card;
  }));
}
function renderTeacherDashboard() {
  if (!state.teacherData) return;
  $('teacher-encouragement-input').value = state.teacherData.encouragement || state.encouragement;
  const lessons = allLessonsFlat().map(lesson => [lesson.id, 'Bài ' + lesson.id + ' · ' + lesson.title]);
  const selectedLesson = Number($('teacher-lesson-select').value) || state.lesson || 1;
  const selectedQLesson = Number($('teacher-question-lesson').value) || state.lesson || 1;
  fill($('teacher-lesson-select'), lessons, selectedLesson);
  fill($('teacher-question-lesson'), lessons, selectedQLesson);
  populateTeacherLessonFields(selectedLesson);
  renderTeacherQuestionList();
}
async function loadTeacherData() {
  if (!state.teacherToken) return;
  try {
    state.teacherData = await api('/api/teacher/data', undefined, state.teacherToken);
    state.teacherMode = state.teacherData.mode || state.teacherMode;
    renderTeacherView();
    renderTeacherDashboard();
  } catch (error) {
    if (error.status === 401) {
      state.teacherToken = null;
      state.teacherData = null;
      renderTeacherView();
      setStatus('teacher-login-message', error.message, true);
    }
  }
}
async function openTeacherPanel() {
  state.teacherOpen = true;
  renderAuth();
  setStatus('teacher-setup-message', '', true);
  setStatus('teacher-login-message', '', true);
  try {
    const status = await api('/api/teacher/status');
    state.teacherMode = status.mode;
  } catch {}
  renderTeacherView();
  if (state.teacherToken) await loadTeacherData();
}
function closeTeacherPanel() {
  state.teacherOpen = false;
  renderAuth();
  if (state.curriculum) renderCourse();
}
async function handleTeacherSetup(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const password = form.elements.password.value.trim();
  const confirmPassword = form.elements.confirmPassword.value.trim();
  if (password.length < 6) {
    setStatus('teacher-setup-message', 'Mã mật khẩu cần ít nhất 6 kí tự.', true);
    return;
  }
  if (password !== confirmPassword) {
    setStatus('teacher-setup-message', 'Hai lần nhập mã mật khẩu chưa khớp.', true);
    return;
  }
  const btn = form.querySelector('button');
  btn.disabled = true;
  setStatus('teacher-setup-message', '');
  try {
    const data = await api('/api/teacher/setup', { password });
    state.teacherToken = data.token;
    state.teacherMode = data.mode;
    form.reset();
    await loadTeacherData();
  } catch (error) {
    setStatus('teacher-setup-message', error.message, true);
  } finally {
    btn.disabled = false;
  }
}
async function handleTeacherLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const password = form.elements.password.value.trim();
  const btn = form.querySelector('button');
  btn.disabled = true;
  setStatus('teacher-login-message', '');
  try {
    const data = await api('/api/teacher/login', { password });
    state.teacherToken = data.token;
    state.teacherMode = data.mode;
    form.reset();
    await loadTeacherData();
  } catch (error) {
    setStatus('teacher-login-message', error.message, true);
  } finally {
    btn.disabled = false;
  }
}
async function handleTeacherLogout() {
  const token = state.teacherToken;
  state.teacherToken = null;
  state.teacherData = null;
  renderTeacherView();
  if (token) {
    try { await api('/api/teacher/logout', {}, token); } catch {}
  }
}
async function teacherPost(path, body, statusId, onSuccess) {
  setStatus(statusId, '');
  try {
    const data = await api(path, body, state.teacherToken);
    onSuccess(data);
  } catch (error) {
    if (error.status === 401) {
      state.teacherToken = null;
      state.teacherData = null;
      renderTeacherView();
      setStatus('teacher-login-message', error.message, true);
      return;
    }
    setStatus(statusId, error.message, true);
  }
}
async function saveTeacherEncouragement(event) {
  event.preventDefault();
  const encouragement = $('teacher-encouragement-input').value.trim();
  await teacherPost('/api/teacher/encouragement', { encouragement }, 'teacher-encouragement-message', data => {
    state.encouragement = data.encouragement;
    if (state.teacherData) state.teacherData.encouragement = data.encouragement;
    renderEncouragement();
    setStatus('teacher-encouragement-message', 'Đã cập nhật lời khích lệ cho học sinh.');
  });
}
async function resetTeacherEncouragement() {
  await teacherPost('/api/teacher/encouragement', { reset: true }, 'teacher-encouragement-message', data => {
    state.encouragement = data.encouragement;
    if (state.teacherData) state.teacherData.encouragement = data.encouragement;
    $('teacher-encouragement-input').value = data.encouragement;
    renderEncouragement();
    setStatus('teacher-encouragement-message', 'Đã khôi phục lời khích lệ mặc định.');
  });
}
async function saveTeacherLesson(event) {
  event.preventDefault();
  const lessonId = Number($('teacher-lesson-select').value);
  const summary = $('teacher-lesson-summary').value.trim();
  const example = $('teacher-lesson-example').value.trim();
  const extraExercise = $('teacher-lesson-extra').value.trim();
  await teacherPost('/api/teacher/lesson', { lessonId, summary, example, extraExercise }, 'teacher-lesson-message', data => {
    state.curriculum = data.curriculum;
    if (state.teacherData) state.teacherData.lessonOverrides = data.lessonOverrides;
    renderCourse();
    populateTeacherLessonFields(lessonId);
    setStatus('teacher-lesson-message', 'Đã lưu cập nhật cho Bài ' + lessonId + '.');
  });
}
async function resetTeacherLesson() {
  const lessonId = Number($('teacher-lesson-select').value);
  await teacherPost('/api/teacher/lesson', { lessonId, reset: true }, 'teacher-lesson-message', data => {
    state.curriculum = data.curriculum;
    if (state.teacherData) state.teacherData.lessonOverrides = data.lessonOverrides;
    renderCourse();
    populateTeacherLessonFields(lessonId);
    setStatus('teacher-lesson-message', 'Đã khôi phục nội dung gốc của Bài ' + lessonId + '.');
  });
}
async function addTeacherQuestion(event) {
  event.preventDefault();
  const lesson = Number($('teacher-question-lesson').value);
  const prompt = $('teacher-q-prompt').value.trim();
  const correct = $('teacher-q-correct').value.trim();
  const distractors = [$('teacher-q-d1').value.trim(), $('teacher-q-d2').value.trim(), $('teacher-q-d3').value.trim()];
  const explanation = $('teacher-q-explanation').value.trim();
  await teacherPost('/api/teacher/question', { lesson, prompt, correct, distractors, explanation }, 'teacher-question-message', data => {
    if (state.teacherData) state.teacherData.customQuestions = data.customQuestions;
    $('teacher-q-prompt').value = '';
    $('teacher-q-correct').value = '';
    $('teacher-q-d1').value = '';
    $('teacher-q-d2').value = '';
    $('teacher-q-d3').value = '';
    $('teacher-q-explanation').value = '';
    renderTeacherQuestionList();
    setStatus('teacher-question-message', 'Đã thêm câu hỏi mới vào ngân hàng đề của Bài ' + lesson + '.');
  });
}
async function deleteTeacherQuestion(id) {
  await teacherPost('/api/teacher/question/delete', { id }, 'teacher-question-message', data => {
    if (state.teacherData) state.teacherData.customQuestions = data.customQuestions;
    renderTeacherQuestionList();
    setStatus('teacher-question-message', 'Đã xóa câu hỏi bổ sung.');
  });
}

async function boot() {
  state.user = restoreUser();
  renderAuth();
  try {
    const data = await api('/api/course');
    state.curriculum = data.curriculum;
    state.encouragement = data.encouragement || '';
    state.teacherMode = data.teacherAuthMode || 'unconfigured';
    state.notes = restore(localStorage, 'goctoan-notes');
    state.pending = restore(sessionStorage, 'goctoan-pending');
    $('boot').hidden = true;
    $('picker').hidden = false;
    renderCourse();
    showPane('lesson');
  } catch {
    $('boot').textContent = 'Chưa tải được nội dung. ';
    $('boot').append(button('Thử lại', boot));
  }
}
$('login-form').addEventListener('submit', handleLogin);
$('logout-btn').addEventListener('click', handleLogout);
$('teacher-open-btn').addEventListener('click', openTeacherPanel);
$('teacher-close-btn').addEventListener('click', closeTeacherPanel);
$('teacher-setup-form').addEventListener('submit', handleTeacherSetup);
$('teacher-login-form').addEventListener('submit', handleTeacherLogin);
$('teacher-logout-btn').addEventListener('click', handleTeacherLogout);
$('teacher-encouragement-form').addEventListener('submit', saveTeacherEncouragement);
$('teacher-encouragement-reset').addEventListener('click', resetTeacherEncouragement);
$('teacher-lesson-select').addEventListener('change', event => {
  setStatus('teacher-lesson-message', '');
  populateTeacherLessonFields(event.target.value);
});
$('teacher-lesson-form').addEventListener('submit', saveTeacherLesson);
$('teacher-lesson-reset').addEventListener('click', resetTeacherLesson);
$('teacher-question-form').addEventListener('submit', addTeacherQuestion);
all('[data-pane], [data-jump]').forEach(item => item.addEventListener('click', () => showPane(item.dataset.pane || item.dataset.jump)));
$('volume').addEventListener('change', event => setLesson(state.curriculum.find(chapter => chapter.volume === Number(event.target.value))));
$('chapter').addEventListener('change', event => {
  $('quiz-message').textContent = '';
  setLesson(state.curriculum.find(chapter => chapter.id === Number(event.target.value)));
});
$('lesson-select').addEventListener('change', event => setLesson(currentChapter(), currentChapter().lessons.find(lesson => lesson.id === Number(event.target.value))));
$('quiz-start').addEventListener('submit', startQuiz);
$('quiz-form').addEventListener('submit', gradeQuiz);
$('ask-form').addEventListener('submit', ask);
$('ask-reset').addEventListener('click', () => { resetAsk(); $('ask-input').focus(); });
$('note-form').addEventListener('submit', event => {
  event.preventDefault();
  const text = $('note-input').value.trim();
  if (!text) return;
  const lesson = currentLesson();
  const isNew = !event.currentTarget.dataset.edit;
  const note = { id: event.currentTarget.dataset.edit || crypto.randomUUID(), lesson: lesson.id, title: lesson.title, text };
  state.notes = [note, ...state.notes.filter(entry => entry.id !== note.id)];
  const saved = persist(localStorage, 'goctoan-notes', state.notes);
  if (isNew) logActivity('Câu hỏi lên lớp', { lesson: lesson.id, details: text });
  $('notes-message').textContent = saved ? 'Đã lưu câu hỏi.' : 'Trình duyệt chưa lưu được câu hỏi. Em hãy sao chép lại trước khi rời trang.';
  delete event.currentTarget.dataset.edit;
  $('note-input').value = '';
  renderNotes();
});
$('sim-control').addEventListener('input', drawSimulation);
boot();

// Hi Chinese — HSK 3.0 Cấp 2 Master Application Controller (Isolated HSK 2 Edition)

const STREAK_KEY = 'hsk2_word_streaks_v1';
const THEME_KEY  = 'hsk2_theme_v1';
const SCALE_KEY  = 'hsk2_hanzi_scale_v1';
const FONT_KEY   = 'hsk2_hanzi_font_v1';
const PREFS_KEY  = 'hsk2_user_prefs_v1';

const HANZI_FONT_MAP = {
    wenkai: {
        label: 'Khải Thư Tập Viết (LXGW WenKai)',
        stack: '"LXGW WenKai Local", "SimKai Local", "Kaiti SC", "KaiTi", serif',
        spacing: '0.10em'
    },
    klee: {
        label: 'Viết Tay Bút Nước (Klee One)',
        stack: '"Klee One Local", "LXGW WenKai Local", "SimKai Local", serif',
        spacing: '0.09em'
    },
    simkai: {
        label: 'Khải Thư Giáo Khoa (KaiTi / 楷体)',
        stack: '"SimKai Local", "LXGW WenKai Local", "KaiTi", serif',
        spacing: '0.11em'
    },
    mashan: {
        label: 'Bút Lông Tự Nhiên (Ma Shan Zheng)',
        stack: '"Ma Shan Zheng Local", "LXGW WenKai Local", "SimKai Local", serif',
        spacing: '0.12em'
    }
};

const MODE_META = {
    dialogue: { title: '🎙️ Hội Thoại', desc: '60 bài khóa chuẩn giáo trình New HSK 2 • Chạm vào bất kỳ chữ Hán nào để xem nét viết & bộ thủ' },
    list:     { title: '📖 Từ Vựng', desc: '214 mục từ vựng chuẩn sách • Chiết tự bộ thủ, từ loại, ví dụ & tập viết chấm nét' },
    flash:    { title: '🗂️ Thẻ Từ', desc: 'Lật thẻ ghi nhớ thông minh • Đạt 5 lần đúng liên tiếp = Đã thuộc' },
    match:    { title: '🧩 Nối Từ', desc: 'Phản xạ ghép nhanh Chữ Hán — Pinyin — Nghĩa tiếng Việt' },
    quiz:     { title: '📝 Trắc Nghiệm Chữ', desc: 'Nhìn chữ đoán Pinyin & Nghĩa • Sai dừng lại phân tích bộ thủ' },
    sentence: { title: '🧱 Ghép Câu', desc: 'Rèn 45 điểm ngữ pháp New HSK 2 qua 75 câu mẫu trọng tâm' }
};

// ===== LƯU TRỮ TIẾN ĐỘ 5 LẦN ĐÚNG (CÔ LẬP RIÊNG HSK 2) =====
let wordStreaks = {};
try {
    wordStreaks = JSON.parse(localStorage.getItem(STREAK_KEY) || '{}') || {};
} catch (e) {
    wordStreaks = {};
}

function saveStreaks() {
    localStorage.setItem(STREAK_KEY, JSON.stringify(wordStreaks));
}
function getStreak(hanzi) { return Number(wordStreaks[hanzi]) || 0; }
function recordSuccess(hanzi) {
    wordStreaks[hanzi] = getStreak(hanzi) + 1;
    saveStreaks();
    updateStats();
}
function recordFailure(hanzi) {
    wordStreaks[hanzi] = 0;
    saveStreaks();
    updateStats();
}
function isMastered(hanzi) { return getStreak(hanzi) >= 5; }

function isExtendedWord(h) { return String(h || '').startsWith('*'); }
function displayHanzi(h) { return String(h || '').replace(/^\*+/, ''); }
function pureHanziChars(h) {
    return [...String(h || '')].filter(ch => /[\u4e00-\u9fff]/.test(ch));
}

// Quản lý Timer
let pendingTimers = [];
function scheduleTimer(fn, ms) {
    const id = setTimeout(() => {
        pendingTimers = pendingTimers.filter(t => t !== id);
        fn();
    }, ms);
    pendingTimers.push(id);
    return id;
}
function clearAllTimers() {
    pendingTimers.forEach(id => clearTimeout(id));
    pendingTimers = [];
}

// ===== THEME, FONT CHỮ VIẾT TAY & CỠ CHỮ =====
function getWriterColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return isDark
        ? { strokeColor: '#f1f5f9', radicalColor: '#2dd4bf', outlineColor: '#475569', drawingColor: '#14b8a6', highlightColor: '#fbbf24' }
        : { strokeColor: '#0f172a', radicalColor: '#0d9488', outlineColor: '#cbd5e1', drawingColor: '#0f766e', highlightColor: '#f59e0b' };
}

let isInitializingApp = true;

function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem(THEME_KEY, t);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.innerHTML = t === 'dark' ? '☀️ <span>Đang bật Tối (Chuyển Sáng)</span>' : '🌙 <span>Đang bật Sáng (Chuyển Tối)</span>';

    const sModal = document.getElementById('strokeDetailModal');
    if (sModal && !sModal.classList.contains('hidden') && currentModalIndex >= 0) {
        replayModalStroke();
    }
    const rModal = document.getElementById('radicalDetailModal');
    if (rModal && !rModal.classList.contains('hidden') && currentRadModalIndex >= 0) {
        replayRadicalModalStroke();
    }
    if (typeof StrokeInspector !== 'undefined' && StrokeInspector.isOpen()) {
        StrokeInspector.replay();
    }
    saveUserPreferences();
}

function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
}

function applyHanziFont(fontKey) {
    const cfg = HANZI_FONT_MAP[fontKey] ? fontKey : 'wenkai';
    const meta = HANZI_FONT_MAP[cfg];
    document.documentElement.style.setProperty('--hanzi-font', meta.stack);
    document.documentElement.style.setProperty('--hanzi-spacing', meta.spacing);
    localStorage.setItem(FONT_KEY, cfg);

    document.querySelectorAll('.hanzi-font-select').forEach(sel => {
        if (sel.value !== cfg) sel.value = cfg;
    });
    saveUserPreferences();
}

let currentHanziScale = parseFloat(localStorage.getItem(SCALE_KEY) || '1.05');
if (isNaN(currentHanziScale) || currentHanziScale < 0.8 || currentHanziScale > 1.45) currentHanziScale = 1.05;

function applyHanziScale(val) {
    currentHanziScale = Math.round(Math.min(1.45, Math.max(0.8, val)) * 100) / 100;
    document.documentElement.style.setProperty('--hanzi-scale', String(currentHanziScale));
    localStorage.setItem(SCALE_KEY, String(currentHanziScale));
    const lbl = document.getElementById('settingsScaleValue');
    if (lbl) lbl.textContent = Math.round(currentHanziScale * 100) + '%';
    saveUserPreferences();
}
function adjustHanziScale(delta) {
    applyHanziScale(currentHanziScale + delta);
}

function openSettingsModal() {
    const modal = document.getElementById('settingsModal');
    if (modal) modal.classList.remove('hidden');
}
function closeSettingsModal(e) {
    if (e && e.target !== document.getElementById('settingsModal')) return;
    const modal = document.getElementById('settingsModal');
    if (modal) modal.classList.add('hidden');
}

// ===== AUTO-SAVE CÀI ĐẶT & BÀI HỌC =====
function getCurrentPreferencesSnapshot() {
    const gChecked = (id, defVal) => {
        const el = document.getElementById(id);
        return el ? Boolean(el.checked) : defVal;
    };
    const gVal = (id, defVal) => {
        const el = document.getElementById(id);
        return el ? el.value : defVal;
    };
    return {
        mode: currentMode || 'dialogue',
        lessons: [...selectedLessonsSet].sort((a, b) => a - b),
        theme: document.documentElement.getAttribute('data-theme') || 'light',
        font: localStorage.getItem(FONT_KEY) || 'wenkai',
        scale: currentHanziScale,
        strokeOrderMode: Boolean(strokeOrderMode),
        autoAudio: gChecked('autoAudioToggle', true),
        dlgSpeed: gVal('dialogueSpeedSelect', '1.0'),
        dlgShowPinyin: gChecked('dlgShowPinyin', true),
        dlgShowMeaning: gChecked('dlgShowMeaning', true),
        dlgShowContext: gChecked('dlgShowContext', true),
        dlgLoop: Boolean(dialogueLoopEnabled),
        matchMode: gVal('matchModeSelect', 'hanzi_vi')
    };
}

function saveUserPreferences() {
    if (isInitializingApp) return;
    try {
        const snap = getCurrentPreferencesSnapshot();
        localStorage.setItem(PREFS_KEY, JSON.stringify(snap));
    } catch (e) {}
}

function loadSavedPreferencesObject() {
    try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') return parsed;
        }
    } catch (e) {}
    return null;
}

function applyPreferencesObjectToUI(prefs) {
    if (!prefs || typeof prefs !== 'object') return;

    if (Array.isArray(prefs.lessons)) {
        const validLessons = prefs.lessons
            .map(n => parseInt(n, 10))
            .filter(n => !isNaN(n) && n >= 1 && n <= 15);
        selectedLessonsSet = new Set(validLessons);
        document.querySelectorAll('#lessonCheckboxContainer input[type="checkbox"]').forEach(cb => {
            cb.checked = selectedLessonsSet.has(parseInt(cb.value, 10));
        });
    }

    if (prefs.font && HANZI_FONT_MAP[prefs.font]) applyHanziFont(prefs.font);
    if (typeof prefs.scale === 'number') applyHanziScale(prefs.scale);
    if (prefs.theme) applyTheme(prefs.theme);

    if (typeof prefs.strokeOrderMode === 'boolean') {
        strokeOrderMode = prefs.strokeOrderMode;
        const scb = document.getElementById('strokeModeCheckbox');
        if (scb) scb.checked = strokeOrderMode;
    }

    const setCheck = (id, val) => {
        const el = document.getElementById(id);
        if (el && typeof val === 'boolean') el.checked = val;
    };
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined && val !== null) el.value = String(val);
    };

    setCheck('autoAudioToggle', prefs.autoAudio);
    setVal('dialogueSpeedSelect', prefs.dlgSpeed);
    setCheck('dlgShowPinyin', prefs.dlgShowPinyin);
    setCheck('dlgShowMeaning', prefs.dlgShowMeaning);
    setCheck('dlgShowContext', prefs.dlgShowContext);
    if (typeof prefs.dlgLoop === 'boolean') {
        dialogueLoopEnabled = prefs.dlgLoop;
        updateDialogueLoopBtnUI();
    }
    setVal('matchModeSelect', prefs.matchMode);

    if (prefs.mode && MODE_META[prefs.mode]) {
        currentMode = prefs.mode;
    }
}

// ===== TRẠNG THÁI ỨNG DỤNG =====
let selectedLessonsSet = new Set([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]);
let currentFiltered = [];
let currentDisplayedList = [];
let filteredSentences = [];
let queue = [];
let isFlipped = false;
let strokeOrderMode = false;
let currentQuizWord = null;
let sentIndex = 0;
let selectedChips = [];
let availableChips = [];
let currentMode = 'dialogue';

function speakText(text, rate = 1.0, onFinish = null, lessonHint = null) {
    AudioEngine.speakWord(text, lessonHint, rate, onFinish);
}
function speakCurrent() {
    if (queue.length > 0) speakText(queue[0].h, 1.0, null, queue[0].l);
}

// ===== MOBILE SIDEBAR DRAWER =====
function toggleMobileSidebar(forceOpen) {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (!sidebar || !backdrop) return;
    const open = typeof forceOpen === 'boolean' ? forceOpen : !sidebar.classList.contains('mobile-open');
    sidebar.classList.toggle('mobile-open', open);
    backdrop.classList.toggle('hidden', !open);
}

// ===== BỘ LỌC BÀI HỌC =====
function toggleFilterDrawer() {
    const drawer = document.getElementById('filterDrawer');
    if (drawer) drawer.classList.toggle('hidden');
}
function openFilterDrawer() {
    const drawer = document.getElementById('filterDrawer');
    if (drawer) drawer.classList.remove('hidden');
}

function updateToggleAllLessonsBtnLabel() {
    const btn = document.getElementById('toggleAllLessonsBtn');
    if (!btn) return;
    const cbs = Array.from(document.querySelectorAll('#lessonCheckboxContainer input[type="checkbox"]'));
    const allChecked = cbs.length > 0 && cbs.every(cb => cb.checked);
    btn.innerHTML = allChecked ? '☐ Hủy chọn tất cả' : '☑️ Chọn tất cả';
}

function initFilterControls() {
    const cbContainer = document.getElementById('lessonCheckboxContainer');
    if (!cbContainer) return;
    cbContainer.innerHTML = '';

    for (let i = 1; i <= 15; i++) {
        const label = document.createElement('label');
        label.className = 'lesson-check-item';
        label.title = lessonTitles[i] || `Bài ${i}`;
        const isChecked = selectedLessonsSet.has(i);
        label.innerHTML = `<input type="checkbox" value="${i}" onchange="applyCustomFilter()" ${isChecked ? 'checked' : ''}> Bài ${i}`;
        cbContainer.appendChild(label);
    }
    updateToggleAllLessonsBtnLabel();
}

function toggleAllLessons() {
    const cbs = Array.from(document.querySelectorAll('#lessonCheckboxContainer input[type="checkbox"]'));
    const allChecked = cbs.length > 0 && cbs.every(cb => cb.checked);
    const nextState = !allChecked;
    cbs.forEach(cb => { cb.checked = nextState; });
    applyCustomFilter();
}

function buildLessonSummaryText(lessonsArr) {
    if (lessonsArr.length === 0) return 'Chưa chọn bài';
    if (lessonsArr.length === 15) return 'Tất cả 15 bài';
    if (lessonsArr.length === 1) return `Bài ${lessonsArr[0]}`;
    let contiguous = true;
    for (let i = 1; i < lessonsArr.length; i++) {
        if (lessonsArr[i] !== lessonsArr[i - 1] + 1) { contiguous = false; break; }
    }
    if (contiguous) return `Bài ${lessonsArr[0]}–${lessonsArr[lessonsArr.length - 1]}`;
    return lessonsArr.length <= 4 ? `Bài ${lessonsArr.join(', ')}` : `${lessonsArr.length} bài`;
}

function applyCustomFilter() {
    stopFullDialogue();
    clearAllTimers();

    const selectedLessons = new Set();
    document.querySelectorAll('#lessonCheckboxContainer input[type="checkbox"]:checked').forEach(cb => {
        selectedLessons.add(parseInt(cb.value, 10));
    });

    selectedLessonsSet = selectedLessons;
    const sortedLessons = [...selectedLessons].sort((a, b) => a - b);

    currentFiltered = vocabData.filter(item => selectedLessons.has(item.l));
    queue = currentFiltered.filter(x => !isMastered(x.h)).sort(() => Math.random() - 0.5);

    const summaryText = buildLessonSummaryText(sortedLessons);
    const pill = document.getElementById('filterSummaryPill');
    if (pill) pill.innerText = `📚 ${summaryText} (${currentFiltered.length}) ▾`;
    const rBadge = document.getElementById('rangeWordCountBadge');
    if (rBadge) rBadge.innerText = `${summaryText} • ${currentFiltered.length} từ`;

    updateToggleAllLessonsBtnLabel();
    saveUserPreferences();

    filteredSentences = sentenceData.filter(s => selectedLessons.has(s.l));
    sentIndex = 0;

    updateStats();
    renderDialogues(selectedLessons);
    filterListSearch();
    renderFlashcard();
    renderMatchingGame();
    renderQuiz();
    renderSentence();
}

function resetStreakOfFiltered() {
    if (currentFiltered.length === 0) return;
    if (confirm(`Reset tiến độ (đưa số lần đúng về 0) cho ${currentFiltered.length} từ trong các bài đang chọn?`)) {
        currentFiltered.forEach(it => { wordStreaks[it.h] = 0; });
        saveStreaks();
        applyCustomFilter();
    }
}

function updateStats() {
    const total = currentFiltered.length;
    const masteredCount = currentFiltered.filter(x => isMastered(x.h)).length;
    const unmasteredCount = total - masteredCount;
    const pct = total > 0 ? Math.round((masteredCount / total) * 100) : 0;

    document.getElementById('statRemaining').innerText = `Chưa thuộc: ${unmasteredCount}`;
    document.getElementById('statMastered').innerText = `Đã thuộc: ${masteredCount}/${total}`;
    document.getElementById('statPercent').innerText = `${pct}%`;
    document.getElementById('progressBarFill').style.width = `${pct}%`;
}

// ===== CHẾ ĐỘ 1: HỘI THOẠI (15 BÀI • 60 BÀI KHÓA) =====
let dialoguePlayToken = 0;
let isPlayingFullDialogue = false;
let activeSectionPlayBtn = null;
let activePlayMode = null; // 'seq' | 'shadow' | 'raw'
let dialogueLoopEnabled = false;
let collapsedSectionsSet = new Set();
let shadowingIntervalId = null;

function updateDialogueLoopBtnUI() {
    const btn = document.getElementById('dlgLoopToggleBtn');
    if (!btn) return;
    btn.classList.toggle('is-active', dialogueLoopEnabled);
    btn.setAttribute('aria-pressed', dialogueLoopEnabled ? 'true' : 'false');
    btn.textContent = dialogueLoopEnabled ? '🔁 Lặp lại: BẬT' : '🔁 Lặp lại';
}

function toggleDialogueLoop() {
    dialogueLoopEnabled = !dialogueLoopEnabled;
    updateDialogueLoopBtnUI();
    saveUserPreferences();
}

function setDialogueSectionCollapsed(secCard, collapsed) {
    if (!secCard) return;
    const secKey = secCard.dataset.secKey;
    secCard.classList.toggle('is-collapsed', collapsed);
    if (secKey) {
        if (collapsed) collapsedSectionsSet.add(secKey);
        else collapsedSectionsSet.delete(secKey);
    }
    const toggleBtn = secCard.querySelector('.section-collapse-btn');
    if (toggleBtn) {
        toggleBtn.textContent = collapsed ? '▸' : '▾';
        toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        toggleBtn.title = collapsed ? 'Mở rộng nội dung bài khóa' : 'Thu gọn nội dung bài khóa';
    }
    updateToggleAllSectionsBtnUI();
}

function toggleDialogueSectionCollapse(secKey, secCard) {
    const isNowCollapsed = !secCard.classList.contains('is-collapsed');
    setDialogueSectionCollapsed(secCard, isNowCollapsed);
}

function expandDialogueSection(secCard) {
    if (secCard && secCard.classList.contains('is-collapsed')) {
        setDialogueSectionCollapsed(secCard, false);
    }
}

function updateToggleAllSectionsBtnUI() {
    const btn = document.getElementById('toggleAllSectionsBtn');
    if (!btn) return;
    const cards = Array.from(document.querySelectorAll('#dialogueListContainer .dialogue-section-card'));
    if (cards.length === 0) {
        btn.textContent = '📂 Thu gọn tất cả';
        btn.classList.remove('is-active');
        return;
    }
    const allCollapsed = cards.every(c => c.classList.contains('is-collapsed'));
    btn.textContent = allCollapsed ? '📖 Mở rộng tất cả' : '📂 Thu gọn tất cả';
    btn.classList.toggle('is-active', allCollapsed);
}

function toggleAllDialogueSections() {
    const cards = Array.from(document.querySelectorAll('#dialogueListContainer .dialogue-section-card'));
    if (cards.length === 0) return;
    const allCollapsed = cards.every(c => c.classList.contains('is-collapsed'));
    const targetCollapsed = !allCollapsed;
    cards.forEach(c => setDialogueSectionCollapsed(c, targetCollapsed));
}

function renderDialogues(selectedLessons) {
    const container = document.getElementById('dialogueListContainer');
    container.innerHTML = '';
    StrokeInspector.resetRegistry();

    const activeLessons = [...selectedLessons].sort((a, b) => a - b);

    const jumpBar = document.getElementById('dialogueLessonJumpBar');
    if (jumpBar) {
        jumpBar.innerHTML = '';
        activeLessons.forEach(lNum => {
            const chip = document.createElement('button');
            chip.className = 'dlg-jump-chip';
            chip.textContent = `Bài ${lNum}`;
            chip.onclick = () => {
                const el = document.getElementById(`dlg-lesson-anchor-${lNum}`);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            };
            jumpBar.appendChild(chip);
        });
    }

    if (activeLessons.length === 0) {
        container.innerHTML = `<div class="empty-state-box">Hãy bấm <b>📚 Chọn bài</b> ở thanh trên để chọn ít nhất 1 bài học nghe hội thoại.</div>`;
        updateToggleAllSectionsBtnUI();
        return;
    }

    const showPy = document.getElementById('dlgShowPinyin') ? document.getElementById('dlgShowPinyin').checked : true;
    const showVi = document.getElementById('dlgShowMeaning') ? document.getElementById('dlgShowMeaning').checked : true;
    const showCtx = document.getElementById('dlgShowContext') ? document.getElementById('dlgShowContext').checked : true;

    activeLessons.forEach(lNum => {
        const dObj = dialoguesData.find(d => d.lesson === lNum);
        if (!dObj) return;

        const totalLinesInLesson = dObj.sections.reduce((acc, s) => acc + s.lines.length, 0);

        const lessonWrap = document.createElement('section');
        lessonWrap.className = 'dialogue-lesson-block';
        lessonWrap.id = `dlg-lesson-anchor-${lNum}`;

        const lessonHeader = document.createElement('div');
        lessonHeader.className = 'dialogue-lesson-header';
        lessonHeader.innerHTML = `
            <div>
                <h4>${dObj.title}</h4>
                <span class="dialogue-lesson-meta">${dObj.sections.length} bài khóa • ${totalLinesInLesson} câu thoại</span>
            </div>
        `;
        lessonWrap.appendChild(lessonHeader);

        dObj.sections.forEach(secObj => {
            const sIdx = secObj.section;
            const secKey = `${lNum}-${sIdx}`;
            const isCollapsed = collapsedSectionsSet.has(secKey);

            const secCard = document.createElement('div');
            secCard.className = 'dialogue-section-card' + (isCollapsed ? ' is-collapsed' : '');
            secCard.dataset.secKey = secKey;

            const secTop = document.createElement('div');
            secTop.className = 'dialogue-section-top';

            const secLeft = document.createElement('div');
            secLeft.className = 'dialogue-section-left';
            secLeft.title = 'Nhấn để thu gọn hoặc mở rộng nội dung bài khóa';
            secLeft.onclick = () => toggleDialogueSectionCollapse(secKey, secCard);

            const collapseBtn = document.createElement('button');
            collapseBtn.type = 'button';
            collapseBtn.className = 'section-collapse-btn';
            collapseBtn.textContent = isCollapsed ? '▸' : '▾';
            collapseBtn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
            collapseBtn.title = isCollapsed ? 'Mở rộng nội dung bài khóa' : 'Thu gọn nội dung bài khóa';

            const pill = document.createElement('span');
            pill.className = 'section-pill';
            pill.textContent = `📘 Bài khóa ${sIdx} (课文 ${sIdx})`;

            const previewMeta = document.createElement('span');
            previewMeta.className = 'section-meta-preview';
            const rawCtx = (secObj.context_vi || '').trim();
            previewMeta.textContent = rawCtx
                ? `${secObj.lines.length} câu • ${rawCtx}`
                : `${secObj.lines.length} câu thoại`;

            secLeft.appendChild(collapseBtn);
            secLeft.appendChild(pill);
            secLeft.appendChild(previewMeta);

            const secBtnsWrap = document.createElement('div');
            secBtnsWrap.className = 'section-actions-group';

            const playSecBtn = document.createElement('button');
            playSecBtn.type = 'button';
            playSecBtn.className = 'section-play-btn';
            playSecBtn.textContent = '▶ Phát từng câu';
            playSecBtn.onclick = () => toggleSectionDialogue(secCard, playSecBtn);
            secBtnsWrap.appendChild(playSecBtn);

            const shadowSecBtn = document.createElement('button');
            shadowSecBtn.type = 'button';
            shadowSecBtn.className = 'section-shadow-btn';
            shadowSecBtn.title = 'Học phát âm Shadowing: nghe từng câu mẫu rồi dừng một nhịp để đọc nhại theo';
            shadowSecBtn.textContent = '🗣️ Shadowing';
            shadowSecBtn.onclick = () => toggleSectionShadowing(secCard, shadowSecBtn);
            secBtnsWrap.appendChild(shadowSecBtn);

            if (AudioEngine.hasDialogueSectionTrack(lNum, sIdx)) {
                const rawTrackBtn = document.createElement('button');
                rawTrackBtn.type = 'button';
                rawTrackBtn.className = 'section-raw-btn';
                rawTrackBtn.title = 'Phát nguyên băng thu âm phòng thu gốc từ file PowerPoint giáo trình';
                rawTrackBtn.textContent = '💿 Băng gốc liền mạch';
                rawTrackBtn.onclick = () => playRawSectionTrackUI(lNum, sIdx, rawTrackBtn, secCard);
                secBtnsWrap.appendChild(rawTrackBtn);
            }

            secTop.appendChild(secLeft);
            secTop.appendChild(secBtnsWrap);
            secCard.appendChild(secTop);

            const secBody = document.createElement('div');
            secBody.className = 'dialogue-section-body';

            if (secObj.context_zh || secObj.context_vi) {
                const ctxBox = document.createElement('div');
                ctxBox.className = 'dialogue-context-box' + (showCtx ? '' : ' hidden');
                const ctxZhHtml = StrokeInspector.renderInteractiveSentenceHtml(secObj.context_zh, { lesson: lNum });
                ctxBox.innerHTML = `
                    <div class="dialogue-context-zh">🎬 ${ctxZhHtml}</div>
                    <div class="dialogue-context-vi">${secObj.context_vi}</div>
                `;
                secBody.appendChild(ctxBox);
            }

            secObj.lines.forEach((line, lineIdx) => {
                const row = document.createElement('div');
                row.className = 'dialogue-line';
                const ttsStr = line.tts || line.zh;
                row.dataset.lesson = lNum;
                row.dataset.section = sIdx;
                row.dataset.lineIdx = lineIdx;
                row.dataset.tts = ttsStr;

                const header = document.createElement('div');
                header.className = 'dialogue-header';

                const speaker = document.createElement('div');
                speaker.className = 'dialogue-speaker';
                speaker.innerHTML = `<span class="speaker-dot"></span> ${line.speaker} <span class="speaker-role">(${line.role})</span>`;

                const actions = document.createElement('div');
                actions.className = 'dialogue-actions';

                const btnNormal = document.createElement('button');
                btnNormal.innerHTML = '🔊 Nghe câu';
                btnNormal.onclick = () => {
                    stopFullDialogue();
                    const spd = parseFloat(document.getElementById('dialogueSpeedSelect').value) || 1.0;
                    highlightDialogueRow(row);
                    AudioEngine.playDialogueLine(lNum, sIdx, lineIdx, ttsStr, spd, () => {
                        row.classList.remove('playing');
                    });
                };

                const btnSlow = document.createElement('button');
                btnSlow.className = 'btn-slow';
                btnSlow.innerHTML = '🐢 Chậm';
                btnSlow.onclick = () => {
                    stopFullDialogue();
                    highlightDialogueRow(row);
                    AudioEngine.playDialogueLine(lNum, sIdx, lineIdx, ttsStr, 0.74, () => {
                        row.classList.remove('playing');
                    });
                };

                actions.appendChild(btnNormal);
                actions.appendChild(btnSlow);
                header.appendChild(speaker);
                header.appendChild(actions);

                const interactiveZhHtml = StrokeInspector.renderInteractiveSentenceHtml(line.zh, {
                    lesson: lNum,
                    section: sIdx,
                    lineIdx: lineIdx
                });

                const content = document.createElement('div');
                content.className = 'dialogue-content';
                content.innerHTML = `
                    <div class="dialogue-zh">${interactiveZhHtml}</div>
                    <div class="dialogue-py ${showPy ? '' : 'hidden'}">${line.py}</div>
                    <div class="dialogue-vi ${showVi ? '' : 'hidden'}">${line.vi}</div>
                `;

                row.appendChild(header);
                row.appendChild(content);
                secBody.appendChild(row);
            });

            secCard.appendChild(secBody);
            lessonWrap.appendChild(secCard);
        });

        container.appendChild(lessonWrap);
    });

    updateToggleAllSectionsBtnUI();
    updateDialogueLoopBtnUI();
}

function clearShadowingIndicators() {
    if (shadowingIntervalId) {
        clearInterval(shadowingIntervalId);
        shadowingIntervalId = null;
    }
    document.querySelectorAll('.dialogue-line.shadowing-speak').forEach(el => el.classList.remove('shadowing-speak'));
    document.querySelectorAll('.shadowing-live-bar').forEach(el => el.remove());
}

function highlightDialogueRow(targetRow, isSpeakPhase = false) {
    document.querySelectorAll('.dialogue-line.playing, .dialogue-line.shadowing-speak').forEach(el => {
        el.classList.remove('playing');
        el.classList.remove('shadowing-speak');
    });
    if (targetRow) {
        const parentSec = targetRow.closest('.dialogue-section-card');
        if (parentSec) expandDialogueSection(parentSec);
        targetRow.classList.add(isSpeakPhase ? 'shadowing-speak' : 'playing');
        targetRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function mountShadowingBar(row, phase, labelText, pct) {
    document.querySelectorAll('.shadowing-live-bar').forEach(el => el.remove());
    if (!row) return null;
    const bar = document.createElement('div');
    bar.className = `shadowing-live-bar phase-${phase}`;
    bar.innerHTML = `
        <div class="shadowing-bar-header">
            <span class="shadowing-bar-label">${labelText}</span>
            <span class="shadowing-bar-timer"></span>
        </div>
        <div class="shadowing-progress-track">
            <div class="shadowing-progress-fill" style="width:${pct}%"></div>
        </div>
    `;
    row.appendChild(bar);
    return bar;
}

function toggleDialogueVisibility() {
    const showPy = document.getElementById('dlgShowPinyin').checked;
    const showVi = document.getElementById('dlgShowMeaning').checked;
    const showCtx = document.getElementById('dlgShowContext').checked;
    document.querySelectorAll('.dialogue-py').forEach(el => el.classList.toggle('hidden', !showPy));
    document.querySelectorAll('.dialogue-vi').forEach(el => el.classList.toggle('hidden', !showVi));
    document.querySelectorAll('.dialogue-context-box').forEach(el => el.classList.toggle('hidden', !showCtx));
    saveUserPreferences();
}

function stopFullDialogue() {
    dialoguePlayToken++;
    isPlayingFullDialogue = false;
    activeSectionPlayBtn = null;
    activePlayMode = null;
    clearShadowingIndicators();
    AudioEngine.stop();
    document.querySelectorAll('.dialogue-line.playing').forEach(el => el.classList.remove('playing'));
    document.querySelectorAll('.dialogue-section-card.playing-raw').forEach(el => el.classList.remove('playing-raw'));

    const topBtn = document.getElementById('playFullDialogueBtn');
    if (topBtn) {
        topBtn.innerText = '▶ Phát tuần tự';
        topBtn.classList.remove('is-danger');
    }
    const topShadowBtn = document.getElementById('playShadowingBtn');
    if (topShadowBtn) {
        topShadowBtn.innerText = '🗣️ Shadowing';
        topShadowBtn.classList.remove('is-danger');
    }
    document.querySelectorAll('.section-play-btn').forEach(b => {
        b.classList.remove('is-playing');
        b.textContent = '▶ Phát từng câu';
    });
    document.querySelectorAll('.section-shadow-btn').forEach(b => {
        b.classList.remove('is-playing');
        b.textContent = '🗣️ Shadowing';
    });
    document.querySelectorAll('.section-raw-btn').forEach(b => {
        b.classList.remove('is-playing');
        b.textContent = '💿 Băng gốc liền mạch';
    });
}

function playRawSectionTrackUI(lesson, section, btn, secCard) {
    if (btn.classList.contains('is-playing')) {
        stopFullDialogue();
        return;
    }
    stopFullDialogue();
    expandDialogueSection(secCard);
    isPlayingFullDialogue = true;
    activeSectionPlayBtn = btn;
    activePlayMode = 'raw';
    const myToken = ++dialoguePlayToken;
    btn.classList.add('is-playing');
    btn.textContent = '⏹ Dừng băng gốc';
    secCard.classList.add('playing-raw');

    function playOnce() {
        if (myToken !== dialoguePlayToken || !isPlayingFullDialogue) return;
        const rate = parseFloat(document.getElementById('dialogueSpeedSelect').value) || 1.0;
        AudioEngine.playDialogueSectionTrack(lesson, section, rate, () => {
            if (myToken !== dialoguePlayToken || !isPlayingFullDialogue) return;
            if (dialogueLoopEnabled) {
                scheduleTimer(playOnce, 650);
            } else {
                stopFullDialogue();
            }
        });
    }
    playOnce();
}

function playDialogueSequence(rows, sectionBtn = null, options = {}) {
    if (!rows || rows.length === 0) return;
    const isShadowing = Boolean(options.shadowing);
    stopFullDialogue();

    isPlayingFullDialogue = true;
    activeSectionPlayBtn = sectionBtn;
    activePlayMode = isShadowing ? 'shadow' : 'seq';
    const myToken = ++dialoguePlayToken;

    if (sectionBtn) {
        sectionBtn.classList.add('is-playing');
        sectionBtn.textContent = isShadowing ? '⏹ Dừng Shadowing' : '⏹ Dừng phát';
    } else if (isShadowing) {
        const topShadowBtn = document.getElementById('playShadowingBtn');
        if (topShadowBtn) {
            topShadowBtn.innerText = '⏹ Dừng Shadowing';
            topShadowBtn.classList.add('is-danger');
        }
    } else {
        const topBtn = document.getElementById('playFullDialogueBtn');
        if (topBtn) {
            topBtn.innerText = '⏹ Dừng phát';
            topBtn.classList.add('is-danger');
        }
    }

    let idx = 0;
    function step() {
        if (myToken !== dialoguePlayToken || !isPlayingFullDialogue) return;
        if (idx >= rows.length) {
            if (dialogueLoopEnabled) {
                idx = 0;
                scheduleTimer(step, 700);
                return;
            }
            stopFullDialogue();
            return;
        }
        const row = rows[idx];
        const rate = parseFloat(document.getElementById('dialogueSpeedSelect').value) || 1.0;
        const lNum = Number(row.dataset.lesson);
        const sIdx = Number(row.dataset.section);
        const lineIdx = Number(row.dataset.lineIdx);

        clearShadowingIndicators();
        highlightDialogueRow(row, false);

        const startMs = Date.now();
        if (isShadowing) {
            mountShadowingBar(row, 'listen', '🎧 Bước 1/2: Nghe giọng mẫu...', 100);
        }

        AudioEngine.playDialogueLine(lNum, sIdx, lineIdx, row.dataset.tts, rate, () => {
            if (myToken !== dialoguePlayToken || !isPlayingFullDialogue) return;

            if (!isShadowing) {
                idx++;
                scheduleTimer(step, 380);
                return;
            }

            // Shadowing Phase 2: Repeat-aloud countdown proportional to native clip duration
            const clipMs = Math.max(800, Date.now() - startMs);
            const repeatMs = Math.max(1800, Math.min(9000, Math.round(clipMs * 1.25 + 650)));
            const speakStart = Date.now();

            highlightDialogueRow(row, true);
            const bar = mountShadowingBar(row, 'speak', '🗣️ Bước 2/2: Đến lượt bạn đọc nhại theo...', 100);
            const timerSpan = bar ? bar.querySelector('.shadowing-bar-timer') : null;
            const fillEl = bar ? bar.querySelector('.shadowing-progress-fill') : null;

            const updateCountdown = () => {
                if (myToken !== dialoguePlayToken || !isPlayingFullDialogue) {
                    clearShadowingIndicators();
                    return;
                }
                const elapsed = Date.now() - speakStart;
                const remain = Math.max(0, repeatMs - elapsed);
                const pct = Math.max(0, Math.round((remain / repeatMs) * 100));
                if (timerSpan) timerSpan.textContent = `${(remain / 1000).toFixed(1)}s`;
                if (fillEl) fillEl.style.width = `${pct}%`;

                if (remain <= 0) {
                    clearShadowingIndicators();
                    idx++;
                    scheduleTimer(step, 280);
                }
            };

            updateCountdown();
            shadowingIntervalId = setInterval(updateCountdown, 80);
        });
    }
    step();
}

function toggleFullDialogue() {
    if (isPlayingFullDialogue && !activeSectionPlayBtn && activePlayMode === 'seq') {
        stopFullDialogue();
        return;
    }
    const rows = Array.from(document.querySelectorAll('#dialogueListContainer .dialogue-line'));
    playDialogueSequence(rows, null, { shadowing: false });
}

function toggleFullShadowing() {
    if (isPlayingFullDialogue && !activeSectionPlayBtn && activePlayMode === 'shadow') {
        stopFullDialogue();
        return;
    }
    const rows = Array.from(document.querySelectorAll('#dialogueListContainer .dialogue-line'));
    playDialogueSequence(rows, null, { shadowing: true });
}

function toggleSectionDialogue(secCard, btn) {
    if (isPlayingFullDialogue && activeSectionPlayBtn === btn) {
        stopFullDialogue();
        return;
    }
    expandDialogueSection(secCard);
    const rows = Array.from(secCard.querySelectorAll('.dialogue-line'));
    playDialogueSequence(rows, btn, { shadowing: false });
}

function toggleSectionShadowing(secCard, btn) {
    if (isPlayingFullDialogue && activeSectionPlayBtn === btn) {
        stopFullDialogue();
        return;
    }
    expandDialogueSection(secCard);
    const rows = Array.from(secCard.querySelectorAll('.dialogue-line'));
    playDialogueSequence(rows, btn, { shadowing: true });
}

// ===== CHẾ ĐỘ 2: TỪ VỰNG & MODAL CHI TIẾT TỪ =====
let currentModalIndex = -1;

function renderList(listData) {
    currentDisplayedList = listData;
    document.getElementById('lookupCountBadge').innerText = `${listData.length} từ`;
    const c = document.getElementById('wordListContainer');
    c.innerHTML = '';

    if (listData.length === 0) {
        c.innerHTML = `<div class="empty-state-box" style="grid-column: 1 / -1;">Không tìm thấy từ vựng phù hợp với bộ lọc/từ khóa hiện tại.</div>`;
        return;
    }

    listData.forEach((item, idx) => {
        const done = isMastered(item.h);
        const streak = getStreak(item.h);

        const d = document.createElement('div');
        d.id = `lookup-card-${idx}`;
        d.className = 'word-item' + (done ? ' mastered-item' : '') + (idx === currentModalIndex ? ' active-lookup-item' : '');
        d.onclick = () => openStrokeDetailModalByIndex(idx);

        d.innerHTML = `
            <div class="word-item-top">
                <div class="word-item-top-left">
                    <div class="word-item-hanzi">${displayHanzi(item.h)}</div>
                    <div class="word-item-main-info">
                        <div style="color:var(--primary); font-weight:700; font-size:1rem; line-height:1.3;">
                            ${item.p}
                            ${item.hv ? `<span style="color:var(--muted); font-weight:500; font-size:0.82rem;">[${item.hv}]</span>` : ''}
                            ${item.pos ? `<span class="pos-badge">${item.pos}</span>` : ''}
                            ${isExtendedWord(item.h) ? '<span class="ext-badge">Mở rộng</span>' : ''}
                        </div>
                        <div style="font-size:0.93rem; color:var(--text); font-weight:600; margin-top:2px;">${item.m}</div>
                    </div>
                </div>
                <div class="word-item-top-right">
                    <div style="font-weight:700; color:var(--muted);">Bài ${item.l}</div>
                    <span class="streak-badge ${done ? 'mastered' : ''}">⭐ ${streak}/5</span>
                </div>
            </div>
            <div class="word-item-body">
                ${StrokeInspector.renderWordHanziiHtml(item.h, item.tip, { compact: true, showCharNotes: true, showWordTip: false })}
                <div class="word-item-actions">
                    <button class="write-detail-btn" data-action="modal">✍️ Xem nét & Chiết tự</button>
                    <button class="write-detail-btn" data-action="practice">🎯 Tự viết chấm nét</button>
                    <button class="write-detail-btn" data-action="speak">🔊 Nghe chuẩn</button>
                </div>
            </div>
        `;

        d.querySelector('[data-action="modal"]').onclick = (e) => {
            e.stopPropagation();
            openStrokeDetailModalByIndex(idx);
        };
        d.querySelector('[data-action="practice"]').onclick = (e) => {
            e.stopPropagation();
            StrokeInspector.openWord(item.h, item.l, 'quiz');
        };
        d.querySelector('[data-action="speak"]').onclick = (e) => {
            e.stopPropagation();
            speakText(item.h, 1.0, null, item.l);
        };
        c.appendChild(d);
    });
}

function filterListSearch() {
    const inputEl = document.getElementById('searchInput');
    const q = inputEl ? inputEl.value.trim().toLowerCase() : '';
    currentModalIndex = -1;
    if (!q) {
        renderList(currentFiltered);
        return;
    }
    const res = currentFiltered.filter(x =>
        x.h.includes(q) ||
        displayHanzi(x.h).includes(q) ||
        x.p.toLowerCase().includes(q) ||
        x.m.toLowerCase().includes(q) ||
        (x.pos && x.pos.toLowerCase().includes(q)) ||
        (x.hv && x.hv.toLowerCase().includes(q)) ||
        (x.rad && x.rad.toLowerCase().includes(q)) ||
        (x.tip && x.tip.toLowerCase().includes(q))
    );
    renderList(res);
}

function highlightLookupCard(idx) {
    document.querySelectorAll('.word-item.active-lookup-item').forEach(el => el.classList.remove('active-lookup-item'));
    const card = document.getElementById(`lookup-card-${idx}`);
    if (card) {
        card.classList.add('active-lookup-item');
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function openStrokeDetailModalByIndex(idx) {
    if (idx < 0 || idx >= currentDisplayedList.length) return;
    currentModalIndex = idx;
    const item = currentDisplayedList[idx];

    document.getElementById('modalWordLesson').innerText = `Bài ${item.l}` + (isExtendedWord(item.h) ? ' • Mở rộng' : '');
    const st = getStreak(item.h);
    const stEl = document.getElementById('modalWordStreak');
    stEl.innerText = isMastered(item.h) ? `⭐ ${st}/5 (Đã thuộc)` : `⭐ ${st}/5 lần`;
    stEl.className = `streak-badge ${isMastered(item.h) ? 'mastered' : ''}`;

    const posHtml = item.pos ? ` <span class="pos-badge">${item.pos}</span>` : '';
    document.getElementById('modalWordTitle').innerHTML = `<span class="hanzi-font-style" style="font-size:2rem; color:var(--text);">${displayHanzi(item.h)}</span> &nbsp;(${item.p}${item.hv ? ' • ' + item.hv : ''})${posHtml}<div style="color:var(--text-secondary); font-size:0.98rem; font-weight:600; margin-top:2px;">${item.m}</div>`;
    document.getElementById('modalRadicalDetail').innerHTML = StrokeInspector.renderWordHanziiHtml(item.h, item.tip, {
        showCharNotes: true,
        showWordTip: true
    });

    document.getElementById('modalPosCounter').innerText = `${idx + 1} / ${currentDisplayedList.length}`;
    document.getElementById('modalPrevBtn').disabled = (idx <= 0);
    document.getElementById('modalNextBtn').disabled = (idx >= currentDisplayedList.length - 1);

    highlightLookupCard(idx);
    document.getElementById('strokeDetailModal').classList.remove('hidden');
    animateCurrentWord('modalStrokeBox', item.h);
    speakText(item.h, 1.0, null, item.l);
}

function prevModalWord() {
    if (currentModalIndex > 0) openStrokeDetailModalByIndex(currentModalIndex - 1);
}
function nextModalWord() {
    if (currentModalIndex >= 0 && currentModalIndex < currentDisplayedList.length - 1) {
        openStrokeDetailModalByIndex(currentModalIndex + 1);
    }
}
function closeStrokeModal(e) {
    if (e && e.target !== document.getElementById('strokeDetailModal')) return;
    document.getElementById('strokeDetailModal').classList.add('hidden');
}
function replayModalStroke() {
    if (currentModalIndex >= 0 && currentDisplayedList[currentModalIndex]) {
        animateCurrentWord('modalStrokeBox', currentDisplayedList[currentModalIndex].h);
    }
}
function speakModalWord() {
    if (currentModalIndex >= 0 && currentDisplayedList[currentModalIndex]) {
        const it = currentDisplayedList[currentModalIndex];
        speakText(it.h, 1.0, null, it.l);
    }
}
function openModalWordPractice() {
    if (currentModalIndex < 0 || !currentDisplayedList[currentModalIndex]) return;
    const item = currentDisplayedList[currentModalIndex];
    document.getElementById('strokeDetailModal').classList.add('hidden');
    StrokeInspector.openWord(item.h, item.l, 'quiz');
}

// ===== CHẾ ĐỘ 3: THẺ TỪ (FLASHCARD) =====
function renderFlashcard() {
    isFlipped = false;
    document.getElementById('cardBack').classList.add('hidden');
    document.getElementById('cardHint').classList.remove('hidden');

    const emptyBox = document.getElementById('flashEmptyState');
    const mainWrap = document.getElementById('flashMainWrap');

    if (currentFiltered.length === 0) {
        emptyBox.classList.remove('hidden');
        mainWrap.classList.add('hidden');
        return;
    }
    emptyBox.classList.add('hidden');
    mainWrap.classList.remove('hidden');

    const hanziEl = document.getElementById('cardHanzi');
    const strokeEl = document.getElementById('cardStrokeContainer');
    const badgeEl = document.getElementById('cardStreakBadge');

    if (queue.length === 0) {
        hanziEl.classList.remove('hidden');
        strokeEl.classList.add('hidden');
        document.getElementById('cardLesson').innerText = 'Xuất sắc!';
        hanziEl.innerText = '🏆';
        badgeEl.innerText = 'Đã thuộc 100%';
        badgeEl.className = 'streak-badge mastered';
        document.getElementById('cardHint').innerText = 'Tất cả các từ trong bài chọn đều đã đạt ≥5 lần đúng liên tiếp!';
        return;
    }

    const item = queue[0];
    const streak = getStreak(item.h);
    document.getElementById('cardLesson').innerText = `Bài ${item.l}` + (item.pos ? ` • ${item.pos}` : '') + (isExtendedWord(item.h) ? ' • Mở rộng' : '');
    hanziEl.innerText = displayHanzi(item.h);
    document.getElementById('cardPinyin').innerText = item.p + (item.hv ? ` [${item.hv}]` : '');
    document.getElementById('cardMeaning').innerText = item.m;
    document.getElementById('cardRadical').innerHTML = StrokeInspector.renderWordHanziiHtml(item.h, item.tip, {
        showCharNotes: true,
        showWordTip: true
    });

    badgeEl.innerText = isMastered(item.h) ? `⭐ ${streak}/5 (Đã thuộc)` : `⭐ ${streak}/5 lần đúng`;
    badgeEl.className = `streak-badge ${isMastered(item.h) ? 'mastered' : ''}`;

    if (strokeOrderMode) {
        hanziEl.classList.add('hidden');
        strokeEl.classList.remove('hidden');
        animateCurrentWord('cardStrokeContainer', item.h);
    } else {
        hanziEl.classList.remove('hidden');
        strokeEl.classList.add('hidden');
    }
}

function flipCard() {
    if (queue.length === 0) return;
    isFlipped = !isFlipped;
    document.getElementById('cardBack').classList.toggle('hidden', !isFlipped);
    document.getElementById('cardHint').classList.toggle('hidden', isFlipped);
    if (isFlipped && document.getElementById('autoAudioToggle').checked) {
        speakCurrent();
    }
}

function markCard(easy) {
    if (queue.length === 0) return;
    const cur = queue.shift();
    if (easy) {
        recordSuccess(cur.h);
        if (!isMastered(cur.h)) {
            queue.splice(Math.min(queue.length, 4), 0, cur);
        }
    } else {
        recordFailure(cur.h);
        queue.splice(Math.min(queue.length, 2), 0, cur);
    }
    renderFlashcard();
    filterListSearch();
}

// ===== CHẾ ĐỘ 4: NỐI TỪ =====
let matchLeftSelected = null;
let matchRightSelected = null;

function renderMatchingGame() {
    const pool = currentFiltered.length >= 2 ? currentFiltered : vocabData;
    const mode = document.getElementById('matchModeSelect').value;
    const leftCol = document.getElementById('matchColLeft');
    const rightCol = document.getElementById('matchColRight');
    document.getElementById('matchFeedback').innerText = '';
    leftCol.innerHTML = '';
    rightCol.innerHTML = '';
    matchLeftSelected = null;
    matchRightSelected = null;

    const uniquePool = [];
    const seen = new Set();
    [...pool].sort(() => Math.random() - 0.5).forEach(it => {
        const key = displayHanzi(it.h);
        if (!seen.has(key)) {
            seen.add(key);
            uniquePool.push(it);
        }
    });
    const chosen = uniquePool.slice(0, Math.min(5, uniquePool.length));

    const leftItems = [...chosen].sort(() => Math.random() - 0.5);
    const rightItems = [...chosen].sort(() => Math.random() - 0.5);

    leftItems.forEach(item => {
        const btn = document.createElement('div');
        btn.className = 'match-btn' + (mode !== 'py_vi' ? ' is-hanzi' : '');
        btn.innerText = mode === 'py_vi' ? item.p : displayHanzi(item.h);
        btn.onclick = () => selectMatchLeft(btn, item);
        leftCol.appendChild(btn);
    });

    rightItems.forEach(item => {
        const btn = document.createElement('div');
        btn.className = 'match-btn';
        btn.innerText = mode === 'hanzi_py' ? item.p : item.m;
        btn.onclick = () => selectMatchRight(btn, item);
        rightCol.appendChild(btn);
    });
}

function selectMatchLeft(btn, item) {
    if (btn.classList.contains('matched')) return;
    document.querySelectorAll('#matchColLeft .match-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    matchLeftSelected = { btn, item };
    speakText(item.h, 1.0, null, item.l);
    checkMatchPair();
}

function selectMatchRight(btn, item) {
    if (btn.classList.contains('matched')) return;
    document.querySelectorAll('#matchColRight .match-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    matchRightSelected = { btn, item };
    checkMatchPair();
}

function checkMatchPair() {
    if (!matchLeftSelected || !matchRightSelected) return;
    const left = matchLeftSelected;
    const right = matchRightSelected;
    const fb = document.getElementById('matchFeedback');

    if (left.item === right.item) {
        left.btn.className = 'match-btn matched';
        right.btn.className = 'match-btn matched';
        recordSuccess(left.item.h);
        const st = getStreak(left.item.h);
        fb.innerHTML = `<span style="color:var(--success)">✅ Đúng rồi! ${displayHanzi(left.item.h)} (${left.item.p}: ${left.item.m}) — [Đúng: ${st}/5 lần]</span>`;
        speakText(left.item.h, 1.0, null, left.item.l);
        matchLeftSelected = null;
        matchRightSelected = null;

        const remaining = document.querySelectorAll('#matchColLeft .match-btn:not(.matched)');
        if (remaining.length === 0) {
            fb.innerHTML = `<span style="color:var(--success)">🎉 Tuyệt vời! Bạn đã ghép đôi chính xác toàn bộ bộ từ này!</span>`;
            scheduleTimer(renderMatchingGame, 1300);
        }
    } else {
        left.btn.classList.add('wrong-flash');
        right.btn.classList.add('wrong-flash');
        recordFailure(left.item.h);
        recordFailure(right.item.h);
        fb.innerHTML = `<span style="color:var(--danger)">❌ Nối chưa đúng! Đã reset tiến độ 5 lần của từ này về 0.</span>`;
        scheduleTimer(() => {
            left.btn.classList.remove('wrong-flash', 'selected');
            right.btn.classList.remove('wrong-flash', 'selected');
            matchLeftSelected = null;
            matchRightSelected = null;
        }, 550);
    }
}

// ===== CHẾ ĐỘ 5: TRẮC NGHIỆM CHỮ =====
function renderQuiz() {
    const pool = currentFiltered.length >= 4 ? currentFiltered : vocabData;
    currentQuizWord = pool[Math.floor(Math.random() * pool.length)];
    const streak = getStreak(currentQuizWord.h);
    document.getElementById('quizLesson').innerText = `Bài ${currentQuizWord.l}` + (currentQuizWord.pos ? ` • ${currentQuizWord.pos}` : '') + (isExtendedWord(currentQuizWord.h) ? ' • Mở rộng' : '');
    document.getElementById('quizStreakBadge').innerText = isMastered(currentQuizWord.h) ? `⭐ ${streak}/5 (Đã thuộc)` : `⭐ ${streak}/5 lần đúng`;
    document.getElementById('quizFeedback').innerText = '';
    document.getElementById('quizNextBtn').classList.add('hidden');

    updateQuizCharDisplay();

    let opts = [currentQuizWord];
    let guard = 0;
    while (opts.length < 4 && guard < 100) {
        guard++;
        const r = vocabData[Math.floor(Math.random() * vocabData.length)];
        if (!opts.some(x => displayHanzi(x.h) === displayHanzi(r.h) || (x.p === r.p && x.m === r.m))) opts.push(r);
    }
    opts.sort(() => Math.random() - 0.5);

    const c = document.getElementById('quizOptions');
    c.innerHTML = '';
    opts.forEach(o => {
        const b = document.createElement('button');
        b.className = 'quiz-option';
        b.innerHTML = `<strong>${o.p}</strong>${o.pos ? ` <span class="pos-badge">${o.pos}</span>` : ''} — ${o.m}`;
        b.onclick = () => {
            speakText(currentQuizWord.h, 1.0, null, currentQuizWord.l);
            const all = c.querySelectorAll('.quiz-option');
            all.forEach((btn, idx) => {
                btn.disabled = true;
                if (opts[idx] === currentQuizWord) btn.classList.add('correct');
            });

            if (o === currentQuizWord) {
                b.classList.add('correct');
                recordSuccess(currentQuizWord.h);
                const s = getStreak(currentQuizWord.h);
                document.getElementById('quizFeedback').innerHTML = `<span style="color:var(--success)">✅ Chính xác! [Đúng liên tiếp: ${s}/5 lần]</span>`;
                scheduleTimer(renderQuiz, 850);
            } else {
                b.classList.add('wrong');
                recordFailure(currentQuizWord.h);
                document.getElementById('quizFeedback').innerHTML = `
                    <div style="color:var(--danger); margin-bottom:6px;">❌ Chưa đúng! (Đã reset về 0). Đáp án đúng: <strong class="hanzi-font-style" style="font-size:1.35rem;">${displayHanzi(currentQuizWord.h)}</strong> <strong>(${currentQuizWord.p}) — ${currentQuizWord.m}</strong></div>
                    ${StrokeInspector.renderWordHanziiHtml(currentQuizWord.h, currentQuizWord.tip, { showCharNotes: true, showWordTip: true })}
                `;
                document.getElementById('quizNextBtn').classList.remove('hidden');
            }
        };
        c.appendChild(b);
    });
}

function updateQuizCharDisplay() {
    const hanziEl = document.getElementById('quizHanzi');
    const strokeEl = document.getElementById('quizStrokeContainer');
    hanziEl.innerText = displayHanzi(currentQuizWord.h);
    if (strokeOrderMode) {
        hanziEl.classList.add('hidden');
        strokeEl.classList.remove('hidden');
        animateCurrentWord('quizStrokeContainer', currentQuizWord.h);
    } else {
        hanziEl.classList.remove('hidden');
        strokeEl.classList.add('hidden');
    }
}

// ===== CHẾ ĐỘ 6: GHÉP CÂU =====
function getActiveSentences() {
    return filteredSentences.length > 0 ? filteredSentences : sentenceData;
}

function renderSentence() {
    const list = getActiveSentences();
    if (sentIndex >= list.length) sentIndex = 0;
    const s = list[sentIndex];

    document.getElementById('sentLesson').innerText = `Bài ${s.l}`;
    document.getElementById('sentCounterBadge').innerText = `Câu ${sentIndex + 1} / ${list.length}`;
    document.getElementById('sentVi').innerText = s.vi;
    document.getElementById('sentPinyinHint').innerText = '';
    document.getElementById('sentFeedback').innerText = '';

    selectedChips = [];
    availableChips = s.words.map((w, idx) => ({ id: idx, word: w })).sort(() => Math.random() - 0.5);
    updateSentenceUI();
}

function updateSentenceUI() {
    const list = getActiveSentences();
    const s = list[sentIndex];
    const slot = document.getElementById('sentAnswerSlot');
    const bank = document.getElementById('sentWordBank');
    slot.innerHTML = '';
    bank.innerHTML = '';

    if (selectedChips.length === 0) {
        slot.innerHTML = `<span style="color:var(--muted); font-size:0.86rem;">Chạm vào các từ bên dưới để ghép câu vào đây</span>`;
    } else {
        selectedChips.forEach((item, index) => {
            const chip = document.createElement('div');
            chip.className = 'word-chip in-slot';
            chip.innerText = item.word;
            chip.title = 'Chạm để gỡ từ này ra';
            chip.onclick = () => removeChipFromSlot(index);
            slot.appendChild(chip);
        });
    }

    availableChips.forEach((item) => {
        const chip = document.createElement('div');
        chip.className = 'word-chip';
        chip.innerText = item.word;
        chip.onclick = () => addChipToSlot(item, s.l);
        bank.appendChild(chip);
    });

    const target = s.words;
    if (selectedChips.length === target.length) {
        const currentSentence = selectedChips.map(x => x.word).join('');
        const targetSentence = target.join('');
        const fb = document.getElementById('sentFeedback');
        if (currentSentence === targetSentence) {
            fb.innerHTML = `<span style="color:var(--success)">🎉 Tuyệt vời! <span class="hanzi-font-style" style="font-size:1.35rem;">${targetSentence}</span> (${s.p})</span>`;
            speakSentence();
        } else {
            fb.innerHTML = `<span style="color:var(--danger)">❌ Thứ tự chưa đúng! Hãy bấm trực tiếp vào từ ghép sai trên khay để chỉnh lại.</span>`;
        }
    } else {
        document.getElementById('sentFeedback').innerText = '';
    }
}

function addChipToSlot(item, lessonNum) {
    if (/[\u4e00-\u9fff]/.test(item.word)) {
        speakText(item.word, 1.0, null, lessonNum);
    }
    selectedChips.push(item);
    availableChips = availableChips.filter(x => x.id !== item.id);
    updateSentenceUI();
}
function removeChipFromSlot(index) {
    const removed = selectedChips.splice(index, 1)[0];
    availableChips.push(removed);
    updateSentenceUI();
}
function undoLastWord() {
    if (selectedChips.length > 0) {
        availableChips.push(selectedChips.pop());
        updateSentenceUI();
    }
}
function clearSentence() { renderSentence(); }
function togglePinyinHint() {
    const list = getActiveSentences();
    document.getElementById('sentPinyinHint').innerText = list[sentIndex].p;
}
function speakSentence() {
    const list = getActiveSentences();
    const s = list[sentIndex];
    const joined = s.words.join('');
    if (s.key) {
        AudioEngine.playSentenceItem(s.key, joined, 1.0);
        return;
    }
    AudioEngine.speakRawTTS(joined, 0.9);
}
function nextSentence() {
    const list = getActiveSentences();
    sentIndex = (sentIndex + 1) % list.length;
    renderSentence();
}
function prevSentence() {
    const list = getActiveSentences();
    sentIndex = (sentIndex - 1 + list.length) % list.length;
    renderSentence();
}

// ===== MODAL CHI TIẾT BỘ THỦ KHANG HY (PHỤC VỤ CLICK BỘ THỦ TRONG CHIẾT TỰ) =====
let currentDisplayedRadicals = [...radicals214Data].sort((a, b) => a.id - b.id);
let currentRadModalIndex = -1;
let currentRadModalChar = '';

function getRadicalDrawableForms(r) {
    const forms = [];
    const seen = new Set();
    const addForm = (ch, label) => {
        if (!ch || seen.has(ch)) return;
        seen.add(ch);
        forms.push({ ch, label });
    };
    addForm(r.c, `Chữ gốc: ${r.c}`);
    if (r.v) {
        const cleanV = r.v.replace(/\(.*?\)/g, '');
        const parts = cleanV.split(/[,/]/).map(s => s.trim()).filter(Boolean);
        parts.forEach(p => {
            const firstChar = [...p][0];
            if (firstChar) {
                const tag = r.v.includes('trái') ? 'Biến thể trái' : (r.v.includes('phải') ? 'Biến thể phải' : 'Biến thể/Giản thể');
                addForm(firstChar, `${tag}: ${firstChar}`);
            }
        });
    }
    return forms;
}

function parseRadicalExamples(exStr) {
    if (!exStr) return [];
    const parts = exStr.split(/,\s*(?![^()]*\))/).map(s => s.trim()).filter(Boolean);
    return parts.map(raw => {
        const m = raw.match(/^([^\s(]+)\s*\(([^:)]+)\s*:\s*([^)]+)\)/);
        if (m) return { zh: m[1].trim(), py: m[2].trim(), vi: m[3].trim() };
        const m2 = raw.match(/^([^\s(]+)\s*\(([^)]+)\)/);
        if (m2) return { zh: m2[1].trim(), py: '', vi: m2[2].trim() };
        return { zh: raw, py: '', vi: '' };
    });
}

function animateSingleRadicalChar(ch) {
    currentRadModalChar = ch;
    const box = document.getElementById('radModalStrokeBox');
    const note = document.getElementById('radModalStrokeNote');
    box.innerHTML = '';
    note.textContent = '';

    const renderFallback = (reasonText) => {
        box.innerHTML = `<div class="rad-fallback-char">${ch}</div>`;
        note.textContent = reasonText;
    };

    const colors = getWriterColors();
    try {
        const writer = StrokeInspector.createWriter(box, ch, {
            width: 136,
            height: 136,
            padding: 8,
            strokeAnimationSpeed: 1.15,
            delayBetweenStrokes: 160,
            strokeColor: colors.strokeColor,
            radicalColor: colors.radicalColor,
            showOutline: true,
            outlineColor: colors.outlineColor,
            onLoadCharDataSuccess: () => {
                note.textContent = '✍️ Đang minh họa thứ tự nét bút thuận chuẩn';
            },
            onLoadCharDataError: () => {
                renderFallback('ℹ️ Mẫu chữ viết tay chuẩn (dạng biến thể/cổ thể).');
            }
        });
        if (!writer) {
            renderFallback('ℹ️ Mẫu chữ Khải Thư chuẩn.');
            return;
        }
        writer.hideCharacter();
        writer.animateCharacter();
    } catch (err) {
        renderFallback('ℹ️ Mẫu chữ Khải Thư chuẩn.');
    }
}

function openRadicalModalByIndex(idx) {
    if (idx < 0 || idx >= currentDisplayedRadicals.length) return;
    currentRadModalIndex = idx;
    const r = currentDisplayedRadicals[idx];

    document.getElementById('radModalIdBadge').innerText = `#${r.id} Khang Hy`;
    document.getElementById('radModalStrokeBadge').innerText = r.sv ? `${r.s} nét (${r.sv})` : `${r.s} nét`;
    const tierBadge = document.getElementById('radModalTierBadge');
    tierBadge.innerText = r.f === 1 ? '🔥 Top 50' : (r.f === 2 ? '⚡ Top 100' : '📚 214 Bộ Khang Hy');

    document.getElementById('radModalTitle').innerHTML = `<span class="hanzi-font-style" style="font-size:2.1rem; color:var(--text);">${r.c}</span> &nbsp;Bộ ${r.hv} <span style="font-weight:600;">(${r.p})</span>`;
    const varLine = document.getElementById('radModalVariantLine');
    varLine.textContent = r.v ? `Dạng biến thể / giản thể: ${r.v}` : '';
    varLine.classList.toggle('hidden', !r.v);

    const forms = getRadicalDrawableForms(r);
    const tabsWrap = document.getElementById('radModalFormTabs');
    tabsWrap.innerHTML = '';
    if (forms.length > 1) {
        forms.forEach((fm, fIdx) => {
            const btn = document.createElement('button');
            btn.className = 'rad-form-btn' + (fIdx === 0 ? ' active' : '');
            btn.textContent = fm.label;
            btn.onclick = () => {
                tabsWrap.querySelectorAll('.rad-form-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                animateSingleRadicalChar(fm.ch);
            };
            tabsWrap.appendChild(btn);
        });
    }

    document.getElementById('radModalMeaningBox').innerHTML = `<b>📌 Ý nghĩa:</b> ${r.m}`;

    const exListEl = document.getElementById('radModalExamplesList');
    exListEl.innerHTML = '';
    const examples = parseRadicalExamples(r.ex);
    if (examples.length === 0) {
        exListEl.innerHTML = `<div style="font-size:0.84rem; color:var(--muted);">${r.ex}</div>`;
    } else {
        examples.forEach(ex => {
            const row = document.createElement('div');
            row.className = 'rad-ex-item';
            const left = document.createElement('div');
            left.className = 'rad-ex-left';
            left.innerHTML = `
                <span class="rad-ex-hanzi">${ex.zh}</span>
                <span class="rad-ex-meta">
                    ${ex.py ? `<span class="rad-ex-py">${ex.py}</span>` : ''}
                    ${ex.vi ? `${ex.py ? ' — ' : ''}${ex.vi}` : ''}
                </span>
            `;
            const spkBtn = document.createElement('button');
            spkBtn.className = 'rad-ex-speak';
            spkBtn.textContent = '🔊 Nghe';
            spkBtn.onclick = () => speakText(ex.zh, 0.9);

            row.appendChild(left);
            row.appendChild(spkBtn);
            exListEl.appendChild(row);
        });
    }

    document.getElementById('radModalPosCounter').innerText = `${idx + 1} / ${currentDisplayedRadicals.length}`;
    document.getElementById('radModalPrevBtn').disabled = (idx <= 0);
    document.getElementById('radModalNextBtn').disabled = (idx >= currentDisplayedRadicals.length - 1);

    document.getElementById('radicalDetailModal').classList.remove('hidden');

    animateSingleRadicalChar(forms[0].ch);
    speakText(r.tts || r.c, 0.9);
}

function prevRadicalModal() {
    if (currentRadModalIndex > 0) openRadicalModalByIndex(currentRadModalIndex - 1);
}
function nextRadicalModal() {
    if (currentRadModalIndex >= 0 && currentRadModalIndex < currentDisplayedRadicals.length - 1) {
        openRadicalModalByIndex(currentRadModalIndex + 1);
    }
}
function closeRadicalModal(e) {
    if (e && e.target !== document.getElementById('radicalDetailModal')) return;
    document.getElementById('radicalDetailModal').classList.add('hidden');
}

window.openRadicalModalByKangxiId = function(kangxiId) {
    currentDisplayedRadicals = [...radicals214Data].sort((a, b) => a.id - b.id);
    const idx = currentDisplayedRadicals.findIndex(r => r.id === kangxiId);
    if (idx !== -1) {
        openRadicalModalByIndex(idx);
    }
};
function replayRadicalModalStroke() {
    if (currentRadModalChar) animateSingleRadicalChar(currentRadModalChar);
}
function speakCurrentRadical() {
    if (currentRadModalIndex >= 0 && currentDisplayedRadicals[currentRadModalIndex]) {
        const r = currentDisplayedRadicals[currentRadModalIndex];
        speakText(r.tts || r.c, 0.9);
    }
}

// ===== ĐỒNG BỘ TIẾN ĐỘ (ĐỊNH DANH RIÊNG HSK2V1) =====
function getCompactStreaksObj() {
    const compact = {};
    Object.keys(wordStreaks).forEach(k => {
        const v = Number(wordStreaks[k]) || 0;
        if (v > 0) compact[k] = v;
    });
    return compact;
}

function encodeSyncPayload(streaksObj) {
    const fullPayload = {
        app: 'Hi_Chinese_HSK2_3.0',
        streaks: streaksObj,
        prefs: getCurrentPreferencesSnapshot()
    };
    const jsonStr = JSON.stringify(fullPayload);
    const bytes = new TextEncoder().encode(jsonStr);
    let bin = '';
    bytes.forEach(b => bin += String.fromCharCode(b));
    return 'HSK2V1:' + btoa(bin);
}

function decodeSyncPayload(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) throw new Error('Vui lòng dán mã đồng bộ HSK 2 hoặc nội dung JSON.');
    if (trimmed.startsWith('HSK1V')) {
        throw new Error('Đây là mã tiến độ của HSK 1, không thể nạp vào App HSK 2 để tránh lẫn dữ liệu!');
    }
    let jsonText = trimmed;
    if (trimmed.startsWith('HSK2V1:')) {
        const b64 = trimmed.slice(7).replace(/\s+/g, '');
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonText = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(jsonText);
    if (parsed && parsed.app && parsed.app.includes('HSK1')) {
        throw new Error('File JSON này thuộc về App HSK 1, vui lòng chọn đúng file dự phòng HSK 2!');
    }
    const hasWrappedStreaks = parsed && typeof parsed === 'object' && parsed.streaks && typeof parsed.streaks === 'object';
    const dataObj = hasWrappedStreaks ? parsed.streaks : parsed;
    const incomingPrefs = (parsed && typeof parsed === 'object' && parsed.prefs && typeof parsed.prefs === 'object') ? parsed.prefs : null;

    if (!dataObj || typeof dataObj !== 'object' || Array.isArray(dataObj)) {
        throw new Error('Định dạng dữ liệu không hợp lệ.');
    }
    const cleaned = {};
    Object.keys(dataObj).forEach(k => {
        if (k === 'prefs' || k === 'streaks' || k === 'app' || k === 'version' || k === 'exportedAt') return;
        const n = parseInt(dataObj[k], 10);
        if (!isNaN(n) && n >= 0) cleaned[k] = n;
    });
    return { streaks: cleaned, prefs: incomingPrefs };
}

function openSyncModal() {
    const compact = getCompactStreaksObj();
    const totalTracked = Object.keys(compact).length;
    const totalMastered = Object.values(compact).filter(v => v >= 5).length;

    document.getElementById('syncStatsLine').innerText = `Trên máy này (HSK 2): ${totalTracked} từ có điểm • ${totalMastered} từ đã thuộc (kèm bài chọn & cài đặt).`;
    document.getElementById('syncExportCode').value = encodeSyncPayload(compact);
    document.getElementById('syncImportCode').value = '';
    document.getElementById('syncStatusMsg').innerText = '';
    document.getElementById('syncModal').classList.remove('hidden');
}

function closeSyncModal(e) {
    if (e && e.target !== document.getElementById('syncModal')) return;
    document.getElementById('syncModal').classList.add('hidden');
}

function copySyncCode() {
    const area = document.getElementById('syncExportCode');
    area.select();
    area.setSelectionRange(0, 99999);
    const msg = document.getElementById('syncStatusMsg');
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(area.value).then(() => {
            msg.innerHTML = `<span style="color:var(--success)">✅ Đã copy mã đồng bộ HSK 2!</span>`;
        }).catch(() => {
            document.execCommand('copy');
            msg.innerHTML = `<span style="color:var(--success)">✅ Đã copy mã đồng bộ HSK 2!</span>`;
        });
    } else {
        document.execCommand('copy');
        msg.innerHTML = `<span style="color:var(--success)">✅ Đã copy mã đồng bộ HSK 2!</span>`;
    }
}

function downloadProgressJson() {
    const payload = {
        app: 'Hi_Chinese_HSK2_3.0',
        version: 'v1',
        exportedAt: new Date().toISOString(),
        streaks: getCompactStreaksObj(),
        prefs: getCurrentPreferencesSnapshot()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `hi_chinese_hsk2_${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    document.getElementById('syncStatusMsg').innerHTML = `<span style="color:var(--success)">💾 Đã tải xuống file dự phòng HSK 2!</span>`;
}

function mergeOrReplaceStreaks(decodedObj) {
    const incoming = decodedObj.streaks || {};
    const incomingPrefs = decodedObj.prefs || null;
    const mode = document.querySelector('input[name="syncImportMode"]:checked').value;
    let upgraded = 0;
    if (mode === 'replace') {
        wordStreaks = { ...incoming };
        upgraded = Object.keys(incoming).length;
    } else {
        Object.keys(incoming).forEach(k => {
            const oldVal = getStreak(k);
            const newVal = Math.max(oldVal, incoming[k]);
            if (newVal > oldVal) upgraded++;
            wordStreaks[k] = newVal;
        });
    }
    saveStreaks();
    if (incomingPrefs) {
        isInitializingApp = true;
        applyPreferencesObjectToUI(incomingPrefs);
        isInitializingApp = false;
        saveUserPreferences();
    }
    applyCustomFilter();
    switchMode(currentMode);

    const compact = getCompactStreaksObj();
    document.getElementById('syncExportCode').value = encodeSyncPayload(compact);
    document.getElementById('syncStatsLine').innerText = `Trên máy này (HSK 2): ${Object.keys(compact).length} từ có điểm • ${Object.values(compact).filter(v => v >= 5).length} từ đã thuộc.`;
    document.getElementById('syncStatusMsg').innerHTML = `<span style="color:var(--success)">✅ Đồng bộ HSK 2 thành công (${mode === 'merge' ? 'Gộp ' + upgraded + ' từ' : 'Ghi đè ' + upgraded + ' từ'}${incomingPrefs ? ' + khôi phục bài chọn & cài đặt' : ''})!</span>`;
}

function applySyncCodeImport() {
    const raw = document.getElementById('syncImportCode').value;
    try {
        const decoded = decodeSyncPayload(raw);
        mergeOrReplaceStreaks(decoded);
    } catch (err) {
        document.getElementById('syncStatusMsg').innerHTML = `<span style="color:var(--danger)">❌ Lỗi nạp dữ liệu: ${err.message}</span>`;
    }
}

function importProgressJsonFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const decoded = decodeSyncPayload(e.target.result);
            mergeOrReplaceStreaks(decoded);
        } catch (err) {
            document.getElementById('syncStatusMsg').innerHTML = `<span style="color:var(--danger)">❌ File JSON không hợp lệ: ${err.message}</span>`;
        }
        event.target.value = '';
    };
    reader.readAsText(file);
}

// ===== HANZI-WRITER ANIMATION CHUNG =====
function setStrokeOrderMode(enabled) {
    strokeOrderMode = Boolean(enabled);
    const cb = document.getElementById('strokeModeCheckbox');
    if (cb) cb.checked = strokeOrderMode;
    saveUserPreferences();
    renderFlashcard();
    if (currentMode === 'quiz' && currentQuizWord) updateQuizCharDisplay();
}

function animateCurrentWord(containerId, wordStr, forceShow = false) {
    if (!wordStr) return;
    const container = document.getElementById(containerId);
    if (!container) return;

    if (forceShow) {
        if (containerId === 'cardStrokeContainer') {
            document.getElementById('cardHanzi').classList.add('hidden');
            container.classList.remove('hidden');
        } else if (containerId === 'quizStrokeContainer') {
            document.getElementById('quizHanzi').classList.add('hidden');
            container.classList.remove('hidden');
        }
    }

    container.innerHTML = '';
    const chars = pureHanziChars(wordStr);
    const writers = [];
    const colors = getWriterColors();

    chars.forEach((ch) => {
        const box = document.createElement('div');
        box.className = 'stroke-char-box';
        container.appendChild(box);

        const writer = StrokeInspector.createWriter(box, ch, {
            width: 112,
            height: 112,
            padding: 6,
            strokeAnimationSpeed: 1.25,
            delayBetweenStrokes: 140,
            strokeColor: colors.strokeColor,
            radicalColor: colors.radicalColor,
            showOutline: true,
            outlineColor: colors.outlineColor
        });
        if (writer) {
            writers.push(writer);
        } else {
            box.innerText = ch;
            box.style.fontSize = '74px';
            box.style.lineHeight = '110px';
            box.style.fontFamily = 'var(--hanzi-font)';
            box.style.textAlign = 'center';
        }
    });

    function playNextChar(idx) {
        if (idx >= writers.length) return;
        writers[idx].hideCharacter();
        writers[idx].animateCharacter({
            onComplete: () => playNextChar(idx + 1)
        });
    }
    if (writers.length > 0) playNextChar(0);
}

// ===== ĐIỀU HƯỚNG 6 CHẾ ĐỘ HỌC =====
function switchMode(m) {
    if (!MODE_META[m]) m = 'dialogue';
    clearAllTimers();
    stopFullDialogue();
    currentMode = m;
    toggleMobileSidebar(false);

    const tabs = ['dialogue', 'list', 'flash', 'match', 'quiz', 'sentence'];
    tabs.forEach(k => {
        const modeEl = document.getElementById('mode' + k.charAt(0).toUpperCase() + k.slice(1));
        if (modeEl) modeEl.classList.toggle('hidden', k !== m);
    });

    document.querySelectorAll('[data-nav-mode]').forEach(btn => {
        btn.classList.toggle('active-nav', btn.dataset.navMode === m);
    });

    const topSel = document.getElementById('topbarModeSelect');
    if (topSel && topSel.value !== m) {
        topSel.value = m;
    }

    saveUserPreferences();

    if (!isInitializingApp) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (m === 'match') renderMatchingGame();
    if (m === 'sentence') renderSentence();
}

// ===== PHÍM TẮT & VUỐT TRÊN MODAL =====
function initSwipeGesture(cardId, onNext, onPrev) {
    const card = document.getElementById(cardId);
    if (!card) return;
    let touchStartX = 0, touchStartY = 0;
    card.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
    }, { passive: true });
    card.addEventListener('touchend', (e) => {
        if (e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            if (dx < 0) onNext();
            else onPrev();
        }
    }, { passive: true });
}

document.addEventListener('keydown', (e) => {
    if (StrokeInspector.isOpen()) {
        if (e.code === 'Escape') { e.preventDefault(); StrokeInspector.close(); return; }
        if (e.code === 'ArrowLeft') { e.preventDefault(); StrokeInspector.prevChar(); return; }
        if (e.code === 'ArrowRight') { e.preventDefault(); StrokeInspector.nextChar(); return; }
        if (e.code === 'Space') { e.preventDefault(); StrokeInspector.replay(); return; }
        if (e.code === 'KeyR') { e.preventDefault(); StrokeInspector.speakChar(); return; }
        return;
    }

    const strokeModalOpen = !document.getElementById('strokeDetailModal').classList.contains('hidden');
    if (strokeModalOpen) {
        if (e.code === 'Escape') { e.preventDefault(); closeStrokeModal(); return; }
        if (e.code === 'ArrowLeft') { e.preventDefault(); prevModalWord(); return; }
        if (e.code === 'ArrowRight') { e.preventDefault(); nextModalWord(); return; }
        if (e.code === 'Space') { e.preventDefault(); replayModalStroke(); return; }
        if (e.code === 'KeyR') { e.preventDefault(); speakModalWord(); return; }
        return;
    }

    const radModalOpen = !document.getElementById('radicalDetailModal').classList.contains('hidden');
    if (radModalOpen) {
        if (e.code === 'Escape') { e.preventDefault(); closeRadicalModal(); return; }
        if (e.code === 'ArrowLeft') { e.preventDefault(); prevRadicalModal(); return; }
        if (e.code === 'ArrowRight') { e.preventDefault(); nextRadicalModal(); return; }
        if (e.code === 'Space') { e.preventDefault(); replayRadicalModalStroke(); return; }
        if (e.code === 'KeyR') { e.preventDefault(); speakCurrentRadical(); return; }
        return;
    }

    const settingsModal = document.getElementById('settingsModal');
    if (settingsModal && !settingsModal.classList.contains('hidden')) {
        if (e.code === 'Escape') { e.preventDefault(); closeSettingsModal(); }
        return;
    }

    const syncModalOpen = !document.getElementById('syncModal').classList.contains('hidden');
    if (syncModalOpen) {
        if (e.code === 'Escape') { e.preventDefault(); closeSyncModal(); }
        return;
    }

    const pwaModal = document.getElementById('pwaInstallModal');
    if (pwaModal && !pwaModal.classList.contains('hidden')) {
        if (e.code === 'Escape') { e.preventDefault(); PwaManager.closeModal(); }
        return;
    }

    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    if (currentMode === 'flash') {
        if (e.code === 'Space') { e.preventDefault(); flipCard(); }
        if (e.code === 'ArrowLeft') { e.preventDefault(); markCard(false); }
        if (e.code === 'ArrowRight') { e.preventDefault(); markCard(true); }
    }
});

// ===== KHỞI CHẠY ỨNG DỤNG =====
window.addEventListener('DOMContentLoaded', () => {
    isInitializingApp = true;

    const savedPrefs = loadSavedPreferencesObject();
    if (savedPrefs && Array.isArray(savedPrefs.lessons)) {
        const validL = savedPrefs.lessons.map(n => parseInt(n, 10)).filter(n => !isNaN(n) && n >= 1 && n <= 15);
        selectedLessonsSet = new Set(validL);
    }

    initFilterControls();
    applyHanziFont((savedPrefs && savedPrefs.font) || localStorage.getItem(FONT_KEY) || 'wenkai');
    applyHanziScale((savedPrefs && typeof savedPrefs.scale === 'number') ? savedPrefs.scale : currentHanziScale);
    applyTheme((savedPrefs && savedPrefs.theme) || localStorage.getItem(THEME_KEY) || 'light');

    if (savedPrefs) {
        applyPreferencesObjectToUI(savedPrefs);
    }

    applyCustomFilter();
    switchMode(currentMode || 'dialogue');

    ['dialogueSpeedSelect', 'matchModeSelect'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', saveUserPreferences);
    });

    isInitializingApp = false;
    saveUserPreferences();

    initSwipeGesture('strokeModalCard', nextModalWord, prevModalWord);
    initSwipeGesture('radicalModalCard', nextRadicalModal, prevRadicalModal);
    initSwipeGesture('charInspectorCard', StrokeInspector.nextChar, StrokeInspector.prevChar);
});

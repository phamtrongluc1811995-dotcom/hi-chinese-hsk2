// Hi Chinese HSK 2 — Offline-First HanziWriter Helper & Interactive Character Inspector
(function () {
    let wordMapExact = null;
    let wordsByChar = null;
    let radicalByChar = null;
    let maxWordLen = 4;

    function ensureIndexes() {
        if (wordMapExact) return;
        wordMapExact = new Map();
        wordsByChar = new Map();
        radicalByChar = new Map();

        if (typeof vocabData !== 'undefined') {
            vocabData.forEach(item => {
                const clean = String(item.h || '').replace(/^\*+/, '').trim();
                if (!clean) return;
                if (clean.length > maxWordLen) maxWordLen = clean.length;
                if (!wordMapExact.has(clean)) {
                    wordMapExact.set(clean, []);
                }
                wordMapExact.get(clean).push(item);

                const chars = [...clean].filter(c => /[\u4e00-\u9fff]/.test(c));
                const seen = new Set();
                chars.forEach(ch => {
                    if (seen.has(ch)) return;
                    seen.add(ch);
                    if (!wordsByChar.has(ch)) wordsByChar.set(ch, []);
                    wordsByChar.get(ch).push(item);
                });
            });
        }

        if (typeof radicals214Data !== 'undefined') {
            radicals214Data.forEach(r => {
                if (r.c && !radicalByChar.has(r.c)) radicalByChar.set(r.c, r);
                if (r.v) {
                    const cleanV = r.v.replace(/\(.*?\)/g, '');
                    [...cleanV].filter(c => /[\u4e00-\u9fff]/.test(c)).forEach(vc => {
                        if (!radicalByChar.has(vc)) radicalByChar.set(vc, r);
                    });
                }
            });
        }
    }

    function getOfflineCharDataLoader() {
        return function (char, onComplete, onError) {
            if (window.HANZI_STROKE_DATA && window.HANZI_STROKE_DATA[char]) {
                onComplete(window.HANZI_STROKE_DATA[char]);
                return;
            }
            fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encodeURIComponent(char)}.json`)
                .then(r => {
                    if (!r.ok) throw new Error('Not found');
                    return r.json();
                })
                .then(data => {
                    if (!window.HANZI_STROKE_DATA) window.HANZI_STROKE_DATA = {};
                    window.HANZI_STROKE_DATA[char] = data;
                    onComplete(data);
                })
                .catch(err => {
                    if (onError) onError(err);
                });
        };
    }

    function createOfflineWriter(targetEl, ch, options) {
        if (typeof HanziWriter === 'undefined') return null;
        const merged = Object.assign({
            charDataLoader: getOfflineCharDataLoader()
        }, options || {});
        return HanziWriter.create(targetEl, ch, merged);
    }

    function getStrokeCount(ch) {
        if (window.HANZI_STROKE_DATA && window.HANZI_STROKE_DATA[ch] && Array.isArray(window.HANZI_STROKE_DATA[ch].strokes)) {
            return window.HANZI_STROKE_DATA[ch].strokes.length;
        }
        if (window.CHAR_DECOMP_DB && window.CHAR_DECOMP_DB[ch] && window.CHAR_DECOMP_DB[ch].s) {
            return window.CHAR_DECOMP_DB[ch].s;
        }
        return null;
    }

    function renderCharHanziiRowHtml(ch, showNote) {
        const db = window.CHAR_DECOMP_DB || {};
        const info = db[ch];
        if (!info) {
            return `<div class="hanzii-char-row"><div class="hanzii-char-head"><span class="hanzii-char-glyph">${ch}</span></div></div>`;
        }

        const strokeTxt = info.s ? `${info.s} nét` : '';
        const mainRadTxt = info.rad
            ? `Bộ chính: <b class="hanzi-font-style" style="font-size:0.95rem; color:var(--text);">${info.rad.c}</b> (${info.rad.hv})`
            : '';
        const metaItems = [strokeTxt, mainRadTxt].filter(Boolean).join(' • ');

        const partsHtml = (info.parts || []).map((p) => {
            const hasKid = Boolean(p.id);
            const cls = 'hanzii-part-pill' + (hasKid ? ' is-clickable' : '');
            const attr = hasKid ? ` data-kangxi-id="${p.id}" title="Nhấn để xem chi tiết Bộ #${p.id} (${p.hv})"` : '';
            const meanTxt = p.m ? ` <i class="hanzii-part-mean">(${p.m})</i>` : '';
            return `<span class="${cls}"${attr}>🧩 Bộ <b>${p.hv}</b> <span class="hanzii-part-glyph">${p.c}</span>${meanTxt}</span>`;
        }).join('<span class="hanzii-plus">+</span>');

        const noteHtml = (showNote !== false && info.note)
            ? `<div class="hanzii-char-note">💡 <b>Chiết tự:</b> ${info.note}</div>`
            : '';

        return `
            <div class="hanzii-char-row">
                <div class="hanzii-char-head">
                    <span class="hanzii-char-glyph">${ch}</span>
                    ${info.hv ? `<span class="hanzii-char-hv">${info.hv}</span>` : ''}
                    ${metaItems ? `<span class="hanzii-char-meta">• ${metaItems}</span>` : ''}
                </div>
                <div class="hanzii-parts-list">${partsHtml}</div>
                ${noteHtml}
            </div>
        `;
    }

    function renderWordHanziiHtml(wordStr, wordTip, options) {
        const opts = options || {};
        const clean = String(wordStr || '').replace(/^\*+/, '').trim();
        const rawChars = [...clean].filter(c => /[\u4e00-\u9fff]/.test(c));
        const uniqueChars = [];
        const seen = new Set();
        rawChars.forEach(c => {
            if (!seen.has(c)) {
                seen.add(c);
                uniqueChars.push(c);
            }
        });

        if (uniqueChars.length === 0) {
            return wordTip ? `<div class="hanzii-word-tip-footer">💡 <b>Ghi chú:</b> ${wordTip}</div>` : '';
        }

        const rowsHtml = uniqueChars.map(c => renderCharHanziiRowHtml(c, opts.showCharNotes !== false)).join('');
        const showWordTip = Boolean(wordTip && opts.showWordTip !== false);
        const tipHtml = showWordTip
            ? `<div class="hanzii-word-tip-footer">📌 <b>Ghi chú & Ví dụ "${clean}":</b> ${wordTip}</div>`
            : '';

        return `
            <div class="hanzii-decomp-wrap${opts.compact ? ' compact' : ''}">
                ${rowsHtml}
                ${tipHtml}
            </div>
        `;
    }

    function segmentSentenceForInspector(sentence, lessonNum) {
        ensureIndexes();
        const chars = [...String(sentence || '')];
        const tokens = [];
        let i = 0;
        while (i < chars.length) {
            const ch = chars[i];
            if (!/[\u4e00-\u9fff]/.test(ch)) {
                tokens.push({ text: ch, isHanzi: false, vocabItem: null });
                i++;
                continue;
            }
            let matchedLen = 1;
            let matchedVocab = null;
            const maxL = Math.min(maxWordLen, chars.length - i);
            for (let len = maxL; len >= 1; len--) {
                const sub = chars.slice(i, i + len).join('');
                const candidates = wordMapExact.get(sub);
                if (candidates && candidates.length > 0) {
                    matchedVocab = candidates.find(x => x.l === lessonNum)
                        || candidates.find(x => x.l <= (lessonNum || 99))
                        || candidates[0];
                    matchedLen = len;
                    break;
                }
            }
            const subText = chars.slice(i, i + matchedLen).join('');
            tokens.push({ text: subText, isHanzi: true, vocabItem: matchedVocab });
            i += matchedLen;
        }
        return tokens;
    }

    const sentenceRegistry = new Map();
    let sentenceSeq = 0;

    function resetSentenceRegistry() {
        sentenceRegistry.clear();
        sentenceSeq = 0;
    }

    function renderInteractiveSentenceHtml(sentence, meta) {
        ensureIndexes();
        const sid = ++sentenceSeq;
        const tokens = segmentSentenceForInspector(sentence, meta && meta.lesson);
        const charEntries = [];

        let html = '';
        tokens.forEach(tok => {
            if (!tok.isHanzi) {
                const escaped = tok.text
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                html += `<span class="dlg-punct">${escaped}</span>`;
                return;
            }
            const subChars = [...tok.text];
            if (subChars.length > 1) {
                html += `<span class="dlg-word-group" title="Từ: ${tok.text}${tok.vocabItem ? ' (' + tok.vocabItem.p + ' — ' + tok.vocabItem.m + ')' : ''}">`;
            }
            subChars.forEach(ch => {
                const cIdx = charEntries.length;
                charEntries.push({
                    ch: ch,
                    wordText: tok.text,
                    vocabItem: tok.vocabItem
                });
                html += `<span class="dlg-char-btn" data-sid="${sid}" data-cidx="${cIdx}" title="Nhấn để xem nét chữ '${ch}'">${ch}</span>`;
            });
            if (subChars.length > 1) {
                html += `</span>`;
            }
        });

        sentenceRegistry.set(sid, {
            sentence: sentence,
            meta: meta || {},
            chars: charEntries
        });

        return html;
    }

    let inspectorState = {
        sid: null,
        cidx: 0,
        mode: 'animate',
        writer: null
    };

    function getInspectorColors() {
        return typeof getWriterColors === 'function'
            ? getWriterColors()
            : { strokeColor: '#0f172a', radicalColor: '#0d9488', outlineColor: '#cbd5e1', drawingColor: '#0f766e', highlightColor: '#f59e0b' };
    }

    function openInspectorBySid(sid, cidx, initialMode) {
        const record = sentenceRegistry.get(Number(sid));
        if (!record || !record.chars[cidx]) return;
        inspectorState.sid = Number(sid);
        inspectorState.cidx = Number(cidx);
        inspectorState.mode = initialMode || 'animate';

        const modal = document.getElementById('charInspectorModal');
        if (!modal) return;
        modal.classList.remove('hidden');
        renderInspectorContent(true);
    }

    function openWordInspector(wordStr, lessonNum, initialMode) {
        ensureIndexes();
        const clean = String(wordStr || '').replace(/^\*+/, '').trim();
        const chars = [...clean].filter(c => /[\u4e00-\u9fff]/.test(c));
        if (chars.length === 0) return;
        const sid = ++sentenceSeq;
        const exact = wordMapExact.get(clean);
        const vItem = exact ? (exact.find(x => x.l === lessonNum) || exact[0]) : null;
        sentenceRegistry.set(sid, {
            sentence: clean,
            meta: { lesson: lessonNum || 1, isVocabWord: true },
            chars: chars.map(ch => ({ ch: ch, wordText: clean, vocabItem: vItem }))
        });
        openInspectorBySid(sid, 0, initialMode || 'animate');
    }

    function openSingleCharInspector(ch, lessonNum) {
        openWordInspector(ch, lessonNum, 'animate');
    }

    function renderInspectorContent(autoSpeak) {
        ensureIndexes();
        const record = sentenceRegistry.get(inspectorState.sid);
        if (!record) return;
        const entry = record.chars[inspectorState.cidx];
        if (!entry) return;

        const ch = entry.ch;
        const strokeCnt = getStrokeCount(ch);
        const lessonNum = record.meta.lesson || (entry.vocabItem && entry.vocabItem.l) || null;

        const stripEl = document.getElementById('inspSentenceStrip');
        stripEl.innerHTML = '';
        record.chars.forEach((ce, idx) => {
            const btn = document.createElement('button');
            btn.className = 'insp-char-pill' + (idx === inspectorState.cidx ? ' active' : '');
            btn.textContent = ce.ch;
            btn.onclick = () => {
                inspectorState.cidx = idx;
                renderInspectorContent(true);
            };
            stripEl.appendChild(btn);
        });

        document.getElementById('inspStrokeCountBadge').textContent = strokeCnt ? `🖌️ ${strokeCnt} nét` : '🖌️ Chữ Hán';
        document.getElementById('inspLessonBadge').textContent = lessonNum ? `Bài ${lessonNum}` : 'HSK 2';

        const decompInfo = (window.CHAR_DECOMP_DB && window.CHAR_DECOMP_DB[ch]) || null;
        const singleVocabList = wordMapExact.get(ch) || [];
        const singleVocab = singleVocabList.find(x => x.l === lessonNum) || singleVocabList[0] || null;
        const radInfo = radicalByChar.get(ch) || null;

        let mainPy = '';
        let mainMeaning = '';
        if (singleVocab) {
            mainPy = singleVocab.p + (decompInfo && decompInfo.hv ? ` • [${decompInfo.hv}]` : (singleVocab.hv ? ` • [${singleVocab.hv}]` : ''));
            mainMeaning = singleVocab.m;
        } else if (decompInfo) {
            mainPy = (decompInfo.py || '') + (decompInfo.hv ? ` • [${decompInfo.hv}]` : '');
            mainMeaning = entry.vocabItem ? `Trong từ "${entry.wordText}" (${entry.vocabItem.m})` : (radInfo ? `Bộ ${radInfo.hv} — ${radInfo.m}` : '');
        } else if (radInfo) {
            mainPy = radInfo.p;
            mainMeaning = `Bộ ${radInfo.hv} — ${radInfo.m}`;
        }

        document.getElementById('inspMainCharTitle').innerHTML = `
            <span class="hanzi-font-style insp-big-char-inline">${ch}</span>
            <div class="insp-main-meta">
                <div class="insp-main-py">${mainPy || 'Chữ Hán trong bài học'}</div>
                <div class="insp-main-vi">${mainMeaning || 'Xem chiết tự bộ thủ bên dưới'}</div>
            </div>
        `;

        const detailEl = document.getElementById('inspDetailBox');
        let detailParts = [];

        if (entry.vocabItem && entry.wordText.length > 1) {
            const v = entry.vocabItem;
            detailParts.push(`
                <div class="insp-context-word-row" style="margin-bottom:8px;">
                    <div>
                        <span class="insp-tag">Từ ghép</span>
                        <strong class="hanzi-font-style" style="font-size:1.38rem; margin-left:6px;">${entry.wordText}</strong>
                        <span style="color:var(--primary); font-weight:700; margin-left:6px;">${v.p}</span>
                        ${v.hv ? `<span style="color:var(--muted); font-size:0.82rem;"> [${v.hv}]</span>` : ''}
                        ${v.pos ? `<span class="pos-badge">${v.pos}</span>` : ''}
                        <div style="margin-top:2px; color:var(--text); font-weight:600;">👉 Nghĩa: ${v.m}</div>
                    </div>
                    <button class="btn-soft-sm" id="inspSpeakWordInCtxBtn">🔊 Nghe từ</button>
                </div>
            `);
            detailParts.push(renderWordHanziiHtml(entry.wordText, v.tip, { showCharNotes: true, showWordTip: true }));
        } else {
            const activeTip = singleVocab ? singleVocab.tip : '';
            detailParts.push(renderWordHanziiHtml(ch, activeTip, { showCharNotes: true, showWordTip: Boolean(activeTip) }));
        }

        const related = (wordsByChar.get(ch) || []).slice(0, 6);
        if (related.length > 0) {
            const chips = related.map((rw) => {
                const cleanRw = String(rw.h).replace(/^\*+/, '');
                return `<button class="insp-related-chip" data-rword="${cleanRw}" data-rlesson="${rw.l}">
                    <span class="hanzi-font-style" style="font-size:1.1rem;">${cleanRw}</span>
                    <span>${rw.p}</span>
                    <span style="color:var(--muted); font-size:0.76rem;">(${rw.m.split(',')[0]})</span>
                </button>`;
            }).join('');
            detailParts.push(`
                <div style="margin-top:8px; padding-top:7px; border-top:1px dashed var(--teal-border);">
                    <div style="font-size:0.79rem; font-weight:700; margin-bottom:5px;">🔗 Từ vựng HSK 2 chứa chữ "${ch}" (chạm để nghe):</div>
                    <div class="insp-related-list">${chips}</div>
                </div>
            `);
        }

        detailEl.innerHTML = detailParts.join('') || `<div>Chữ <b>${ch}</b> trong câu hội thoại.</div>`;

        const ctxWordBtn = document.getElementById('inspSpeakWordInCtxBtn');
        if (ctxWordBtn && entry.wordText) {
            ctxWordBtn.onclick = () => AudioEngine.speakWord(entry.wordText, lessonNum);
        }
        detailEl.querySelectorAll('.insp-related-chip').forEach(btn => {
            btn.onclick = () => AudioEngine.speakWord(btn.dataset.rword, Number(btn.dataset.rlesson));
        });

        const lineBtn = document.getElementById('inspSpeakSentenceBtn');
        if (lineBtn) {
            const hasSent = record.meta && !record.meta.isVocabWord && (typeof record.meta.lineIdx === 'number' || record.sentence.length > 1);
            lineBtn.classList.toggle('hidden', !hasSent);
        }

        document.getElementById('inspPosCounter').textContent = `Chữ ${inspectorState.cidx + 1} / ${record.chars.length}`;
        document.getElementById('inspPrevCharBtn').disabled = inspectorState.cidx <= 0;
        document.getElementById('inspNextCharBtn').disabled = inspectorState.cidx >= record.chars.length - 1;

        updateInspectorModeUI();

        if (autoSpeak) {
            const M = window.AUDIO_MANIFEST || {};
            if (M.words && M.words[ch]) {
                AudioEngine.speakWord(ch, lessonNum);
            } else if (entry.wordText && M.words && M.words[entry.wordText]) {
                AudioEngine.speakWord(entry.wordText, lessonNum);
            } else {
                AudioEngine.speakWord(ch, lessonNum);
            }
        }
    }

    function setInspectorMode(mode) {
        inspectorState.mode = mode;
        updateInspectorModeUI();
    }

    function updateInspectorModeUI() {
        const record = sentenceRegistry.get(inspectorState.sid);
        if (!record) return;
        const entry = record.chars[inspectorState.cidx];
        if (!entry) return;
        const ch = entry.ch;

        document.getElementById('inspModeAnimBtn').classList.toggle('active', inspectorState.mode === 'animate');
        document.getElementById('inspModeQuizBtn').classList.toggle('active', inspectorState.mode === 'quiz');

        const stage = document.getElementById('inspStrokeStage');
        const statusEl = document.getElementById('inspStrokeStatus');
        stage.innerHTML = '';
        inspectorState.writer = null;

        const colors = getInspectorColors();

        if (typeof HanziWriter === 'undefined') {
            stage.innerHTML = `<div class="hanzi-font-style" style="font-size:120px; line-height:184px;">${ch}</div>`;
            statusEl.textContent = 'Đang hiển thị chữ mẫu Khải Thư';
            return;
        }

        if (inspectorState.mode === 'animate') {
            statusEl.textContent = '✍️ Đang vẽ từng nét theo thứ tự bút thuận chuẩn (màu xanh ngọc là Bộ thủ)';
            const writer = createOfflineWriter(stage, ch, {
                width: 184,
                height: 184,
                padding: 10,
                strokeAnimationSpeed: 1.1,
                delayBetweenStrokes: 180,
                strokeColor: colors.strokeColor,
                radicalColor: colors.radicalColor,
                showOutline: true,
                outlineColor: colors.outlineColor,
                onLoadCharDataError: () => {
                    stage.innerHTML = `<div class="hanzi-font-style" style="font-size:120px; line-height:184px;">${ch}</div>`;
                    statusEl.textContent = 'Hiển thị chữ mẫu viết tay chuẩn';
                }
            });
            inspectorState.writer = writer;
            if (writer) {
                writer.hideCharacter();
                writer.animateCharacter();
            }
        } else {
            statusEl.innerHTML = `🎯 Dùng chuột hoặc ngón tay viết từng nét chữ <b>${ch}</b> trực tiếp vào ô kẻ bên trên!`;
            const writer = createOfflineWriter(stage, ch, {
                width: 184,
                height: 184,
                padding: 10,
                showCharacter: false,
                showOutline: true,
                outlineColor: colors.outlineColor,
                strokeColor: colors.strokeColor,
                radicalColor: colors.radicalColor,
                drawingColor: colors.drawingColor,
                highlightColor: colors.highlightColor,
                drawingWidth: 16,
                showHintAfterMisses: 2,
                highlightOnComplete: true
            });
            inspectorState.writer = writer;
            if (writer) {
                writer.quiz({
                    onMistake: (sd) => {
                        statusEl.innerHTML = `<span style="color:var(--warning-text);">⚠️ Nét ${sd.strokeNum + 1} chưa đúng hướng (sai ${sd.mistakesOnStroke} lần). Sai 2 lần sẽ hiện nét gợi ý!</span>`;
                    },
                    onCorrectStroke: (sd) => {
                        statusEl.innerHTML = `<span style="color:var(--success);">✅ Nét ${sd.strokeNum + 1} chính xác! (Còn ${sd.strokesRemaining} nét)</span>`;
                    },
                    onComplete: (sum) => {
                        statusEl.innerHTML = `<span style="color:var(--success);">🎉 Tuyệt vời! Bạn đã viết xong chữ "${ch}" (${sum.totalMistakes === 0 ? 'chuẩn 100%!' : sum.totalMistakes + ' lỗi nhỏ'}).</span>`;
                        AudioEngine.speakWord(ch, record.meta.lesson);
                    }
                });
            }
        }
    }

    function replayInspectorStroke() {
        updateInspectorModeUI();
    }

    function speakInspectorChar() {
        const record = sentenceRegistry.get(inspectorState.sid);
        if (!record) return;
        const entry = record.chars[inspectorState.cidx];
        if (!entry) return;
        AudioEngine.speakWord(entry.ch, record.meta.lesson);
    }

    function speakInspectorSentence() {
        const record = sentenceRegistry.get(inspectorState.sid);
        if (!record) return;
        const m = record.meta || {};
        if (typeof m.lesson === 'number' && typeof m.section === 'number' && typeof m.lineIdx === 'number') {
            AudioEngine.playDialogueLine(m.lesson, m.section, m.lineIdx, record.sentence, 0.95);
        } else {
            AudioEngine.speakRawTTS(record.sentence, 0.9);
        }
    }

    function prevInspectorChar() {
        if (inspectorState.cidx > 0) {
            inspectorState.cidx--;
            renderInspectorContent(true);
        }
    }

    function nextInspectorChar() {
        const record = sentenceRegistry.get(inspectorState.sid);
        if (record && inspectorState.cidx < record.chars.length - 1) {
            inspectorState.cidx++;
            renderInspectorContent(true);
        }
    }

    function closeCharInspector(e) {
        if (e && e.target !== document.getElementById('charInspectorModal')) return;
        const modal = document.getElementById('charInspectorModal');
        if (modal) modal.classList.add('hidden');
    }

    function isCharInspectorOpen() {
        const modal = document.getElementById('charInspectorModal');
        return modal && !modal.classList.contains('hidden');
    }

    document.addEventListener('click', (e) => {
        const radPill = e.target.closest('.hanzii-part-pill[data-kangxi-id]');
        if (radPill) {
            e.stopPropagation();
            const kid = Number(radPill.dataset.kangxiId);
            if (kid && typeof window.openRadicalModalByKangxiId === 'function') {
                window.openRadicalModalByKangxiId(kid);
            }
            return;
        }

        const charEl = e.target.closest('.dlg-char-btn');
        if (!charEl) return;
        e.stopPropagation();
        const sid = Number(charEl.dataset.sid);
        const cidx = Number(charEl.dataset.cidx);
        openInspectorBySid(sid, cidx, 'animate');
    });

    window.StrokeInspector = {
        createWriter: createOfflineWriter,
        getStrokeCount: getStrokeCount,
        renderCharHanziiRowHtml: renderCharHanziiRowHtml,
        renderWordHanziiHtml: renderWordHanziiHtml,
        resetRegistry: resetSentenceRegistry,
        renderInteractiveSentenceHtml: renderInteractiveSentenceHtml,
        openSingleChar: openSingleCharInspector,
        openWord: openWordInspector,
        setMode: setInspectorMode,
        replay: replayInspectorStroke,
        speakChar: speakInspectorChar,
        speakSentence: speakInspectorSentence,
        prevChar: prevInspectorChar,
        nextChar: nextInspectorChar,
        close: closeCharInspector,
        isOpen: isCharInspectorOpen
    };
})();

// Hi Chinese HSK 2 — Studio Audio Engine (New HSK 3.0 Cấp 2 PowerPoint MP3 + Smart Offline/TTS Fallback)
(function () {
    let activeAudio = null;
    let playToken = 0;

    function cleanHanziText(h) {
        return String(h || '').replace(/^\*+/, '').trim();
    }

    function isFallbackManifestKey(prefix, key) {
        const fb = (window.AUDIO_MANIFEST && window.AUDIO_MANIFEST.fallbackKeys) || [];
        return fb.indexOf(prefix + ':' + key) !== -1;
    }

    function stopAllAudio() {
        playToken++;
        if (activeAudio) {
            try {
                activeAudio.onended = null;
                activeAudio.onerror = null;
                activeAudio.pause();
                activeAudio.currentTime = 0;
            } catch (e) {}
            activeAudio = null;
        }
        if ('speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
    }

    function speakBrowserTTS(text, rate, onFinish) {
        const clean = cleanHanziText(text);
        if (!clean || !('speechSynthesis' in window)) {
            if (onFinish) onFinish();
            return;
        }
        const myToken = ++playToken;
        try { window.speechSynthesis.cancel(); } catch (e) {}

        const u = new SpeechSynthesisUtterance(clean);
        u.lang = 'zh-CN';
        u.rate = Math.max(0.55, Math.min(1.35, rate || 0.9));
        let doneCalled = false;
        const finish = () => {
            if (doneCalled || myToken !== playToken) return;
            doneCalled = true;
            if (onFinish) onFinish();
        };
        u.onend = finish;
        u.onerror = finish;
        window.speechSynthesis.speak(u);
    }

    function playMp3WithFallback(relUrl, rate, fallbackText, onFinish) {
        stopAllAudio();
        const myToken = ++playToken;

        if (!relUrl) {
            speakBrowserTTS(fallbackText, rate, onFinish);
            return;
        }

        const audio = new Audio(relUrl);
        activeAudio = audio;
        const targetRate = Math.max(0.55, Math.min(1.4, rate || 1.0));
        audio.playbackRate = targetRate;
        if ('preservesPitch' in audio) audio.preservesPitch = true;
        if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;

        let finished = false;
        const done = () => {
            if (finished || myToken !== playToken) return;
            finished = true;
            if (activeAudio === audio) activeAudio = null;
            if (onFinish) onFinish();
        };

        audio.onended = done;
        audio.onerror = () => {
            if (finished || myToken !== playToken) return;
            finished = true;
            if (activeAudio === audio) activeAudio = null;
            speakBrowserTTS(fallbackText, rate, onFinish);
        };

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                if (finished || myToken !== playToken) return;
                finished = true;
                if (activeAudio === audio) activeAudio = null;
                speakBrowserTTS(fallbackText, rate, onFinish);
            });
        }
    }

    function speakWordAudio(hanzi, lessonOptional, rate, onFinish) {
        const clean = cleanHanziText(hanzi);
        if (!clean) {
            if (onFinish) onFinish();
            return;
        }
        const M = window.AUDIO_MANIFEST || {};
        let url = null;

        if (lessonOptional && M.lessonWords && M.lessonWords[`${lessonOptional}_${clean}`]) {
            url = M.lessonWords[`${lessonOptional}_${clean}`];
        } else if (M.words && M.words[clean]) {
            url = M.words[clean];
        }

        if (url) {
            playMp3WithFallback(url, rate || 1.0, clean, onFinish);
        } else {
            speakBrowserTTS(clean, rate || 0.88, onFinish);
        }
    }

    function playDialogueLineAudio(lesson, section, lineIdx, fallbackText, rate, onFinish) {
        const M = window.AUDIO_MANIFEST || {};
        const key = `L${lesson}_S${section}_L${lineIdx}`;
        const url = M.lines && M.lines[key];
        if (url) {
            playMp3WithFallback(url, rate || 1.0, fallbackText, onFinish);
        } else {
            speakBrowserTTS(fallbackText, rate || 0.9, onFinish);
        }
    }

    function playDialogueSectionTrack(lesson, section, rate, onFinish) {
        const M = window.AUDIO_MANIFEST || {};
        const key = `L${lesson}_S${section}`;
        const url = M.sections && M.sections[key];
        if (!url) return false;
        playMp3WithFallback(url, rate || 1.0, '', onFinish);
        return true;
    }

    function hasDialogueSectionTrack(lesson, section) {
        const M = window.AUDIO_MANIFEST || {};
        return Boolean(M.sections && M.sections[`L${lesson}_S${section}`]);
    }

    function playSentenceItemAudio(sentKey, fallbackText, rate, onFinish) {
        const M = window.AUDIO_MANIFEST || {};
        const url = M.sentences && M.sentences[sentKey];
        if (url) {
            playMp3WithFallback(url, rate || 1.0, fallbackText, onFinish);
        } else {
            speakBrowserTTS(fallbackText, rate || 0.9, onFinish);
        }
    }

    window.AudioEngine = {
        stop: stopAllAudio,
        speakWord: speakWordAudio,
        playDialogueLine: playDialogueLineAudio,
        playDialogueSectionTrack: playDialogueSectionTrack,
        hasDialogueSectionTrack: hasDialogueSectionTrack,
        playSentenceItem: playSentenceItemAudio,
        isFallbackKey: isFallbackManifestKey,
        speakRawTTS: speakBrowserTTS
    };
})();

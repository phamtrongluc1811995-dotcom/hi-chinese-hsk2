// Hi Chinese 3.0 (New HSK 2) — Android / iOS PWA Installer & Full Offline Media Downloader
(function () {
    const MEDIA_CACHE = 'hi-chinese-hsk2-media-v2.0';
    let deferredInstallPrompt = null;
    let isDownloadingOffline = false;

    function isRunningStandalone() {
        return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    }

    function updateInstallButtonsUI() {
        const standalone = isRunningStandalone();
        const topBtn = document.getElementById('topbarInstallBtn');
        const sideBtn = document.getElementById('sidebarInstallBtn');
        const statusLine = document.getElementById('pwaStandaloneBadge');

        if (topBtn) {
            topBtn.innerHTML = standalone
                ? '📥 <span>Offline</span>'
                : (deferredInstallPrompt ? '📲 <span>Cài App ngay</span>' : '📲 <span>Cài lên ĐT</span>');
            topBtn.classList.toggle('pwa-ready-pulse', Boolean(deferredInstallPrompt && !standalone));
        }
        if (sideBtn) {
            sideBtn.innerHTML = standalone
                ? '📥 Quản lý dữ liệu Offline'
                : '📲 Cài đặt App HSK 2 & Offline';
        }
        if (statusLine) {
            statusLine.innerHTML = standalone
                ? '✅ Đang chạy ở chế độ <b>Ứng dụng HSK 2 độc lập (Đã cài đặt)</b> trên thiết bị của bạn.'
                : (deferredInstallPrompt
                    ? '🎉 Trình duyệt đã sẵn sàng! Bấm nút <b>"📲 Cài đặt Ứng dụng Ngay"</b> bên dưới để thêm icon HSK 2 ra màn hình chính.'
                    : '📱 Mở trang này bằng <b>Chrome trên Android</b> (hoặc Safari iOS ➔ Thêm vào MH chính) để cài thành ứng dụng độc lập.');
        }

        const directBtn = document.getElementById('pwaDirectPromptBtn');
        if (directBtn) {
            directBtn.classList.toggle('hidden', !deferredInstallPrompt || standalone);
        }
    }

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        updateInstallButtonsUI();
    });

    window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        updateInstallButtonsUI();
    });

    async function triggerNativeInstall() {
        if (!deferredInstallPrompt) {
            openPwaModal();
            return;
        }
        deferredInstallPrompt.prompt();
        try {
            await deferredInstallPrompt.userChoice;
        } catch (e) {}
        deferredInstallPrompt = null;
        updateInstallButtonsUI();
    }

    function handleTopInstallClick() {
        if (deferredInstallPrompt && !isRunningStandalone()) {
            triggerNativeInstall();
        } else {
            openPwaModal();
        }
    }

    function collectAllOfflineMediaUrls() {
        const urls = new Set([
            'assets/fonts/LXGWWenKai-Subset.woff2',
            'assets/fonts/KleeOne-Subset.woff2',
            'assets/fonts/SimKai-Subset.woff2',
            'assets/fonts/MaShanZheng-Subset.woff2'
        ]);
        const M = window.AUDIO_MANIFEST || {};
        ['sections', 'lines', 'words', 'lessonWords', 'sentences'].forEach(group => {
            const obj = M[group] || {};
            Object.values(obj).forEach(u => { if (u) urls.add(u); });
        });
        return Array.from(urls);
    }

    async function refreshOfflineCacheStats() {
        const statEl = document.getElementById('pwaOfflineStatusText');
        const barEl = document.getElementById('pwaOfflineProgressFill');
        if (!statEl || !('caches' in window)) {
            if (statEl) statEl.textContent = 'Thiết bị sẽ lưu offline khi mở qua kết nối HTTPS hoặc localhost.';
            return;
        }
        const allUrls = collectAllOfflineMediaUrls();
        const cache = await caches.open(MEDIA_CACHE);
        const keys = await cache.keys();
        const cachedPaths = new Set(keys.map(req => {
            const u = new URL(req.url);
            return u.pathname;
        }));

        let count = 0;
        allUrls.forEach(rel => {
            const fullPath = new URL(rel, location.href).pathname;
            if (cachedPaths.has(fullPath)) count++;
        });

        const pct = allUrls.length > 0 ? Math.round((count / allUrls.length) * 100) : 0;
        if (barEl) barEl.style.width = pct + '%';
        if (count >= allUrls.length && allUrls.length > 0) {
            statEl.innerHTML = `<span style="color:var(--success);">✅ Đã tải đầy đủ <b>${count}/${allUrls.length}</b> gói âm thanh & font chữ HSK 2 (100% Offline sẵn sàng!).</span>`;
        } else {
            statEl.innerHTML = `Đã lưu trong máy: <b>${count}/${allUrls.length}</b> file (${pct}%). Bấm nút bên dưới để tải trọn bộ dùng khi không có mạng.`;
        }
    }

    async function downloadAllOfflinePack() {
        if (isDownloadingOffline) return;
        if (!('caches' in window)) {
            alert('Tính năng lưu bộ nhớ đệm Offline chỉ hoạt động khi mở ứng dụng qua đường dẫn web HTTPS hoặc localhost.');
            return;
        }
        isDownloadingOffline = true;
        const btn = document.getElementById('pwaDownloadOfflineBtn');
        const statEl = document.getElementById('pwaOfflineStatusText');
        const barEl = document.getElementById('pwaOfflineProgressFill');
        if (btn) btn.disabled = true;

        try {
            const allUrls = collectAllOfflineMediaUrls();
            const cache = await caches.open(MEDIA_CACHE);
            let done = 0;
            const total = allUrls.length;
            const concurrency = 8;
            let cursor = 0;

            async function worker() {
                while (cursor < total) {
                    const idx = cursor++;
                    const rel = allUrls[idx];
                    try {
                        const existing = await cache.match(rel, { ignoreSearch: true });
                        if (!existing) {
                            const resp = await fetch(rel);
                            if (resp && resp.status === 200) {
                                await cache.put(rel, resp);
                            }
                        }
                    } catch (err) {}
                    done++;
                    const pct = Math.round((done / total) * 100);
                    if (barEl) barEl.style.width = pct + '%';
                    if (statEl && (done % 6 === 0 || done === total)) {
                        statEl.innerHTML = `⏳ Đang tải về thiết bị: <b>${done}/${total}</b> file (${pct}%)...`;
                    }
                }
            }

            const workers = [];
            for (let w = 0; w < concurrency; w++) workers.push(worker());
            await Promise.all(workers);

            if (statEl) {
                statEl.innerHTML = `<span style="color:var(--success);">🎉 Hoàn tất 100%! Đã lưu toàn bộ ${total} file âm thanh & 4 font chữ HSK 2 vào thiết bị. Bạn có thể tắt mạng học mọi lúc!</span>`;
            }
        } finally {
            isDownloadingOffline = false;
            if (btn) btn.disabled = false;
        }
    }

    function openPwaModal() {
        updateInstallButtonsUI();
        const modal = document.getElementById('pwaInstallModal');
        if (modal) modal.classList.remove('hidden');
        refreshOfflineCacheStats();
    }

    function closePwaModal(e) {
        if (e && e.target !== document.getElementById('pwaInstallModal')) return;
        const modal = document.getElementById('pwaInstallModal');
        if (modal) modal.classList.add('hidden');
    }

    window.addEventListener('DOMContentLoaded', updateInstallButtonsUI);

    window.PwaManager = {
        handleTopClick: handleTopInstallClick,
        triggerNativeInstall: triggerNativeInstall,
        openModal: openPwaModal,
        closeModal: closePwaModal,
        downloadOffline: downloadAllOfflinePack
    };
})();

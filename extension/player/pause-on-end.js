(() => {
    'use strict';

    const preference = 'pauseOnEnd';
    const playerSelector = '.basePlayerContainer, [data-e2e-vid], [data-e2e="video-detail"], .xgplayer:has([data-e2e="video-info"])';
    const suppressedLoops = new WeakSet();
    let enabled = true;
    let preferenceChanged = false;

    /** 只处理作品播放器，保留精选封面的预览行为。 */
    function isPlayerVideo(video) {
        return video instanceof HTMLVideoElement
            && !video.closest('.discover-video-card-item')
            && video.closest(playerSelector) !== null;
    }

    /** 原生循环会跳过 ended 事件，关闭开关时只恢复扩展取消过的循环。 */
    function syncLoop(video) {
        if (!enabled || !isPlayerVideo(video)) {
            if (suppressedLoops.delete(video)) video.loop = true;
            return;
        }
        if (!video.loop) return;
        suppressedLoops.add(video);
        video.loop = false;
    }

    window.addEventListener('play', ({ target }) => syncLoop(target), true);
    // 播放器可能在开播后重新开启循环。
    window.addEventListener('timeupdate', ({ target }) => {
        if (enabled && target.loop) syncLoop(target);
    }, true);
    window.addEventListener('ended', (event) => {
        const video = event.target;
        if (!enabled || !isPlayerVideo(video)) return;
        // 在站点响应播放结束并重播或切换作品前，保留片尾的暂停状态。
        event.stopImmediatePropagation();
        video.pause();
    }, true);

    /** 已打开的页面切换设置时，当前视频也立即生效。 */
    function applyPreference(value) {
        enabled = value !== false;
        for (const video of document.querySelectorAll('video')) syncLoop(video);
    }

    chrome.storage.local.onChanged.addListener((changes) => {
        if (!changes[preference]) return;
        preferenceChanged = true;
        applyPreference(changes[preference].newValue);
    });
    chrome.storage.local.get({ [preference]: true }).then((settings) => {
        if (!preferenceChanged) applyPreference(settings[preference]);
    }).catch((error) => console.warn('读取播完自动暂停设置失败', error));
})();

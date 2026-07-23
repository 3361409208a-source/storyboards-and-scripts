/* ==========================================================================
   《我重启了AI大模型时代》—— 100集剧本与分镜头在线审阅系统逻辑
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  let allEpisodes = [];
  let allStoryboards = [];
  let allDocs = [];
  let currentFileIndex = 0;
  let currentMode = 'literary'; // 'literary' | 'storyboard' | 'doc'
  let autoScrollTimer = null;

  // DOM Elements
  const docsList = document.getElementById('docsList');
  const phaseAccordion = document.getElementById('phaseAccordion');
  const scriptContainer = document.getElementById('scriptContainer');
  const currentEpPill = document.getElementById('currentEpPill');
  const readingProgress = document.getElementById('readingProgress');
  const prevEpBtn = document.getElementById('prevEpBtn');
  const nextEpBtn = document.getElementById('nextEpBtn');
  const prevEpBtnFooter = document.getElementById('prevEpBtnFooter');
  const nextEpBtnFooter = document.getElementById('nextEpBtnFooter');
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');
  const fontSizeSlider = document.getElementById('fontSizeSlider');
  const copyBtn = document.getElementById('copyBtn');
  const autoScrollToggle = document.getElementById('autoScrollToggle');
  const fullScreenBtn = document.getElementById('fullScreenBtn');
  const shortcutsBtn = document.getElementById('shortcutsBtn');
  const modalOverlay = document.getElementById('modalOverlay');
  const closeModal = document.getElementById('closeModal');
  const toast = document.getElementById('toast');

  // Mode Switch Tabs
  const modeLiteraryBtn = document.getElementById('modeLiteraryBtn');
  const modeStoryboardBtn = document.getElementById('modeStoryboardBtn');
  const sidebarMainTitle = document.getElementById('sidebarMainTitle');
  const totalEpBadge = document.getElementById('totalEpBadge');

  const PHASES = [
    { title: '第一阶段 (1-10集)：暗夜降临与架构觉醒', min: 1, max: 10 },
    { title: '第二阶段 (11-20集)：匿名霸榜，震惊硅谷', min: 11, max: 20 },
    { title: '第三阶段 (21-30集)：Agent之战，生态夺取', min: 21, max: 30 },
    { title: '第四阶段 (31-40集)：AGI前夜，自我演化', min: 31, max: 40 },
    { title: '第五阶段 (41-60集)：跨国做空，金融死斗', min: 41, max: 60 },
    { title: '第六阶段 (61-80集)：财阀围剿，开源信仰', min: 61, max: 80 },
    { title: '第七阶段 (81-100集)：AGI时刻，世界重置', min: 81, max: 100 }
  ];

  // Fetch file list
  async function loadFileList() {
    try {
      const res = await fetch('/api/files');
      const data = await res.json();
      allEpisodes = data.episodes || [];
      allStoryboards = data.storyboards || [];
      allDocs = data.docs || [];

      renderDocsList();
      renderPhaseAccordion();

      // Default: Load Episode 1
      loadEpisode(0);
    } catch (err) {
      console.error('加载文件列表失败:', err);
      scriptContainer.innerHTML = `<div class="error-msg">加载失败: ${err.message}</div>`;
    }
  }

  // Render Docs List
  function renderDocsList() {
    docsList.innerHTML = allDocs.map(doc => `
      <li>
        <a href="#" data-filename="${doc.filename}" class="doc-link">
          <span><i class="ri-file-text-line"></i> ${doc.typeName}</span>
          <i class="ri-arrow-right-s-line"></i>
        </a>
      </li>
    `).join('');

    document.querySelectorAll('.doc-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        loadDoc(link.getAttribute('data-filename'));
      });
    });
  }

  // Render Episode / Storyboard Accordion
  function renderPhaseAccordion() {
    const list = (currentMode === 'storyboard') ? allStoryboards : allEpisodes;
    totalEpBadge.textContent = `${list.length} 集`;
    sidebarMainTitle.innerHTML = currentMode === 'storyboard' 
      ? `<i class="ri-camera-lens-line"></i> 导演分镜脚本` 
      : `<i class="ri-folder-film-line"></i> 100集文学剧本`;

    phaseAccordion.innerHTML = PHASES.map((phase, idx) => {
      const eps = list.filter(ep => ep.epNum >= phase.min && ep.epNum <= phase.max);
      return `
        <div class="phase-group">
          <div class="phase-header" data-target="phase-body-${idx}">
            <span><i class="ri-pantone-line"></i> ${phase.title}</span>
            <span class="count-badge">${eps.length} 集</span>
          </div>
          <ul id="phase-body-${idx}" class="phase-ep-list">
            ${eps.map(ep => `
              <li>
                <a href="#" data-epnum="${ep.epNum}" class="ep-link">
                  <span class="ep-num-pill">第${ep.epNum}集</span>
                  <span>${ep.title.replace(/^第\d+集[：\s]*/, '')}</span>
                </a>
              </li>
            `).join('')}
          </ul>
        </div>
      `;
    }).join('');

    document.querySelectorAll('.phase-header').forEach(header => {
      header.addEventListener('click', () => {
        const body = document.getElementById(header.getAttribute('data-target'));
        if (body) body.style.display = body.style.display === 'none' ? 'block' : 'none';
      });
    });

    document.querySelectorAll('.ep-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const epNum = parseInt(link.getAttribute('data-epnum'), 10);
        const list = (currentMode === 'storyboard') ? allStoryboards : allEpisodes;
        const index = list.findIndex(ep => ep.epNum === epNum);
        if (index !== -1) loadEpisode(index);
      });
    });
  }

  // Load specific Episode / Storyboard
  async function loadEpisode(index) {
    const list = (currentMode === 'storyboard') ? allStoryboards : allEpisodes;
    if (index < 0 || index >= list.length) return;
    currentFileIndex = index;

    const ep = list[index];
    const modeTag = currentMode === 'storyboard' ? '分镜' : '剧本';
    currentEpPill.textContent = `第 ${ep.epNum} / ${list.length} 集 (${modeTag})`;
    readingProgress.textContent = `阅读进度: ${ep.epNum} / ${list.length} 集`;

    document.querySelectorAll('.ep-link, .doc-link').forEach(el => el.classList.remove('active'));
    const activeLink = document.querySelector(`.ep-link[data-epnum="${ep.epNum}"]`);
    if (activeLink) activeLink.classList.add('active');

    prevEpBtn.disabled = prevEpBtnFooter.disabled = (index === 0);
    nextEpBtn.disabled = nextEpBtnFooter.disabled = (index === list.length - 1);

    await fetchAndDisplayFile(ep.filename);
  }

  // Load Doc
  async function loadDoc(filename) {
    currentMode = 'doc';
    currentEpPill.textContent = filename;
    document.querySelectorAll('.ep-link, .doc-link').forEach(el => el.classList.remove('active'));
    const activeLink = document.querySelector(`.doc-link[data-filename="${filename}"]`);
    if (activeLink) activeLink.classList.add('active');

    await fetchAndDisplayFile(filename);
  }

  // Fetch and display file HTML
  async function fetchAndDisplayFile(filename) {
    scriptContainer.innerHTML = `
      <div class="loading-spinner">
        <div class="spinner-ring"></div>
        <p>正在读取《我重启了AI大模型时代》数据...</p>
      </div>
    `;

    try {
      const res = await fetch(`/api/file/${encodeURIComponent(filename)}`);
      const data = await res.json();
      scriptContainer.innerHTML = data.html;
      scriptContainer.scrollTop = 0;
    } catch (err) {
      scriptContainer.innerHTML = `<div class="error-msg">读取失败: ${err.message}</div>`;
    }
  }

  // Mode Switch Handlers
  modeLiteraryBtn.addEventListener('click', () => {
    if (currentMode === 'literary') return;
    currentMode = 'literary';
    modeLiteraryBtn.classList.add('active');
    modeStoryboardBtn.classList.remove('active');
    renderPhaseAccordion();
    loadEpisode(0);
  });

  modeStoryboardBtn.addEventListener('click', () => {
    if (currentMode === 'storyboard') return;
    currentMode = 'storyboard';
    modeStoryboardBtn.classList.add('active');
    modeLiteraryBtn.classList.remove('active');
    renderPhaseAccordion();
    if (allStoryboards.length > 0) {
      loadEpisode(0);
    } else {
      scriptContainer.innerHTML = `<div class="error-msg">分镜头脚本正陆续生成中...</div>`;
    }
  });

  // Search
  let searchDebounce = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    const q = searchInput.value.trim();
    if (!q) {
      searchResults.classList.add('hidden');
      return;
    }

    searchDebounce = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        renderSearchResults(data.matches || []);
      } catch (err) {
        console.error('Search failed:', err);
      }
    }, 300);
  });

  function renderSearchResults(matches) {
    if (matches.length === 0) {
      searchResults.innerHTML = `<div class="search-item"><span class="item-snippet">未找到相关匹配</span></div>`;
    } else {
      searchResults.innerHTML = matches.map(m => `
        <div class="search-item" data-filename="${m.filename}">
          <div class="item-file">${m.filename} (第 ${m.lineNum} 行)</div>
          <div class="item-snippet">${escapeHtml(m.snippet)}</div>
        </div>
      `).join('');

      document.querySelectorAll('.search-item').forEach(item => {
        item.addEventListener('click', () => {
          const fn = item.getAttribute('data-filename');
          if (fn.startsWith('storyboard_')) {
            currentMode = 'storyboard';
            modeStoryboardBtn.classList.add('active');
            modeLiteraryBtn.classList.remove('active');
            renderPhaseAccordion();
            const idx = allStoryboards.findIndex(sb => sb.filename === fn);
            if (idx !== -1) loadEpisode(idx);
          } else {
            const epIdx = allEpisodes.findIndex(ep => ep.filename === fn);
            if (epIdx !== -1) {
              currentMode = 'literary';
              modeLiteraryBtn.classList.add('active');
              modeStoryboardBtn.classList.remove('active');
              renderPhaseAccordion();
              loadEpisode(epIdx);
            } else {
              loadDoc(fn);
            }
          }
          searchResults.classList.add('hidden');
        });
      });
    }
    searchResults.classList.remove('hidden');
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Nav Event Listeners
  prevEpBtn.addEventListener('click', () => loadEpisode(currentFileIndex - 1));
  nextEpBtn.addEventListener('click', () => loadEpisode(currentFileIndex + 1));
  prevEpBtnFooter.addEventListener('click', () => loadEpisode(currentFileIndex - 1));
  nextEpBtnFooter.addEventListener('click', () => loadEpisode(currentFileIndex + 1));

  // Font size slider
  fontSizeSlider.addEventListener('input', (e) => {
    scriptContainer.style.fontSize = `${e.target.value}px`;
  });

  // Copy script
  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(scriptContainer.innerText).then(() => {
      showToast('已成功复制内容！');
    });
  });

  // Auto Scroll (Teleprompter)
  autoScrollToggle.addEventListener('click', toggleAutoScroll);

  function toggleAutoScroll() {
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
      autoScrollToggle.classList.remove('active');
      showToast('提词自动滚动已暂停');
    } else {
      autoScrollToggle.classList.add('active');
      showToast('提词自动滚动已启动');
      autoScrollTimer = setInterval(() => {
        scriptContainer.scrollTop += 1.5;
        if (scriptContainer.scrollTop + scriptContainer.clientHeight >= scriptContainer.scrollHeight) {
          clearInterval(autoScrollTimer);
          autoScrollTimer = null;
          autoScrollToggle.classList.remove('active');
        }
      }, 30);
    }
  }

  // Fullscreen
  fullScreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  });

  // Shortcuts Modal
  shortcutsBtn.addEventListener('click', () => modalOverlay.classList.remove('hidden'));
  closeModal.addEventListener('click', () => modalOverlay.classList.add('hidden'));

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;

    if (e.key === 'ArrowLeft') {
      loadEpisode(currentFileIndex - 1);
    } else if (e.key === 'ArrowRight') {
      loadEpisode(currentFileIndex + 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      toggleAutoScroll();
    } else if (e.key === 'Escape') {
      modalOverlay.classList.add('hidden');
      searchResults.classList.add('hidden');
    }
  });

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2500);
  }

  // Initialize
  loadFileList();
});

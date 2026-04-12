/**
 * GitScope — Core Application Logic
 * Matches the functional and visual parity of v2 with professional structure.
 */

const APP_STATE = {
    allRepos: [],
    userProfile: {},
    favorites: JSON.parse(localStorage.getItem('gs_favs') || '[]'),
    apiToken: localStorage.getItem('gs_token') || '',
    debTimer: null,
    activeRepoTab: 'repos',
    activeMainTab: 'explorer',
    charts: {
        lang: null,
        stars: null
    },
    isDarkMode: true
};

const LANGUAGE_COLORS = {
    'JavaScript': '#f7df1e', 'TypeScript': '#3178c6', 'Python': '#3776ab', 'Java': '#b07219',
    'C': '#555', 'C++': '#f34b7d', 'C#': '#178600', 'Go': '#00add8', 'Rust': '#dea584',
    'Ruby': '#701516', 'PHP': '#4f5d95', 'Swift': '#f05138', 'Kotlin': '#7f52ff',
    'HTML': '#e34c26', 'CSS': '#563d7c', 'Shell': '#89e051', 'Dart': '#00b4ab',
    'Vue': '#41b883', 'Svelte': '#ff3e00', 'R': '#276dc3', 'Scala': '#c22d40',
    'Jupyter Notebook': '#f37626', 'Lua': '#000080', 'Elixir': '#6e4a7e',
};

// ── INITIALIZATION ──

document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
});

function initEventListeners() {
    // Theme & Navigation
    document.getElementById('themeBtn').addEventListener('click', toggleTheme);
    document.getElementById('logoHome').addEventListener('click', goHome);
    document.getElementById('navExplorer').addEventListener('click', () => switchMainTab('explorer'));
    document.getElementById('navDashboard').addEventListener('click', () => switchMainTab('dashboard'));
    document.getElementById('tabRepos').addEventListener('click', () => switchRepoTab('repos'));
    document.getElementById('tabFavs').addEventListener('click', () => switchRepoTab('favs'));
    
    // Settings Modal
    const settingsModal = document.getElementById('settingsModal');
    const tokenInput = document.getElementById('tokenInput');
    document.getElementById('settingsBtn').addEventListener('click', () => {
        tokenInput.value = APP_STATE.apiToken;
        settingsModal.classList.add('active');
    });
    document.getElementById('closeSettings').addEventListener('click', () => settingsModal.classList.remove('active'));
    document.getElementById('saveTokenBtn').addEventListener('click', () => {
        APP_STATE.apiToken = tokenInput.value.trim();
        localStorage.setItem('gs_token', APP_STATE.apiToken);
        settingsModal.classList.remove('active');
        showToast('✓ Token saved');
    });

    // Search
    document.getElementById('homeBtn').addEventListener('click', analyzeProfile);
    document.getElementById('homeInput').addEventListener('keydown', e => {
        if (e.key === 'Enter') analyzeProfile();
    });
    
    document.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            document.getElementById('homeInput').value = chip.dataset.user;
            analyzeProfile();
        });
    });
    
    // Filters
    document.getElementById('repoSearch').addEventListener('input', () => {
        clearTimeout(APP_STATE.debTimer);
        APP_STATE.debTimer = setTimeout(renderRepos, 280);
    });
    document.getElementById('langFilter').addEventListener('change', renderRepos);
    document.getElementById('sortBy').addEventListener('change', renderRepos);
    document.getElementById('typeFilter').addEventListener('change', renderRepos);
}

// ── API LOGIC ──

async function githubFetch(url) {
    const headers = { 'Accept': 'application/vnd.github+json' };
    if (APP_STATE.apiToken) headers['Authorization'] = `token ${APP_STATE.apiToken}`;
    
    try {
        const response = await fetch(url, { headers });
        if (response.ok || [404, 403, 429].includes(response.status)) return response;
    } catch (_) {}
    
    try {
        const proxy = 'https://cors-anywhere.herokuapp.com/';
        const response = await fetch(proxy + url, { headers: { ...headers, 'X-Requested-With': 'XMLHttpRequest' } });
        if (response.ok || [404, 403, 429].includes(response.status)) return response;
    } catch (_) {}
    
    return fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`);
}

async function analyzeProfile() {
    const username = document.getElementById('homeInput').value.trim();
    if (!username) return;

    const loader = document.getElementById('homeLoading');
    const errBox = document.getElementById('homeError');
    const btn = document.getElementById('homeBtn');

    loader.style.display = 'flex';
    errBox.style.display = 'none';
    btn.disabled = true;

    try {
        const [uRes, rRes] = await Promise.all([
            githubFetch(`https://api.github.com/users/${username}`),
            githubFetch(`https://api.github.com/users/${username}/repos?per_page=100&sort=updated`)
        ]);

        if (uRes.status === 404) throw new Error(`"${username}" not found.`);
        if ([403, 429].includes(uRes.status)) throw new Error('API Rate Limit reached. Add a token in settings.');
        if (!uRes.ok) throw new Error('GitHub API Error.');

        APP_STATE.userProfile = await uRes.json();
        const repos = await rRes.json();
        APP_STATE.allRepos = Array.isArray(repos) ? repos : [];

        buildExplorer();
        buildDashboard();
        document.getElementById('navCenter').style.display = 'flex';
        switchMainTab('explorer');
    } catch (e) {
        errBox.style.display = 'block';
        errBox.textContent = e.message;
    } finally {
        loader.style.display = 'none';
        btn.disabled = false;
    }
}

// ── RENDERING ──

function buildExplorer() {
    renderBanner();
    renderQStats();
    populateFilters();
    renderRepos();
    updateFavTab();
}

function renderBanner() {
    const u = APP_STATE.userProfile;
    const yr = new Date(u.created_at).getFullYear();
    document.getElementById('profileBanner').innerHTML = `
        <div class="banner-bg"></div>
        <div class="profile-body">
            <div class="avatar-wrap">
                <img class="avatar" src="${u.avatar_url}" alt="${u.login}">
                <div class="online-dot"></div>
            </div>
            <div class="profile-row">
                <div class="profile-left">
                    <div class="pname">${u.name || u.login}</div>
                    <div class="plogin">@${u.login}</div>
                    ${u.bio ? `<div class="pbio">${u.bio}</div>` : ''}
                    <div class="pmeta">
                        ${u.location ? `<div class="pmeta-item">📍 ${u.location}</div>` : ''}
                        ${u.blog ? `<div class="pmeta-item">🔗 <a href="${u.blog}" target="_blank" style="color:var(--accent);text-decoration:none">${u.blog.slice(0,30)}</a></div>` : ''}
                        <div class="pmeta-item">📅 Since ${yr}</div>
                        <div class="pmeta-item">👥 <strong>${fmt(u.followers)}</strong> followers</div>
                    </div>
                </div>
                <div class="profile-actions">
                    <a class="btn-outline" href="https://github.com/${u.login}" target="_blank">GitHub</a>
                    <button class="btn-outline" onclick="copyLink()">Copy URL</button>
                </div>
            </div>
        </div>`;
}

function renderQStats() {
    const agg = APP_STATE.allRepos.reduce((a, r) => {
        a.stars += r.stargazers_count;
        a.forks += r.forks_count;
        return a;
    }, { stars: 0, forks: 0 });

    const stats = [
        [agg.stars, 'Stars'],
        [agg.forks, 'Forks'],
        [APP_STATE.userProfile.public_repos, 'Repos'],
        [APP_STATE.userProfile.followers, 'Followers']
    ];

    document.getElementById('qstats').innerHTML = stats.map(([val, lbl]) => `
        <div class="qstat">
            <div class="qstat-val">${fmt(val)}</div>
            <div class="qstat-lbl">${lbl}</div>
        </div>`).join('');
}

function populateFilters() {
    const langs = [...new Set(APP_STATE.allRepos.filter(r => r.language).map(r => r.language))].sort();
    const sel = document.getElementById('langFilter');
    if (!sel) return;
    sel.innerHTML = '<option value="">All Languages</option>' +
        langs.map(l => `<option value="${l}">${l}</option>`).join('');
}

function renderRepos() {
    const q = document.getElementById('repoSearch').value.toLowerCase();
    const lang = document.getElementById('langFilter').value;
    const sort = document.getElementById('sortBy').value;
    const type = document.getElementById('typeFilter').value;

    let list = APP_STATE.allRepos.filter(r => 
        (!q || r.name.toLowerCase().includes(q)) &&
        (!lang || r.language === lang) &&
        (type === 'all' || (type === 'source' ? !r.fork : r.fork))
    );

    list.sort((a, b) => {
        if (sort === 'stars') return b.stargazers_count - a.stargazers_count;
        if (sort === 'forks') return b.forks_count - a.forks_count;
        if (sort === 'updated') return new Date(b.updated_at) - new Date(a.updated_at);
        return a.name.localeCompare(b.name);
    });

    document.getElementById('repoCount').textContent = `${list.length} repos`;
    const grid = document.getElementById('repoGrid');
    grid.innerHTML = list.map((r, i) => createRepoCard(r, i)).join('');
    bindFavEvents(grid);
}

function createRepoCard(r, i) {
    const isFav = APP_STATE.favorites.includes(r.id);
    const col = LANGUAGE_COLORS[r.language] || '#64748b';
    return `
        <div class="repo-card ${r.fork ? 'forked' : ''}" style="animation-delay:${i * 0.02}s">
            <div class="repo-head">
                <a class="repo-name" href="${r.html_url}" target="_blank">${r.name}</a>
                <button class="fav-btn ${isFav ? 'active' : ''}" data-id="${r.id}">♥</button>
            </div>
            <div class="repo-desc">${r.description || 'No description.'}</div>
            <div class="repo-foot">
                <span class="rstat">⭐ ${fmt(r.stargazers_count)}</span>
                <span class="rstat">🍴 ${fmt(r.forks_count)}</span>
                ${r.language ? `<span class="lang-pill"><span class="lang-dot2" style="background:${col}"></span>${r.language}</span>` : ''}
            </div>
        </div>`;
}

// ── DASHBOARD ──

function buildDashboard() {
    if (APP_STATE.charts.lang) APP_STATE.charts.lang.destroy();
    if (APP_STATE.charts.stars) APP_STATE.charts.stars.destroy();

    const u = APP_STATE.userProfile;
    const agg = APP_STATE.allRepos.reduce((a, r) => {
        if (r.language) a.langs[r.language] = (a.langs[r.language] || 0) + 1;
        a.stars += r.stargazers_count;
        return a;
    }, { langs: {}, stars: 0 });

    const topLangs = Object.entries(agg.langs).sort((a, b) => b[1] - a[1]).slice(0, 7);
    const topRepos = [...APP_STATE.allRepos].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 8);

    document.getElementById('dashGrid').innerHTML = `
        <div class="card id-card">
            <div class="card-title">Profile</div>
            <img class="id-avatar" src="${u.avatar_url}">
            <div class="id-name">${u.name || u.login}</div>
            <div class="id-login">@${u.login}</div>
            <div class="id-detail">
                <div class="id-row">Followers <strong>${fmt(u.followers)}</strong></div>
                <div class="id-row">Repos <strong>${u.public_repos}</strong></div>
            </div>
            <div class="badge-row">
                ${topLangs.length >= 3 ? '<span class="badge purple">Polyglot</span>' : ''}
                ${agg.stars >= 50 ? '<span class="badge green">Popular</span>' : ''}
            </div>
        </div>
        <div class="card">
            <div class="card-title">Language Distribution</div>
            <div class="chart-wrap"><canvas id="langChartCanvas"></canvas></div>
        </div>
        <div class="card" style="grid-column: 1/-1">
            <div class="card-title">Activity Heatmap</div>
            <div class="heatmap-wrap">${buildHeatmap()}</div>
        </div>
        <div class="card" style="grid-column: 1/-1">
            <div class="card-title">Top Repositories</div>
            <div class="top-repo-list">
                ${topRepos.map((r, i) => `
                    <div class="top-repo-item">
                        <div class="top-repo-rank rank-${i < 3 ? i + 1 : 'n'}">${i + 1}</div>
                        <div class="top-repo-info">
                            <a class="top-repo-name" href="${r.html_url}" target="_blank">${r.name}</a>
                        </div>
                        <div class="top-repo-stars">⭐ ${fmt(r.stargazers_count)}</div>
                    </div>`).join('')}
            </div>
        </div>`;

    setTimeout(() => {
        drawCharts(topLangs);
    }, 50);
}

function drawCharts(langData) {
    const ctx = document.getElementById('langChartCanvas');
    if (!ctx) return;
    APP_STATE.charts.lang = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: langData.map(d => d[0]),
            datasets: [{
                data: langData.map(d => d[1]),
                backgroundColor: langData.map(d => LANGUAGE_COLORS[d[0]] || '#64748b'),
                borderWidth: 0
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, cutout: '70%' }
    });
}

function buildHeatmap() {
    const now = new Date();
    const weeks = 53; // Show a full year for better visibility
    const cells = [];
    const monthLabels = [];
    let lastMonth = -1;

    for (let w = weeks - 1; w >= 0; w--) {
        const colDate = new Date(now);
        colDate.setDate(colDate.getDate() - (w * 7));

        // Add month label if it's a new month
        if (colDate.getMonth() !== lastMonth) {
            monthLabels.push(`<div class="hmap-month-lbl" style="grid-column: span 4;">${colDate.toLocaleString('default', { month: 'short' })}</div>`);
            lastMonth = colDate.getMonth();
        } else {
            // Placeholder to maintain spacing if needed (simplifying for now)
        }

        const col = [0, 1, 2, 3, 4, 5, 6].map(d => {
            const dt = new Date(now);
            dt.setDate(dt.getDate() - (w * 7 + (6 - d))); // Reverse day order to match GitHub (Sun at top)
            const key = dt.toISOString().slice(0, 10);
            const count = APP_STATE.allRepos.filter(r => r.pushed_at && r.pushed_at.slice(0, 10) === key).length;
            const lvl = count === 0 ? '' : count === 1 ? 'l1' : count <= 3 ? 'l2' : count <= 5 ? 'l3' : 'l4';
            return `<div class="hmap-cell ${lvl}" title="${key}: ${count} pushes"></div>`;
        });
        cells.push(`<div class="hmap-col">${col.join('')}</div>`);
    }

    const legend = `
        <div class="hmap-legend">
            <span>Less</span>
            <div class="hmap-cell"></div>
            <div class="hmap-cell l1"></div>
            <div class="hmap-cell l2"></div>
            <div class="hmap-cell l3"></div>
            <div class="hmap-cell l4"></div>
            <span>More</span>
        </div>
    `;

    return `
        <div class="heatmap-container">
            <div class="heatmap">${cells.join('')}</div>
            ${legend}
        </div>
    `;
}

// ── HELPERS ──

function switchMainTab(tab) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + tab).classList.add('active');
    document.getElementById('navExplorer').classList.toggle('active', tab === 'explorer');
    document.getElementById('navDashboard').classList.toggle('active', tab === 'dashboard');
}

function switchRepoTab(tab) {
    APP_STATE.activeRepoTab = tab;
    document.getElementById('repos-panel').style.display = tab === 'repos' ? 'block' : 'none';
    document.getElementById('favs-panel').style.display = tab === 'favs' ? 'block' : 'none';
    document.getElementById('tabRepos').classList.toggle('active', tab === 'repos');
    document.getElementById('tabFavs').classList.toggle('active', tab === 'favs');
    if (tab === 'favs') renderFavs();
}

function renderFavs() {
    const list = APP_STATE.allRepos.filter(r => APP_STATE.favorites.includes(r.id));
    const grid = document.getElementById('favGrid');
    grid.innerHTML = list.length ? list.map((r, i) => createRepoCard(r, i)).join('') : '<p>No favorites yet.</p>';
    bindFavEvents(grid);
}

function bindFavEvents(grid) {
    grid.querySelectorAll('.fav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.dataset.id);
            if (APP_STATE.favorites.includes(id)) {
                APP_STATE.favorites = APP_STATE.favorites.filter(x => x !== id);
            } else {
                APP_STATE.favorites.push(id);
            }
            localStorage.setItem('gs_favs', JSON.stringify(APP_STATE.favorites));
            renderRepos();
            updateFavTab();
            if (APP_STATE.activeRepoTab === 'favs') renderFavs();
        });
    });
}

function updateFavTab() {
    const n = APP_STATE.favorites.length;
    document.getElementById('tabFavs').textContent = `❤️ Favorites${n ? ` (${n})` : ''}`;
}

function toggleTheme() {
    APP_STATE.isDarkMode = !APP_STATE.isDarkMode;
    document.documentElement.setAttribute('data-theme', APP_STATE.isDarkMode ? 'dark' : 'light');
    document.getElementById('themeBtn').textContent = APP_STATE.isDarkMode ? '☀️' : '🌙';
}

function goHome() {
    switchMainTab('home');
    document.getElementById('navCenter').style.display = 'none';
}

function fmt(n) { return n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n; }

function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2000);
}

function copyLink() {
    navigator.clipboard.writeText(`https://github.com/${APP_STATE.userProfile.login}`);
    showToast('✓ Copied to clipboard');
}

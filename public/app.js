const API_BASE = '/dracin/drama';

// DOM Elements
const grids = {
    featured: document.getElementById('featuredGrid'),
    latest: document.getElementById('latestGrid'),
    indo: document.getElementById('indoGrid'),
    rank: document.getElementById('rankGrid'),
    search: document.getElementById('searchResultsGrid')
};

const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const searchSection = document.getElementById('searchResultsSection');

const detailModal = document.getElementById('detailModal');
const modalBody = document.getElementById('modalBody');
const episodesList = document.getElementById('episodesList');
const closeBtn = document.getElementById('closeModal');

const videoModal = document.getElementById('videoModal');
const videoPlayer = document.getElementById('videoPlayer');
const videoTitle = document.getElementById('videoTitle');
const closeVideoBtn = document.getElementById('closeVideoModal');

// Fetch Utility
async function fetchData(endpoint) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`);
        const data = await response.json();
        return data.status ? data.data : [];
    } catch (error) {
        console.error('Error fetching data:', error);
        return [];
    }
}

// Render Drama Card
function createCard(drama) {
    const card = document.createElement('div');
    card.className = 'card';
    card.onclick = () => openDramaDetail(drama.bookId || drama.id);

    const coverUrl = drama.cover || 'https://via.placeholder.com/300x400?text=No+Cover';
    const title = drama.title || 'Unknown Title';
    const epsCount = drama.chapterCount || '-';
    // Hot parameter works as playCount in some endpoints
    const playCount = (drama.playCount || drama.hot) ? (drama.playCount || drama.hot) : '-';

    card.innerHTML = `
        <div class="card-img-wrapper">
            <img src="${coverUrl}" alt="${title}" class="card-img" loading="lazy" onerror="this.src='https://via.placeholder.com/300x400?text=No+Cover'">
            <div class="card-badges">
                <div class="badge"><i class="fa-solid fa-layer-group"></i> ${epsCount}</div>
            </div>
        </div>
        <div class="card-info">
            <h3 class="card-title" title="${title}">${title}</h3>
            <div class="card-stats">
                <span><i class="fa-solid fa-fire"></i> ${playCount}</span>
            </div>
        </div>
    `;
    return card;
}

// Populate Grid
async function loadSection(endpoint, gridElement) {
    const data = await fetchData(endpoint);
    gridElement.innerHTML = '';

    if (!data || data.length === 0) {
        gridElement.innerHTML = '<p class="text-muted" style="grid-column: 1 / -1;">No dramas found.</p>';
        return;
    }

    const fragment = document.createDocumentFragment();
    // Display up to 12 items on homepage
    const displayData = data.slice(0, 12);
    displayData.forEach(drama => {
        fragment.appendChild(createCard(drama));
    });

    gridElement.appendChild(fragment);
}

// Initialize Homepage
async function init() {
    loadSection('/featured?size=12', grids.featured);
    loadSection('/latest?size=12', grids.latest);
    loadSection('/indo?size=12', grids.indo);
    loadSection('/rank?type=1&size=12', grids.rank);
}

// Search Logic
async function handleSearch() {
    const query = searchInput.value.trim();
    if (!query) {
        searchSection.classList.add('hidden');
        return;
    }

    searchSection.classList.remove('hidden');
    grids.search.innerHTML = '<div class="loading-spinner"></div>';
    searchSection.scrollIntoView({ behavior: 'smooth' });

    const data = await fetchData(`/search?q=${encodeURIComponent(query)}`);
    grids.search.innerHTML = '';

    if (!data || data.length === 0) {
        grids.search.innerHTML = '<p style="grid-column: 1 / -1;">No results found for "' + query + '"</p>';
        return;
    }

    const fragment = document.createDocumentFragment();
    data.forEach(drama => {
        fragment.appendChild(createCard(drama));
    });
    grids.search.appendChild(fragment);
}

searchBtn.addEventListener('click', handleSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
});

// Logo click to scroll top & reset search
document.querySelector('.logo').addEventListener('click', () => {
    searchInput.value = '';
    searchSection.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Modal Logic
async function openDramaDetail(bookId) {
    detailModal.classList.add('active');
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
    modalBody.innerHTML = '<div class="loading-spinner"></div>';
    episodesList.innerHTML = '';

    const detailData = await fetchData(`/detail/${bookId}`);

    // Safety check data structure
    const data = (detailData && detailData.episodes) ? detailData : (Array.isArray(detailData) ? detailData[0] : detailData);

    if (!data || !data.title) {
        modalBody.innerHTML = '<p>Error loading details. Data might be unavailable.</p>';
        return;
    }

    const coverUrl = data.cover || 'https://via.placeholder.com/300x400?text=No+Cover';
    modalBody.innerHTML = `
        <div class="detail-header">
            <img src="${coverUrl}" alt="${data.title}" class="detail-cover" onerror="this.src='https://via.placeholder.com/300x400?text=No+Cover'">
            <div class="detail-info">
                <h2 class="detail-title">${data.title}</h2>
                <div class="card-stats" style="margin-bottom: 20px; font-size: 1rem; gap: 15px; justify-content: flex-start;">
                    <span><i class="fa-solid fa-layer-group"></i> ${data.totalEpisodes || '?'} Episodes</span>
                </div>
                <p class="detail-intro">${data.intro || 'No description available for this drama.'}</p>
            </div>
        </div>
    `;

    // Render Episodes
    const eps = data.episodes || [];
    if (eps.length === 0) {
        episodesList.innerHTML = '<p class="text-muted" style="grid-column: 1 / -1;">No episodes found.</p>';
        return;
    }

    const fragment = document.createDocumentFragment();
    eps.forEach(ep => {
        const btn = document.createElement('button');
        btn.className = 'episode-btn';
        btn.innerHTML = `<i class="fa-solid fa-play"></i> ${ep.title || 'Ep ' + (ep.index + 1)}`;
        btn.onclick = () => playVideo(ep.url, ep.title || 'Ep ' + (ep.index + 1), data.title);
        fragment.appendChild(btn);
    });
    episodesList.appendChild(fragment);
}

closeBtn.addEventListener('click', () => {
    detailModal.classList.remove('active');
    document.body.style.overflow = 'auto'; // Restore background scrolling
});

// Close modal when clicking outside
detailModal.addEventListener('click', (e) => {
    if (e.target === detailModal) {
        detailModal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
});

// Video Logic
function playVideo(url, epTitle, showTitle) {
    if (!url) {
        alert("Video URL not available");
        return;
    }
    videoModal.classList.add('active');
    videoTitle.textContent = `${showTitle} - ${epTitle}`;
    videoPlayer.src = url;
    videoPlayer.play().catch(e => console.error("Autoplay prevented:", e));
}

function closeVideo() {
    videoModal.classList.remove('active');
    videoPlayer.pause();
    videoPlayer.removeAttribute('src'); // using removeAttribute resets completely
    videoPlayer.load();
}

closeVideoBtn.addEventListener('click', closeVideo);

videoModal.addEventListener('click', (e) => {
    if (e.target === videoModal) {
        closeVideo();
    }
});

// Start application
document.addEventListener('DOMContentLoaded', init);

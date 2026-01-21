// Simple renderer: replaces .grid-container contents on index and exhibitions pages
(function () {
    async function fetchData() {
        try {
            const res = await fetch('/data/content.json?t=' + Date.now());
            if (!res.ok) return null;
            return await res.json();
        } catch (e) { 
            console.error('Error fetching data:', e);
            return null; 
        }
    }

    function createGridItem(item) {
        const a = document.createElement('a');
        a.className = 'grid-item border-all';
        a.href = item.page ? '/' + item.page : '#';

        const wrap = document.createElement('div');
        wrap.className = 'image-wrapper';
        const img = document.createElement('img');
        img.src = item.thumb.startsWith('/') ? item.thumb : '/' + item.thumb;
        img.alt = item.title || '';
        wrap.appendChild(img);

        // overlay shown on hover — title only (no description)
        const overlay = document.createElement('div'); overlay.className = 'overlay';
        const span = document.createElement('span');
        span.textContent = item.title || '';
        overlay.appendChild(span);
        wrap.appendChild(overlay);

        const info = document.createElement('div');
        info.className = 'item-info border-top';
        const p = document.createElement('p'); p.textContent = item.title || '';
        info.appendChild(p);

        a.appendChild(wrap);
        a.appendChild(info);
        return a;
    }

    async function renderGrid() {
        const data = await fetchData();
        if (!data) return;

        const container = document.querySelector('.grid-container');
        if (!container) return;

        // decide which data to use based on page
        if (location.pathname.endsWith('/') || location.pathname.endsWith('index.html')) {
            // main page: show architecture projects
            container.innerHTML = '';
            data.projects.forEach(p => container.appendChild(createGridItem(p)));
        } else if (location.pathname.includes('/pages/exhibitions')) {
            container.innerHTML = '';
            data.exhibitions.forEach(e => container.appendChild(createGridItem(e)));
        } else if (document.body.classList.contains('project-page')) {
            // project pages: expect an id in URL or data attribute
            // attempt to infer id from filename
            const parts = location.pathname.split('/');
            const file = parts.pop() || parts.pop();
            const id = file ? file.replace('.html','') : null;
            const photos = (data.projectPhotos && data.projectPhotos[id]) || [];
            if (photos.length) {
                container.innerHTML = '';
                photos.forEach((src, idx) => {
                    const div = document.createElement('div');
                    div.className = 'grid-item border-all';
                    div.style.cursor = 'pointer';
                    const wrapper = document.createElement('div'); wrapper.className = 'image-wrapper';
                    const img = document.createElement('img'); 
                    // Ensure absolute path from root
                    const photoSrc = src.startsWith('/') ? src : ('/' + src);
                    img.src = photoSrc;
                    img.onerror = function() {
                        console.error('Image failed to load:', photoSrc);
                    };
                    wrapper.appendChild(img);
                    div.appendChild(wrapper);
                    div.addEventListener('click', function() {
                        window.photoLightbox.openLightbox(photos.map(p => p.startsWith('/') ? p : '/' + p), idx);
                    });
                    container.appendChild(div);
                });
            }
        } else if (document.body.classList.contains('exhibition-page')) {
            // exhibition pages: infer id from filename
            const parts = location.pathname.split('/');
            const file = parts.pop() || parts.pop();
            const id = file ? file.replace('.html','') : null;
            console.log('Exhibition page detected. ID:', id, 'All exhibition photos:', data.exhibitionPhotos);
            const photos = (data.exhibitionPhotos && data.exhibitionPhotos[id]) || [];
            console.log('Photos for this exhibition:', photos);
            if (photos.length) {
                container.innerHTML = '';
                photos.forEach((src, idx) => {
                    console.log('Adding photo:', src);
                    const div = document.createElement('div');
                    div.className = 'grid-item border-all';
                    div.style.cursor = 'pointer';
                    const wrapper = document.createElement('div'); wrapper.className = 'image-wrapper';
                    const img = document.createElement('img'); 
                    // Ensure absolute path from root
                    const photoSrc = src.startsWith('/') ? src : ('/' + src);
                    img.src = photoSrc;
                    img.onerror = function() {
                        console.error('Image failed to load:', photoSrc);
                    };
                    wrapper.appendChild(img);
                    div.appendChild(wrapper);
                    div.addEventListener('click', function() {
                        window.photoLightbox.openLightbox(photos.map(p => p.startsWith('/') ? p : '/' + p), idx);
                    });
                    container.appendChild(div);
                });
            } else {
                console.log('No photos found for exhibition:', id);
            }
        }
    }

    // run on DOMContentLoaded
    document.addEventListener('DOMContentLoaded', renderGrid);
})();

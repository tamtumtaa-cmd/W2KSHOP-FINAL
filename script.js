// Main site JS
document.addEventListener('DOMContentLoaded', function () {
    // Minimal scroll-to-top control (created via JS so we don't edit every HTML file)
    const btn = document.createElement('button');
    btn.className = 'scroll-top';
    btn.setAttribute('aria-label', 'Scroll to top');
    // Check: use a slightly larger chevron with explicit black stroke for strong contrast
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 15l6-6 6 6" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
    document.body.appendChild(btn);

    const showAfter = 200; // px scrolled before showing button
    function onScroll() {
        if (window.scrollY > showAfter) btn.classList.add('visible');
        else btn.classList.remove('visible');
    }

    window.addEventListener('scroll', onScroll, { passive: true });

    btn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Create lightbox modal for photo viewing
    const lightboxHTML = `
        <div id="lightbox-modal" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(245,245,245,0.92); z-index:9999; justify-content:center; align-items:center; opacity:0; transition:opacity 0.4s ease-in-out;">
            <button id="lightbox-close" style="position:absolute; top:10px; right:10px; background:none; border:none; color:#333; font-size:40px; cursor:pointer; z-index:10002; padding:10px; line-height:1; transition:transform 0.2s ease;">×</button>
            <button id="lightbox-prev" style="position:absolute; left:0; top:0; width:15%; height:100%; background:none; border:none; color:#333; font-size:32px; cursor:pointer; z-index:10000; opacity:0; transition:opacity 0.2s; display:flex; align-items:center; justify-content:center; padding-left:20px;">❮</button>
            <img id="lightbox-image" src="" alt="" style="max-width:90%; max-height:90%; object-fit:contain; transform:scale(1.3); opacity:0; transition:opacity 0.4s ease-in-out 0.1s;">
            <button id="lightbox-next" style="position:absolute; right:0; top:0; width:15%; height:100%; background:none; border:none; color:#333; font-size:32px; cursor:pointer; z-index:10000; opacity:0; transition:opacity 0.2s; display:flex; align-items:center; justify-content:center; padding-right:20px;">❯</button>
            <div id="lightbox-counter" style="position:absolute; bottom:20px; left:50%; transform:translateX(-50%); color:#333; font-size:14px;"></div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', lightboxHTML);

    const lightboxModal = document.getElementById('lightbox-modal');
    const lightboxImage = document.getElementById('lightbox-image');
    const lightboxClose = document.getElementById('lightbox-close');
    const lightboxPrev = document.getElementById('lightbox-prev');
    const lightboxNext = document.getElementById('lightbox-next');
    const lightboxCounter = document.getElementById('lightbox-counter');

    let currentPhotos = [];
    let currentIndex = 0;

    function updateLightbox() {
        if (currentPhotos.length === 0) return;
        const photoSrc = currentPhotos[currentIndex];
        // Ensure absolute path from root
        const src = photoSrc.startsWith('/') ? photoSrc : ('/' + photoSrc);
        lightboxImage.src = src;
        lightboxImage.onerror = function() {
            console.error('Lightbox image failed to load:', src);
            lightboxImage.alt = 'Failed to load image';
        };
        lightboxCounter.textContent = `${currentIndex + 1} / ${currentPhotos.length}`;
        // Set arrow visibility
        lightboxPrev.style.opacity = currentIndex === 0 ? '0' : '0.5';
        lightboxNext.style.opacity = currentIndex === currentPhotos.length - 1 ? '0' : '0.5';
        lightboxPrev.style.pointerEvents = currentIndex === 0 ? 'none' : 'auto';
        lightboxNext.style.pointerEvents = currentIndex === currentPhotos.length - 1 ? 'none' : 'auto';
    }

    function openLightbox(photos, index) {
        currentPhotos = photos;
        currentIndex = index;
        updateLightbox();
        lightboxModal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        // Trigger animation after display is set
        setTimeout(() => {
            lightboxModal.style.opacity = '1';
            lightboxImage.style.opacity = '1';
        }, 10);
    }

    function closeLightbox() {
        lightboxModal.style.opacity = '0';
        lightboxImage.style.opacity = '0';
        // Wait for animation to finish before hiding
        setTimeout(() => {
            lightboxModal.style.display = 'none';
            document.body.style.overflow = 'auto';
        }, 400);
    }

    lightboxClose.addEventListener('click', closeLightbox);
    lightboxModal.addEventListener('click', function(e) {
        if (e.target === lightboxModal) closeLightbox();
    });

    // Arrow hover effects
    lightboxPrev.addEventListener('mouseenter', function() {
        if (currentIndex > 0) lightboxPrev.style.opacity = '1';
    });
    lightboxPrev.addEventListener('mouseleave', function() {
        if (currentIndex > 0) lightboxPrev.style.opacity = '0.5';
    });

    lightboxNext.addEventListener('mouseenter', function() {
        if (currentIndex < currentPhotos.length - 1) lightboxNext.style.opacity = '1';
    });
    lightboxNext.addEventListener('mouseleave', function() {
        if (currentIndex < currentPhotos.length - 1) lightboxNext.style.opacity = '0.5';
    });

    lightboxPrev.addEventListener('click', function() {
        if (currentIndex > 0) {
            currentIndex--;
            updateLightbox();
        }
    });

    lightboxNext.addEventListener('click', function() {
        if (currentIndex < currentPhotos.length - 1) {
            currentIndex++;
            updateLightbox();
        }
    });

    // Keyboard navigation
    document.addEventListener('keydown', function(e) {
        if (lightboxModal.style.display !== 'flex') return;
        if (e.key === 'ArrowLeft') lightboxPrev.click();
        if (e.key === 'ArrowRight') lightboxNext.click();
        if (e.key === 'Escape') closeLightbox();
    });

    // Store lightbox functions globally for render.js to use
    window.photoLightbox = { openLightbox, closeLightbox };

    // Contact form handler using FormSubmit.co (free, no registration needed)
    // Change RECIPIENT_EMAIL to any email address you want to receive messages on
    const RECIPIENT_EMAIL = 'tamtamodebadzee@gmail.com'; // <-- change this to your email

    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            const formData = new FormData(contactForm);
            const name = formData.get('name') || '';
            const email = formData.get('email') || '';
            const message = formData.get('message') || '';

            const success = document.getElementById('contact-success');

            // POST to FormSubmit.co endpoint (free, no registration required)
            try {
                const payload = new FormData();
                payload.append('name', name);
                payload.append('email', email);
                payload.append('message', message);
                payload.append('_captcha', 'false');
                payload.append('_next', window.location.href);

                const res = await fetch(`https://formsubmit.co/${RECIPIENT_EMAIL}`, {
                    method: 'POST',
                    body: payload
                });

                if (res.ok) {
                    if (success) {
                        success.textContent = 'Message sent — thanks.';
                        success.style.display = 'block';
                    }
                    contactForm.reset();
                    setTimeout(() => { if (success) success.style.display = 'none'; }, 4000);
                } else {
                    if (success) {
                        success.textContent = 'There was an error sending the message.';
                        success.style.display = 'block';
                    }
                }
            } catch (err) {
                if (success) {
                    success.textContent = 'Network error — try again later.';
                    success.style.display = 'block';
                }
            }
        });
    }
});

/* ============================================================
   ARTIST STUDIO — scripts.js
   Full-featured portfolio management app
   ============================================================ */

(function () {
    'use strict';

    // ==================== FIREBASE ====================
    const firebaseConfig = {
        projectId: "app-happybeat",
        appId: "1:11149842884:web:0d85c264accd6c241bec91",
        storageBucket: "app-happybeat.firebasestorage.app",
        apiKey: "AIzaSyDPBFvtSV2PITQC41ObFpWXv0C3df-gmd4",
        authDomain: "app-happybeat.firebaseapp.com",
        messagingSenderId: "11149842884"
    };
    
    // Initialize
    firebase.initializeApp(firebaseConfig);
    const db = firebase.firestore();
    const auth = firebase.auth();

    // Anonymous authentication for public viewing/syncing
    auth.signInAnonymously().catch(e => console.error("Firebase auth error:", e));

    // Service Worker registration disabled for public link


    // ==================== STATE ====================
    let artworks = JSON.parse(localStorage.getItem('artist_studio_artworks')) || [];
    let profile = JSON.parse(localStorage.getItem('artist_studio_profile')) || {
        name: 'Artista',
        tagline: 'Pintor | Ilustrador | Escultor | Artista Plástico | Manualidades',
        email: '',
        website: ''
    };
    let avatarData = localStorage.getItem('artist_studio_avatar') || '';

    let currentFilter = 'all';
    let currentTagFilter = '';
    let searchQuery = '';
    let currentDetailId = null;
    let editingId = null;
    let currentImages = []; // multi-image array for add/edit form
    let currentTags = [];   // tags for add/edit form
    let detailImageIndex = 0;

    // Camera state
    let cameraStream = null;
    let filterGray = false;
    let filterFlip = false;
    let colorPickerActive = false;
    let animFrame = null;

    // ==================== DOM REFS ====================
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => document.querySelectorAll(s);

    // Views
    const views = {
        studio: $('#view-studio'),
        dashboard: $('#view-dashboard'),
        gallery: $('#view-gallery'),
        profile: $('#view-profile')
    };

    // Nav
    const navItems = $$('.nav-item');
    const fabAdd = $('#fab-add-artwork');

    // Studio
    const searchInput = $('#search-input');
    const searchClear = $('#search-clear');
    const artworkGrid = $('#artwork-grid');
    const emptyState = $('#empty-state');
    const filterChips = $$('.filter-chips .chip');
    const tagFilterSection = $('#tag-filter-section');
    const tagFilterChips = $('#tag-filter-chips');

    // Stats
    const statTotal = $('#stat-total');
    const statSold = $('#stat-sold');
    const statProcess = $('#stat-process');
    const statAvailable = $('#stat-available');

    // Artwork Modal
    const artworkModal = $('#artwork-modal');
    const artworkForm = $('#artwork-form');
    const modalTitle = $('#modal-title');
    const modalSubmitText = $('#modal-submit-text');
    const artEditId = $('#art-edit-id');
    const artTitle = $('#art-title');
    const artTechnique = $('#art-technique');
    const artMaterials = $('#art-materials');
    const artYear = $('#art-year');
    const artDim = $('#art-dim');
    const artPrice = $('#art-price');
    const artStatus = $('#art-status');
    const artNotes = $('#art-notes');
    const artImageInput = $('#art-image-input');
    const carouselTrack = $('#carousel-track');
    const imageCount = $('#image-count');
    const tagsDisplay = $('#tags-display');
    const tagsInput = $('#art-tags-input');
    const tagSuggestions = $('#tag-suggestions');

    // Detail Modal
    const detailModal = $('#detail-modal');
    const detailTitle = $('#detail-title');
    const detailImage = $('#detail-image');
    const detailCarousel = $('#detail-carousel');
    const detailDots = $('#detail-carousel-dots');
    const detailPrev = $('#detail-prev');
    const detailNext = $('#detail-next');
    const detailTags = $('#detail-tags');
    const detailTechnique = $('#detail-technique');
    const detailMaterials = $('#detail-materials');
    const detailDim = $('#detail-dim');
    const detailYear = $('#detail-year');
    const detailPrice = $('#detail-price');
    const detailStatus = $('#detail-status');
    const detailNotes = $('#detail-notes');
    const detailNotesRow = $('#detail-notes-row');

    // Confirm Modal
    const confirmModal = $('#confirm-modal');

    // Share Modal
    const shareModal = $('#share-modal');

    // Camera
    const cameraOverlay = $('#camera-overlay');
    const webcam = $('#webcam');
    const shaderCanvas = $('#shader-canvas');
    const shaderCtx = shaderCanvas.getContext('2d', { willReadFrequently: true });
    const colorInfoOverlay = $('#color-info-overlay');

    // Dashboard
    const dashRevenue = $('#dash-revenue');
    const dashInventory = $('#dash-inventory-value');
    const dashAvgPrice = $('#dash-avg-price');
    const dashHighest = $('#dash-highest');

    // Profile
    const profName = $('#prof-name');
    const profTagline = $('#prof-tagline');
    const profEmail = $('#prof-email');
    const profWebsite = $('#prof-website');
    const headerAvatar = $('#header-avatar-img');
    const profileAvatar = $('#profile-avatar-img');

    // Gallery
    const publicGrid = $('#public-grid');
    const pubTotal = $('#pub-total');
    const pubAvailable = $('#pub-available');
    const galleryArtistName = $('#gallery-artist-name');
    const galleryArtistTagline = $('#gallery-artist-tagline');

    // ==================== INIT ====================
    function init() {
        const params = new URLSearchParams(window.location.search);
        const isPublic = params.get('mode') === 'public' || params.get('view') === 'gallery_public'; 

        if (isPublic) {
            document.body.classList.add('public-mode');
            
            // 1. CARGA DESDE LA NUBE (AUTOMÁTICA)
            db.collection('portfolio').doc('public_data').get().then(doc => {
                if (doc.exists) {
                    const data = doc.data();
                    artworks = data.artworks || [];
                    profile = data.profile || profile;
                    avatarData = data.avatar || avatarData;
                    
                    loadProfile();
                    renderPublicGallery(); 
                    // Añadir botón "Acerca del Artista" para clientes
                    addPublicProfileButton();
                } else if (window.PUBLISHED_DATA) {
                    // Fallback to manual file if firestore is empty
                    artworks = window.PUBLISHED_DATA.artworks || [];
                    profile = window.PUBLISHED_DATA.profile || profile;
                    avatarData = window.PUBLISHED_DATA.avatar || avatarData;
                    loadProfile();
                    renderPublicGallery();
                } else {
                    renderGallery(); // empty or local
                }
            }).catch(e => {
                console.error("Firestore loading error:", e);
                // Fallback local
                loadProfile();
                renderGallery();
            });

            switchView('gallery');
            bindEvents(); 
            return; 
        }

        // --- ACCESO DIRECTO SIN PAYWALL ---
        // Activar licencia automáticamente siempre
        localStorage.setItem('artist_studio_license_active', 'true');
        const isLicensed = true;

        if (!isLicensed) {
            if ($('.bottom-nav')) $('.bottom-nav').style.display = 'none';
            if (fabAdd) fabAdd.classList.add('hidden');
            bindLicenseEvents();
            return;
        } else {
            const licenseView = $('#view-license');
            if (licenseView) licenseView.classList.remove('active-view');
            $('#view-studio').classList.add('active-view');
            if ($('.bottom-nav')) $('.bottom-nav').style.display = 'flex';
        }

        loadProfile();
        migrateData();
        renderGallery();
        updateStats();
        updateTagFilters();
        bindEvents();

        // Handle URL params
        if (params.get('view') === 'dashboard') switchView('dashboard');
        if (params.get('action') === 'add') openAddModal();
        
        // Sincronizar automáticamente con la nube si somos Admin
        syncToCloud(false); // Silent sync on startup
    }

    // --- CLOUD SYNC FUNCS ---
    function syncToCloud(showToast = true) {
        const data = {
            artworks: artworks.filter(a => a.status !== 'Draft'),
            profile,
            avatar: avatarData,
            lastUpdated: new Date().toISOString()
        };
        
        db.collection('portfolio').doc('public_data').set(data)
            .then(() => {
                if (showToast) toast('Sincronizado con la nube ✔️', 'success');
            })
            .catch(err => {
                console.error("Sync error:", err);
                if (showToast) toast('Error al sincronizar con la nube', 'error');
            });
    }

    function addPublicProfileButton() {
        if ($('.public-mode-profile-btn')) return;
        const header = $('.gallery-header');
        if (header) {
            const btn = document.createElement('button');
            btn.className = 'filter-btn public-mode-profile-btn';
            btn.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                </svg>
                Acerca de Mí`;
            btn.onclick = () => {
                // Muestra la vista de perfil en modo lectura (sin edición)
                switchView('profile');
                $('#btn-save-profile').style.display = 'none'; // No se puede guardar
                $('.avatar-overlay').style.display = 'none'; // No se puede cambiar foto
                // Deshabilitar inputs
                document.querySelectorAll('.profile-details-form input').forEach(inp => inp.disabled = true);
                
                // Añadir botón de "Volver"
                if (!$('.back-to-gallery')) {
                    const backBtn = document.createElement('button');
                    backBtn.className = 'submit-btn back-to-gallery';
                    backBtn.style.marginTop = '20px';
                    backBtn.style.background = 'var(--card-bg)';
                    backBtn.innerHTML = '← Volver a la Galería';
                    backBtn.onclick = () => {
                         switchView('gallery');
                         backBtn.remove();
                    };
                    $('#view-profile').appendChild(backBtn);
                }
            };
            header.appendChild(btn);
        }
    }


    function bindLicenseEvents() {
        const licenseView = $('#view-license');
        if (licenseView) licenseView.classList.add('active-view');

        const btnActivate = $('#btn-activate-license');
        const inputKey = $('#license-key-input');

        if (btnActivate && inputKey) {
            btnActivate.addEventListener('click', () => {
                const key = inputKey.value.trim();
                if (key.length >= 8) {
                    localStorage.setItem('artist_studio_license_active', 'true');
                    toast('¡Licencia activada con éxito!', 'success');
                    setTimeout(() => location.reload(), 800);
                } else {
                    toast('Clave inválida. Te recomendamos adquirir la licencia.', 'error');
                }
            });
        }
    }

    // Migrate old single-image artworks to multi-image
    function migrateData() {
        let migrated = false;
        artworks.forEach(a => {
            if (a.img && !a.images) {
                a.images = [a.img];
                migrated = true;
            }
            if (!a.images) a.images = [];
            if (!a.tags) {
                a.tags = [];
                migrated = true;
            }
            if (!a.id) {
                a.id = generateId();
                migrated = true;
            }
        });
        if (migrated) saveArtworks();
    }

    // ==================== NAVIGATION ====================
    function switchView(viewName) {
        Object.values(views).forEach(v => v.classList.remove('active-view'));
        navItems.forEach(n => n.classList.remove('active'));

        if (views[viewName]) {
            views[viewName].classList.add('active-view');
            views[viewName].style.animation = 'none';
            views[viewName].offsetHeight; // trigger reflow
            views[viewName].style.animation = '';
        }

        const navBtn = $(`.nav-item[data-view="${viewName}"]`);
        if (navBtn) navBtn.classList.add('active');

        // Show/hide FAB
        fabAdd.classList.toggle('hidden', viewName !== 'studio');

        // Refresh data for specific views
        if (viewName === 'dashboard') renderDashboard();
        if (viewName === 'gallery') renderPublicGallery();
    }

    // ==================== EVENTS ====================
    function bindEvents() {
        // Nav
        navItems.forEach(btn => {
            btn.addEventListener('click', () => switchView(btn.dataset.view));
        });

        // FAB
        fabAdd.addEventListener('click', openAddModal);

        // Search
        searchInput.addEventListener('input', debounce((e) => {
            searchQuery = e.target.value.toLowerCase().trim();
            searchClear.classList.toggle('hidden', !searchQuery);
            renderGallery();
        }, 200));

        searchClear.addEventListener('click', () => {
            searchInput.value = '';
            searchQuery = '';
            searchClear.classList.add('hidden');
            renderGallery();
        });

        // Filter Chips
        filterChips.forEach(chip => {
            chip.addEventListener('click', () => {
                filterChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                currentFilter = chip.dataset.filter;
                renderGallery();
            });
        });

        // Artwork Modal
        $('#btn-add-artwork').addEventListener('click', openAddModal);
        $('#btn-close-modal').addEventListener('click', closeArtworkModal);
        artworkForm.addEventListener('submit', handleArtworkSubmit);

        // Initial listeners for Preset Badges
        $$('.preset-badge').forEach(badge => {
            badge.addEventListener('click', () => {
                const tag = badge.dataset.tag.toLowerCase();
                if (!currentTags.includes(tag) && currentTags.length < 10) {
                    currentTags.push(tag);
                    renderFormTags();
                    updateTagSuggestions();
                }
            });
        });

        // Share & Sync Hooks
        $('#btn-add-image').addEventListener('click', () => artImageInput.click());
        artImageInput.addEventListener('change', handleImageUpload);
        tagsInput.addEventListener('keydown', handleTagInput);
        $('#tags-input-wrapper').addEventListener('click', () => tagsInput.focus());

        // Detail Modal
        $('#btn-close-detail').addEventListener('click', () => detailModal.classList.add('hidden'));
        $('#btn-edit-artwork').addEventListener('click', openEditFromDetail);
        $('#btn-delete-artwork').addEventListener('click', () => {
            detailModal.classList.add('hidden');
            confirmModal.classList.remove('hidden');
        });
        detailPrev.addEventListener('click', () => slideDetailImage(-1));
        detailNext.addEventListener('click', () => slideDetailImage(1));

        // Confirm
        $('#btn-confirm-cancel').addEventListener('click', () => confirmModal.classList.add('hidden'));
        $('#btn-confirm-delete').addEventListener('click', deleteArtwork);

        // Camera
        $('#btn-camera').addEventListener('click', openCamera);
        $('#btn-close-camera').addEventListener('click', closeCamera);
        $('#btn-capture').addEventListener('click', capturePhoto);
        $('#btn-filter-gray').addEventListener('click', () => {
            filterGray = !filterGray;
            $('#btn-filter-gray').classList.toggle('active', filterGray);
        });
        $('#btn-filter-flip').addEventListener('click', () => {
            filterFlip = !filterFlip;
            $('#btn-filter-flip').classList.toggle('active', filterFlip);
        });
        $('#btn-color-picker').addEventListener('click', () => {
            colorPickerActive = !colorPickerActive;
            $('#btn-color-picker').classList.toggle('active', colorPickerActive);
            colorInfoOverlay.classList.toggle('hidden', !colorPickerActive);
        });

        // Profile
        $('#btn-save-profile').addEventListener('click', saveProfile);
        $('#profile-avatar-wrapper').addEventListener('click', () => $('#avatar-upload').click());
        $('#avatar-upload').addEventListener('change', handleAvatarUpload);

        // Data import/export
        $('#btn-export-data').addEventListener('click', exportData);
        $('#btn-publish-data').addEventListener('click', publishData);
        $('#btn-import-data').addEventListener('click', () => $('#import-file-input').click());
        $('#import-file-input').addEventListener('change', importData);

        // PDF
        $('#btn-export-pdf').addEventListener('click', generatePDF);

        // Share
        $('#btn-share-gallery').addEventListener('click', () => shareModal.classList.remove('hidden'));
        $('#btn-close-share').addEventListener('click', () => shareModal.classList.add('hidden'));
        $('#btn-copy-link').addEventListener('click', copyLink);
        $('#btn-share-whatsapp').addEventListener('click', shareWhatsApp);
        $('#btn-download-catalog').addEventListener('click', () => {
            shareModal.classList.add('hidden');
            generatePDF();
        });

        // Close modals on overlay click
        [artworkModal, detailModal, confirmModal, shareModal].forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.classList.add('hidden');
            });
        });
    }

    // ==================== RENDER GALLERY ====================
    function renderGallery() {
        let filtered = artworks;

        // Status filter
        if (currentFilter !== 'all') {
            filtered = filtered.filter(a => a.status === currentFilter);
        }

        // Tag filter
        if (currentTagFilter) {
            filtered = filtered.filter(a => a.tags && a.tags.includes(currentTagFilter));
        }

        if (searchQuery) {
            filtered = filtered.filter(a => {
                const text = `${a.title} ${a.technique} ${a.materials || ''} ${a.notes || ''} ${(a.tags || []).join(' ')}`.toLowerCase();
                return text.includes(searchQuery);
            });
        }

        if (filtered.length === 0) {
            artworkGrid.innerHTML = '';
            emptyState.classList.remove('hidden');
            emptyState.querySelector('h3').textContent = searchQuery ? 'Sin resultados' : 'Sin obras aún';
            emptyState.querySelector('p').textContent = searchQuery
                ? `No se encontraron obras para "${searchQuery}"`
                : 'Toca el botón + para agregar tu primera obra';
            return;
        }

        emptyState.classList.add('hidden');
        artworkGrid.innerHTML = filtered.map((a, i) => {
            const mainImg = (a.images && a.images.length > 0) ? a.images[0] : (a.img || '');
            const tagsHTML = (a.tags && a.tags.length > 0)
                ? `<div class="artwork-tags-mini">${a.tags.slice(0, 2).map(t => `<span class="tag-mini">${t}</span>`).join('')}</div>`
                : '';
            const badgeClass = `badge-${a.status}`;
            return `
                <div class="artwork-item" data-id="${a.id}" style="--i:${i}">
                    ${mainImg ? `<img src="${mainImg}" alt="${a.title}" loading="lazy">` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:40px;">🖼️</div>'}
                    ${tagsHTML}
                    <span class="artwork-badge ${badgeClass}">${a.status}</span>
                    <div class="artwork-overlay">
                        <span class="title">${a.title}</span>
                        <span class="sub">${a.technique} · ${a.year || ''}</span>
                    </div>
                </div>
            `;
        }).join('');

        // Attach click events
        $$('.artwork-item').forEach(item => {
            item.addEventListener('click', () => openDetail(item.dataset.id));
        });
    }

    // ==================== STATS ====================
    function updateStats() {
        statTotal.textContent = artworks.length;
        statSold.textContent = artworks.filter(a => a.status === 'Vendido').length;
        statProcess.textContent = artworks.filter(a => a.status === 'En Proceso').length;
        statAvailable.textContent = artworks.filter(a => a.status === 'Disponible').length;
    }

    // ==================== TAG FILTERS ====================
    function updateTagFilters() {
        const allTags = new Set();
        artworks.forEach(a => (a.tags || []).forEach(t => allTags.add(t)));

        if (allTags.size === 0) {
            tagFilterSection.classList.add('hidden');
            return;
        }

        tagFilterSection.classList.remove('hidden');
        tagFilterChips.innerHTML = Array.from(allTags).sort().map(t =>
            `<button class="tag-chip ${currentTagFilter === t ? 'active' : ''}" data-tag="${t}">#${t}</button>`
        ).join('');

        $$('.tag-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                if (currentTagFilter === chip.dataset.tag) {
                    currentTagFilter = '';
                    chip.classList.remove('active');
                } else {
                    $$('.tag-chip').forEach(c => c.classList.remove('active'));
                    chip.classList.add('active');
                    currentTagFilter = chip.dataset.tag;
                }
                renderGallery();
            });
        });
    }

    // ==================== ADD/EDIT MODAL ====================
    function openAddModal() {
        editingId = null;
        modalTitle.textContent = 'Nueva Obra';
        modalSubmitText.textContent = 'Guardar en Inventario';
        artworkForm.reset();
        artYear.value = new Date().getFullYear();
        artEditId.value = '';
        currentImages = [];
        currentTags = [];
        renderImageCarousel();
        renderFormTags();
        updateTagSuggestions();
        artworkModal.classList.remove('hidden');
    }

    function openEditFromDetail() {
        const art = artworks.find(a => a.id === currentDetailId);
        if (!art) return;

        detailModal.classList.add('hidden');
        editingId = art.id;
        modalTitle.textContent = 'Editar Obra';
        modalSubmitText.textContent = 'Actualizar Obra';
        artEditId.value = art.id;
        artTitle.value = art.title;
        artTechnique.value = art.technique;
        artMaterials.value = art.materials || '';
        artYear.value = art.year || '';
        artDim.value = art.dimensions || '';
        artPrice.value = art.price || '';
        artStatus.value = art.status;
        artNotes.value = art.notes || '';
        currentImages = [...(art.images || [])];
        currentTags = [...(art.tags || [])];
        renderImageCarousel();
        renderFormTags();
        updateTagSuggestions();
        artworkModal.classList.remove('hidden');
    }

    function closeArtworkModal() {
        artworkModal.classList.add('hidden');
        currentImages = [];
        currentTags = [];
    }

    // ==================== IMAGE HANDLING ====================
    function handleImageUpload(e) {
        const files = Array.from(e.target.files);
        if (currentImages.length + files.length > 5) {
            toast('Máximo 5 imágenes por obra', 'error');
            return;
        }

        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = (ev) => {
                // Compress image
                compressImage(ev.target.result, 800, 0.7, (compressed) => {
                    currentImages.push(compressed);
                    renderImageCarousel();
                });
            };
            reader.readAsDataURL(file);
        });

        e.target.value = '';
    }

    function compressImage(dataUrl, maxSize, quality, callback) {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let w = img.width, h = img.height;
            if (w > maxSize || h > maxSize) {
                const ratio = Math.min(maxSize / w, maxSize / h);
                w *= ratio;
                h *= ratio;
            }
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            callback(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = dataUrl;
    }

    function renderImageCarousel() {
        imageCount.textContent = `${currentImages.length}/5`;

        if (currentImages.length === 0) {
            carouselTrack.innerHTML = `
                <div class="carousel-slide">
                    <div class="carousel-placeholder">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                            <circle cx="8.5" cy="8.5" r="1.5"/>
                            <polyline points="21,15 16,10 5,21"/>
                        </svg>
                        <span>Agrega hasta 5 imágenes</span>
                    </div>
                </div>`;
            return;
        }

        carouselTrack.innerHTML = currentImages.map((img, i) => `
            <div class="carousel-slide">
                <img src="${img}" alt="Imagen ${i + 1}">
                <button type="button" class="remove-image-btn" data-index="${i}">×</button>
            </div>
        `).join('');

        $$('.remove-image-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                currentImages.splice(parseInt(btn.dataset.index), 1);
                renderImageCarousel();
            });
        });
    }

    // ==================== TAGS ====================
    function handleTagInput(e) {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const tag = tagsInput.value.trim().replace(/,/g, '').toLowerCase();
            if (tag && !currentTags.includes(tag) && currentTags.length < 10) {
                currentTags.push(tag);
                renderFormTags();
                updateTagSuggestions();
            }
            tagsInput.value = '';
        }
    }

    function renderFormTags() {
        tagsDisplay.innerHTML = currentTags.map((t, i) =>
            `<span class="tag-badge">${t} <span class="remove-tag" data-index="${i}">×</span></span>`
        ).join('');

        $$('.remove-tag').forEach(btn => {
            btn.addEventListener('click', () => {
                currentTags.splice(parseInt(btn.dataset.index), 1);
                renderFormTags();
                updateTagSuggestions();
            });
        });
    }

    function updateTagSuggestions() {
        const allTags = new Set();
        artworks.forEach(a => (a.tags || []).forEach(t => allTags.add(t)));
        const available = Array.from(allTags).filter(t => !currentTags.includes(t)).slice(0, 6);

        if (available.length === 0) {
            tagSuggestions.innerHTML = '';
            return;
        }

        tagSuggestions.innerHTML = available.map(t =>
            `<span class="tag-suggestion" data-tag="${t}">#${t}</span>`
        ).join('');

        $$('.tag-suggestion').forEach(s => {
            s.addEventListener('click', () => {
                if (!currentTags.includes(s.dataset.tag)) {
                    currentTags.push(s.dataset.tag);
                    renderFormTags();
                    updateTagSuggestions();
                }
            });
        });
    }

    // ==================== SUBMIT ARTWORK ====================
    function handleArtworkSubmit(e) {
        e.preventDefault();

        const data = {
            id: artEditId.value || generateId(),
            title: artTitle.value.trim(),
            technique: artTechnique.value.trim(),
            materials: artMaterials.value.trim(),
            year: artYear.value,
            dimensions: artDim.value.trim(),
            price: artPrice.value.trim(),
            status: artStatus.value,
            notes: artNotes.value.trim(),
            images: [...currentImages],
            tags: [...currentTags],
            img: currentImages[0] || '', // backward compat
            updatedAt: Date.now()
        };

        if (editingId) {
            const idx = artworks.findIndex(a => a.id === editingId);
            if (idx !== -1) {
                data.createdAt = artworks[idx].createdAt;
                artworks[idx] = data;
            }
            toast('Obra actualizada', 'success');
        } else {
            data.createdAt = Date.now();
            artworks.unshift(data);
            toast('Obra agregada al inventario', 'success');
        }

        saveArtworks();
        closeArtworkModal();
        renderGallery();
        updateStats();
        updateTagFilters();
    }

    // ==================== DETAIL ====================
    function openDetail(id) {
        const art = artworks.find(a => a.id === id);
        if (!art) return;

        currentDetailId = id;
        detailImageIndex = 0;

        detailTitle.textContent = art.title;
        detailTechnique.textContent = art.technique;
        detailMaterials.textContent = art.materials || '—';
        detailDim.textContent = art.dimensions || '—';
        detailYear.textContent = art.year || '—';
        detailPrice.textContent = art.price || '—';
        detailStatus.textContent = art.status;

        if (art.notes) {
            detailNotes.textContent = art.notes;
            detailNotesRow.classList.remove('hidden');
        } else {
            detailNotesRow.classList.add('hidden');
        }

        // Tags
        if (art.tags && art.tags.length > 0) {
            detailTags.innerHTML = art.tags.map(t => `<span class="detail-tag">#${t}</span>`).join('');
            detailTags.classList.remove('hidden');
        } else {
            detailTags.classList.add('hidden');
        }

        // Images carousel
        const images = (art.images && art.images.length > 0) ? art.images : (art.img ? [art.img] : []);
        renderDetailImages(images);

        detailModal.classList.remove('hidden');
    }

    function renderDetailImages(images) {
        if (images.length === 0) {
            detailCarousel.innerHTML = '<div style="height:200px;display:flex;align-items:center;justify-content:center;background:var(--bg-secondary);font-size:48px;">🖼️</div>';
            detailDots.innerHTML = '';
            detailPrev.classList.add('hidden');
            detailNext.classList.add('hidden');
            return;
        }

        if (images.length === 1) {
            detailCarousel.innerHTML = `<img src="${images[0]}" alt="Obra" style="width:100%;height:300px;object-fit:cover;">`;
            detailDots.innerHTML = '';
            detailPrev.classList.add('hidden');
            detailNext.classList.add('hidden');
            return;
        }

        detailCarousel.innerHTML = images.map((img, i) =>
            `<img class="detail-slide" src="${img}" alt="Imagen ${i + 1}" style="width:100%;height:300px;object-fit:cover;flex:0 0 100%;scroll-snap-align:start;">`
        ).join('');

        detailDots.innerHTML = images.map((_, i) =>
            `<span class="carousel-dot ${i === 0 ? 'active' : ''}" data-index="${i}"></span>`
        ).join('');

        detailPrev.classList.remove('hidden');
        detailNext.classList.remove('hidden');
        detailImageIndex = 0;

        $$('.carousel-dot').forEach(dot => {
            dot.addEventListener('click', () => {
                detailImageIndex = parseInt(dot.dataset.index);
                scrollDetailCarousel();
            });
        });
    }

    function slideDetailImage(dir) {
        const art = artworks.find(a => a.id === currentDetailId);
        if (!art) return;
        const images = art.images || [art.img];
        detailImageIndex = Math.max(0, Math.min(images.length - 1, detailImageIndex + dir));
        scrollDetailCarousel();
    }

    function scrollDetailCarousel() {
        const slides = detailCarousel.querySelectorAll('.detail-slide');
        if (slides[detailImageIndex]) {
            slides[detailImageIndex].scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
        }
        $$('.carousel-dot').forEach((d, i) => d.classList.toggle('active', i === detailImageIndex));
    }

    // ==================== DELETE ====================
    function deleteArtwork() {
        artworks = artworks.filter(a => a.id !== currentDetailId);
        saveArtworks();
        confirmModal.classList.add('hidden');
        renderGallery();
        updateStats();
        updateTagFilters();
        toast('Obra eliminada', 'info');
    }

    // ==================== CAMERA ====================
    async function openCamera() {
        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
            });
            webcam.srcObject = cameraStream;
            cameraOverlay.classList.remove('hidden');
            filterGray = false;
            filterFlip = false;
            colorPickerActive = false;
            $$('.camera-controls button').forEach(b => b.classList.remove('active'));
            colorInfoOverlay.classList.add('hidden');
            renderCameraFrame();
        } catch (err) {
            toast('No se pudo acceder a la cámara', 'error');
        }
    }

    function closeCamera() {
        if (cameraStream) {
            cameraStream.getTracks().forEach(t => t.stop());
            cameraStream = null;
        }
        if (animFrame) cancelAnimationFrame(animFrame);
        cameraOverlay.classList.add('hidden');
    }

    function renderCameraFrame() {
        if (!cameraStream) return;

        const vw = webcam.videoWidth;
        const vh = webcam.videoHeight;
        if (vw && vh) {
            shaderCanvas.width = vw;
            shaderCanvas.height = vh;

            shaderCtx.save();
            if (filterFlip) {
                shaderCtx.translate(vw, 0);
                shaderCtx.scale(-1, 1);
            }
            shaderCtx.drawImage(webcam, 0, 0, vw, vh);
            shaderCtx.restore();

            if (filterGray) {
                const imageData = shaderCtx.getImageData(0, 0, vw, vh);
                const d = imageData.data;
                for (let i = 0; i < d.length; i += 4) {
                    const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
                    d[i] = d[i + 1] = d[i + 2] = gray;
                }
                shaderCtx.putImageData(imageData, 0, 0);
            }

            if (colorPickerActive) {
                const cx = Math.floor(vw / 2), cy = Math.floor(vh / 2);
                const pixel = shaderCtx.getImageData(cx, cy, 1, 1).data;
                const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);
                const comp = complementary(hex);

                $('#base-color-swatch').style.background = hex;
                $('#base-color-hex').textContent = hex;
                $('#compl-color-swatch').style.background = comp;
                $('#compl-color-hex').textContent = comp;

                // Draw crosshair
                shaderCtx.strokeStyle = 'rgba(255,255,255,0.7)';
                shaderCtx.lineWidth = 1;
                shaderCtx.beginPath();
                shaderCtx.moveTo(cx - 20, cy);
                shaderCtx.lineTo(cx + 20, cy);
                shaderCtx.moveTo(cx, cy - 20);
                shaderCtx.lineTo(cx, cy + 20);
                shaderCtx.stroke();
                shaderCtx.strokeStyle = hex;
                shaderCtx.lineWidth = 2;
                shaderCtx.strokeRect(cx - 12, cy - 12, 24, 24);
            }
        }

        animFrame = requestAnimationFrame(renderCameraFrame);
    }

    function capturePhoto() {
        const canvas = document.createElement('canvas');
        canvas.width = shaderCanvas.width;
        canvas.height = shaderCanvas.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(shaderCanvas, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

        closeCamera();

        // Open add modal with captured image
        openAddModal();
        currentImages.push(dataUrl);
        renderImageCarousel();
        toast('Foto capturada', 'success');
    }

    // ==================== PDF GENERATION ====================
    function generatePDF() {
        if (artworks.length === 0) {
            toast('No hay obras para exportar', 'error');
            return;
        }

        toast('Generando catálogo PDF...', 'info');

        setTimeout(() => {
            try {
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF({ unit: 'mm', format: 'a4' });
                const w = doc.internal.pageSize.getWidth();
                const h = doc.internal.pageSize.getHeight();

                // Cover page
                doc.setFillColor(15, 15, 15);
                doc.rect(0, 0, w, h, 'F');

                // Accent line
                doc.setDrawColor(0, 82, 204);
                doc.setLineWidth(1);
                doc.line(20, 85, 80, 85);

                doc.setTextColor(250, 250, 250);
                doc.setFontSize(32);
                doc.setFont('helvetica', 'bold');
                doc.text(profile.name || 'Artista', 20, 110);

                doc.setFontSize(14);
                doc.setTextColor(138, 138, 138);
                doc.setFont('helvetica', 'normal');
                doc.text(profile.tagline || 'Portfolio', 20, 122);

                // Stats on cover
                doc.setFontSize(11);
                doc.setTextColor(138, 138, 138);
                doc.text(`${artworks.length} obras · ${artworks.filter(a => a.status === 'Disponible').length} disponibles`, 20, 140);

                if (profile.email) {
                    doc.text(profile.email, 20, 152);
                }
                if (profile.website) {
                    doc.text(profile.website, 20, 160);
                }

                doc.setFontSize(8);
                doc.setTextColor(80, 80, 80);
                doc.text(`Generado: ${new Date().toLocaleDateString('es-CL')}`, 20, h - 20);

                // Artwork pages
                artworks.forEach((art, i) => {
                    doc.addPage();
                    doc.setFillColor(15, 15, 15);
                    doc.rect(0, 0, w, h, 'F');

                    let imgY = 15;
                    const imgs = (art.images && art.images.length > 0) ? art.images : (art.img ? [art.img] : []);
                    if (imgs.length > 0) {
                        try {
                            doc.addImage(imgs[0], 'JPEG', 20, imgY, w - 40, 120);
                            imgY = 145;
                        } catch (e) {
                            imgY = 30;
                        }
                    } else {
                        imgY = 30;
                    }

                    // Title
                    doc.setTextColor(250, 250, 250);
                    doc.setFontSize(20);
                    doc.setFont('helvetica', 'bold');
                    doc.text(art.title || 'Sin título', 20, imgY);

                    // Tags
                    if (art.tags && art.tags.length > 0) {
                        doc.setFontSize(9);
                        doc.setTextColor(166, 108, 255);
                        doc.text(art.tags.map(t => `#${t}`).join('  '), 20, imgY + 8);
                        imgY += 6;
                    }

                    // Details
                    const details = [
                        ['Técnica', art.technique || '—'],
                        ['Materiales', art.materials || '—'],
                        ['Dimensiones', art.dimensions || '—'],
                        ['Año', String(art.year || '—')],
                        ['Precio', art.price || '—'],
                        ['Estado', art.status || '—']
                    ];

                    doc.setFontSize(10);
                    let dy = imgY + 16;
                    details.forEach(([label, value]) => {
                        doc.setTextColor(138, 138, 138);
                        doc.setFont('helvetica', 'normal');
                        doc.text(label, 20, dy);
                        doc.setTextColor(250, 250, 250);
                        doc.setFont('helvetica', 'bold');
                        doc.text(value, 70, dy);
                        dy += 8;
                    });

                    if (art.notes) {
                        dy += 4;
                        doc.setTextColor(138, 138, 138);
                        doc.setFont('helvetica', 'italic');
                        doc.setFontSize(9);
                        const lines = doc.splitTextToSize(art.notes, w - 40);
                        doc.text(lines, 20, dy);
                    }

                    // Authenticity Certificate Footer
                    doc.setFontSize(8);
                    doc.setTextColor(150, 150, 150);
                    doc.setFont('helvetica', 'bold');
                    doc.text('CERTIFICADO DE AUTENTICIDAD', 20, h - 25);
                    doc.setFont('helvetica', 'normal');
                    doc.text('Este documento certifica la originalidad e integridad de la obra registrada.', 20, h - 20);
                    if (profile.name) {
                        doc.text(`Por: ${profile.name}`, 20, h - 15);
                    }

                    // Page number
                    doc.setFontSize(8);
                    doc.setTextColor(80, 80, 80);
                    doc.text(`${i + 1} / ${artworks.length}`, w - 25, h - 15);
                });

                doc.save(`${profile.name || 'Catalogo'}_Portfolio.pdf`);
                toast('Catálogo PDF descargado', 'success');
            } catch (err) {
                console.error(err);
                toast('Error al generar PDF', 'error');
            }
        }, 300);
    }

    // ==================== DASHBOARD ====================
    function renderDashboard() {
        const sold = artworks.filter(a => a.status === 'Vendido');
        const available = artworks.filter(a => a.status === 'Disponible');
        const allPriced = artworks.filter(a => parsePrice(a.price) > 0);

        const revenue = sold.reduce((sum, a) => sum + parsePrice(a.price), 0);
        const inventoryValue = available.reduce((sum, a) => sum + parsePrice(a.price), 0);
        const avgPrice = allPriced.length > 0 ? allPriced.reduce((sum, a) => sum + parsePrice(a.price), 0) / allPriced.length : 0;
        const highest = allPriced.length > 0 ? Math.max(...allPriced.map(a => parsePrice(a.price))) : 0;

        dashRevenue.textContent = formatCurrency(revenue);
        dashInventory.textContent = formatCurrency(inventoryValue);
        dashAvgPrice.textContent = formatCurrency(avgPrice);
        dashHighest.textContent = formatCurrency(highest);

        renderStatusChart();
        renderTechniqueChart();
        renderPriceRanges();
        renderYearChart();
    }

    function renderStatusChart() {
        const canvas = $('#chart-status');
        const ctx = canvas.getContext('2d');
        const legend = $('#chart-legend-status');

        const statuses = [
            { label: 'Disponible', color: '#34D399', count: artworks.filter(a => a.status === 'Disponible').length },
            { label: 'Vendido', color: '#F87171', count: artworks.filter(a => a.status === 'Vendido').length },
            { label: 'En Proceso', color: '#FB923C', count: artworks.filter(a => a.status === 'En Proceso').length },
            { label: 'Reservado', color: '#A78BFA', count: artworks.filter(a => a.status === 'Reservado').length }
        ].filter(s => s.count > 0);

        const total = statuses.reduce((s, st) => s + st.count, 0);
        if (total === 0) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#7E7B88';
            ctx.font = '13px Inter';
            ctx.textAlign = 'center';
            ctx.fillText('Sin datos', canvas.width / 2, canvas.height / 2);
            legend.innerHTML = '';
            return;
        }

        const dpr = window.devicePixelRatio || 1;
        const cw = 200, ch = 200;
        canvas.width = cw * dpr;
        canvas.height = ch * dpr;
        canvas.style.width = cw + 'px';
        canvas.style.height = ch + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const cx = cw / 2, cy = ch / 2, r = 70, innerR = 45;
        let startAngle = -Math.PI / 2;

        ctx.clearRect(0, 0, cw, ch);

        statuses.forEach(s => {
            const sliceAngle = (s.count / total) * 2 * Math.PI;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);
            ctx.closePath();
            ctx.fillStyle = s.color;
            ctx.fill();
            startAngle += sliceAngle;
        });

        // Inner circle (donut hole)
        ctx.beginPath();
        ctx.arc(cx, cy, innerR, 0, 2 * Math.PI);
        ctx.fillStyle = '#111118';
        ctx.fill();

        // Center text
        ctx.fillStyle = '#F5F0EB';
        ctx.font = 'bold 22px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(total, cx, cy - 4);
        ctx.fillStyle = '#7E7B88';
        ctx.font = '10px Inter, sans-serif';
        ctx.fillText('obras', cx, cy + 12);

        // Legend
        legend.innerHTML = statuses.map(s => `
            <div class="legend-item">
                <div class="legend-dot" style="background:${s.color}"></div>
                <span class="legend-label">${s.label}</span>
                <span class="legend-value">${s.count}</span>
            </div>
        `).join('');
    }

    function renderTechniqueChart() {
        const canvas = $('#chart-techniques');
        const ctx = canvas.getContext('2d');

        const techs = {};
        artworks.forEach(a => {
            const t = a.technique || 'Otro';
            techs[t] = (techs[t] || 0) + 1;
        });

        const entries = Object.entries(techs).sort((a, b) => b[1] - a[1]).slice(0, 6);
        if (entries.length === 0) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            return;
        }

        const dpr = window.devicePixelRatio || 1;
        const cw = 340, ch = 200;
        canvas.width = cw * dpr;
        canvas.height = ch * dpr;
        canvas.style.width = cw + 'px';
        canvas.style.height = ch + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);

        const maxVal = Math.max(...entries.map(e => e[1]));
        const barH = 24;
        const gap = 10;
        const labelW = 90;
        const chartW = cw - labelW - 40;
        const startY = 10;

        entries.forEach(([label, count], i) => {
            const y = startY + i * (barH + gap);
            const barWidth = (count / maxVal) * chartW;

            // Label
            ctx.fillStyle = '#7E7B88';
            ctx.font = '12px Inter';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(label.length > 12 ? label.substring(0, 10) + '...' : label, labelW - 10, y + barH / 2);

            // Bar background
            ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.beginPath();
            ctx.roundRect(labelW, y, chartW, barH, 4);
            ctx.fill();

            // Bar
            const grad = ctx.createLinearGradient(labelW, y, labelW + barWidth, y);
            grad.addColorStop(0, '#C8933E');
            grad.addColorStop(1, '#E4B65A');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(labelW, y, barWidth, barH, 4);
            ctx.fill();

            // Value text
            ctx.fillStyle = '#F5F0EB';
            ctx.font = 'bold 11px Inter';
            ctx.textAlign = 'left';
            ctx.fillText(count, labelW + barWidth + 8, y + barH / 2);
        });
    }

    function renderYearChart() {
        const canvas = $('#chart-years');
        const ctx = canvas.getContext('2d');

        const years = {};
        artworks.forEach(a => {
            const y = a.year || 'N/A';
            years[y] = (years[y] || 0) + 1;
        });

        const entries = Object.entries(years).sort((a, b) => a[0].localeCompare(b[0]));
        if (entries.length === 0) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            return;
        }

        const dpr = window.devicePixelRatio || 1;
        const cw = 340, ch = 180;
        canvas.width = cw * dpr;
        canvas.height = ch * dpr;
        canvas.style.width = cw + 'px';
        canvas.style.height = ch + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);

        const maxVal = Math.max(...entries.map(e => e[1]));
        const barW = Math.min(40, (cw - 40) / entries.length - 10);
        const chartH = ch - 40;
        const paddingB = 20;
        const startX = 30;

        entries.forEach(([year, count], i) => {
            const x = startX + i * (barW + 12);

            const barHeight = (count / maxVal) * (chartH - 20);
            const y = chartH - barHeight;

            // Bar background (inactive look)
            ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.beginPath();
            roundRect(ctx, x, chartH - (chartH - 20), barW, chartH - 20, 5);
            ctx.fill();

            // Active bar
            const grad = ctx.createLinearGradient(0, y, 0, chartH);
            grad.addColorStop(0, '#E4B65A');
            grad.addColorStop(1, 'rgba(228, 182, 90, 0.1)');
            ctx.beginPath();
            roundRect(ctx, x, y, barW, barHeight, 5);
            ctx.fillStyle = grad;
            ctx.fill();

            // Count
            ctx.fillStyle = '#F5F0EB';
            ctx.font = 'bold 11px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(count, x + barW / 2, y - 6);

            // Year label
            ctx.fillStyle = '#7E7B88';
            ctx.font = '10px Inter, sans-serif';
            ctx.fillText(String(year), x + barW / 2, ch - 8);
        });
    }

    function renderPriceRanges() {
        const ranges = [
            { label: '$0 – $100K', min: 0, max: 100000 },
            { label: '$100K – $500K', min: 100000, max: 500000 },
            { label: '$500K – $1M', min: 500000, max: 1000000 },
            { label: '$1M – $5M', min: 1000000, max: 5000000 },
            { label: '$5M+', min: 5000000, max: Infinity }
        ];

        const priced = artworks.filter(a => parsePrice(a.price) > 0);
        const maxCount = Math.max(...ranges.map(r =>
            priced.filter(a => { const p = parsePrice(a.price); return p >= r.min && p < r.max; }).length
        ), 1);

        const container = $('#price-ranges');
        container.innerHTML = ranges.map(r => {
            const count = priced.filter(a => { const p = parsePrice(a.price); return p >= r.min && p < r.max; }).length;
            const pct = (count / maxCount) * 100;
            return `
                <div class="price-range-item">
                    <div class="price-range-header">
                        <span class="price-range-label">${r.label}</span>
                        <span class="price-range-count">${count}</span>
                    </div>
                    <div class="price-range-bar">
                        <div class="price-range-fill" style="width:${pct}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ==================== PUBLIC GALLERY ====================
    function renderPublicGallery() {
        galleryArtistName.textContent = profile.name || 'Artista';
        galleryArtistTagline.textContent = profile.tagline || '';

        const available = artworks.filter(a => a.status !== 'Vendido' || true); // show all
        pubTotal.textContent = `${artworks.length} obras`;
        pubAvailable.textContent = `${artworks.filter(a => a.status === 'Disponible').length} disponibles`;

        publicGrid.innerHTML = artworks.map((a, i) => {
            const mainImg = (a.images && a.images.length > 0) ? a.images[0] : (a.img || '');
            const isSold = a.status === 'Vendido';
            return `
                <div class="public-item" style="--i:${i}" data-id="${a.id}">
                    <div class="public-item-image">
                        ${mainImg ? `<img src="${mainImg}" alt="${a.title}" loading="lazy">` : '<div style="height:100%;display:flex;align-items:center;justify-content:center;font-size:40px;background:#111118;">🖼️</div>'}
                    </div>
                    <div class="public-item-info">
                        <div class="pub-title">${a.title}</div>
                        <div class="pub-detail">
                            <span>${a.technique}</span>
                            ${isSold ? '<span class="pub-sold-badge">VENDIDO</span>' : (a.price ? `<span class="pub-price">${a.price}</span>` : '')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Attach click events to open detail
        $$('.public-item').forEach(item => {
            item.addEventListener('click', () => openDetail(item.dataset.id));
        });
    }

    // ==================== SHARE ====================
    function copyLink() {
        const url = window.location.href.split('?')[0] + '?view=gallery';
        navigator.clipboard.writeText(url).then(() => {
            toast('Link copiado al portapapeles', 'success');
            shareModal.classList.add('hidden');
        }).catch(() => {
            toast('No se pudo copiar el link', 'error');
        });
    }

    function shareWhatsApp() {
        const url = window.location.href.split('?')[0] + '?view=gallery';
        const text = `🎨 Mira el portafolio de ${profile.name || 'Artista'}: ${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
        shareModal.classList.add('hidden');
    }

    // ==================== PROFILE ====================
    function loadProfile() {
        profName.value = profile.name || '';
        profTagline.value = profile.tagline || '';
        profEmail.value = profile.email || '';
        profWebsite.value = profile.website || '';

        updateDisplayProfile();

        if (avatarData) {
            headerAvatar.src = avatarData;
            profileAvatar.src = avatarData;
        }
    }

    function updateDisplayProfile() {
        const nameDisplay = $('#artist-name-display');
        const taglineDisplay = $('#artist-tagline-display');
        const socialLink = $('#header-social-link');

        if (nameDisplay) nameDisplay.textContent = profile.name || 'Artista';
        if (taglineDisplay) taglineDisplay.textContent = profile.tagline || '';

        if (socialLink) {
            if (profile.website) {
                // Ensure URL has http protocol
                let link = profile.website;
                if (!link.startsWith('http://') && !link.startsWith('https://')) {
                    link = 'https://' + link;
                }
                socialLink.href = link;
                socialLink.classList.remove('hidden');
            } else {
                socialLink.classList.add('hidden');
            }
        }
    }

    function saveProfile() {
        profile.name = profName.value.trim();
        profile.tagline = profTagline.value.trim();
        profile.email = profEmail.value.trim();
        profile.website = profWebsite.value.trim();
        localStorage.setItem('artist_studio_profile', JSON.stringify(profile));
        syncToCloud(true);
        updateDisplayProfile();
        toast('Perfil actualizado', 'success');
    }

    function handleAvatarUpload(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            compressImage(ev.target.result, 300, 0.8, (compressed) => {
                avatarData = compressed;
                localStorage.setItem('artist_studio_avatar', compressed);
                headerAvatar.src = compressed;
                profileAvatar.src = compressed;
                syncToCloud(true);
                toast('Avatar actualizado', 'success');
            });
        };
        reader.readAsDataURL(file);
    }

    // ==================== DATA IMPORT/EXPORT ====================
    function exportData() {
        const data = {
            version: 2,
            artworks,
            profile,
            avatar: avatarData,
            exportedAt: new Date().toISOString()
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ArtistStudio_Backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast('Datos exportados correctamente', 'success');
    }

    function publishData() {
        if (confirm('La galería ahora se sincroniza AUTOMÁTICAMENTE con la nube. ¿Deseas generar de todas formas el archivo manual para respaldo offline?')) {
            const data = {
                artworks: artworks.filter(a => a.status !== 'Draft'),
                profile,
                avatar: avatarData,
                publishedAt: new Date().toISOString()
            };
            
            const fileContent = `/* PORTAFOLIO RESPALDO */\nwindow.PUBLISHED_DATA = ${JSON.stringify(data, null, 2)};`;
            const blob = new Blob([fileContent], { type: 'application/javascript' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'data_published_backup.js';
            a.click();
            URL.revokeObjectURL(url);
            toast('Respaldo generado', 'success');
        }
    }

    function importData(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target.result);
                if (data.artworks) {
                    artworks = data.artworks;
                    saveArtworks();
                }
                if (data.profile) {
                    profile = data.profile;
                    localStorage.setItem('artist_studio_profile', JSON.stringify(profile));
                    loadProfile();
                }
                if (data.avatar) {
                    avatarData = data.avatar;
                    localStorage.setItem('artist_studio_avatar', data.avatar);
                    headerAvatar.src = data.avatar;
                    profileAvatar.src = data.avatar;
                }
                migrateData();
                renderGallery();
                updateStats();
                updateTagFilters();
                toast('Datos importados correctamente', 'success');
                syncToCloud(true);
            } catch (err) {
                toast('Error al importar datos', 'error');
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    }

    // ==================== HELPERS ====================
    function saveArtworks() {
        localStorage.setItem('artist_studio_artworks', JSON.stringify(artworks));
        syncToCloud(true);
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    function parsePrice(priceStr) {
        if (!priceStr) return 0;
        // Remove currency symbols, dots (thousands), commas, spaces
        const cleaned = String(priceStr).replace(/[^0-9.,]/g, '');
        // Handle formats: $1.000.000 or $1,000,000 or plain number
        const normalized = cleaned.replace(/\./g, '').replace(/,/g, '');
        return parseInt(normalized) || 0;
    }

    function formatCurrency(amount) {
        if (amount === 0) return '$0';
        if (amount >= 1000000) return `$${(amount / 1000000).toFixed(1)}M`;
        if (amount >= 1000) return `$${Math.round(amount / 1000)}K`;
        return `$${Math.round(amount)}`;
    }

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
    }

    function complementary(hex) {
        const r = 255 - parseInt(hex.slice(1, 3), 16);
        const g = 255 - parseInt(hex.slice(3, 5), 16);
        const b = 255 - parseInt(hex.slice(5, 7), 16);
        return rgbToHex(r, g, b);
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function debounce(fn, ms) {
        let timer;
        return function (...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), ms);
        };
    }

    function toast(message, type = 'info') {
        const container = $('#toast-container');
        const icons = { success: '✅', error: '❌', info: 'ℹ️' };
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span>${message}`;
        container.appendChild(el);
        setTimeout(() => {
            el.style.animation = 'toastOut 0.3s ease forwards';
            setTimeout(() => el.remove(), 300);
        }, 2500);
    }

    // ==================== START ====================
    init();
})();

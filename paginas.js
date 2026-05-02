(function() {
    // Credenciales
    const SUPABASE_URL = 'https://ccqqfcqxdghyvmoshykk.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_s9dXoOfakAn5HBsEmJIMTA_o_ivnTCL';
    const TABLA        = 'catalogo_paginas';
    
    // Headers comunes para todas las peticiones
    const headers = {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json'
    };
    
    // Estado local para poder calcular el siguiente id en agregarPagina
    let currentFilas = [];
    let currentIndex = 0;

    // Función principal
    async function renderLibro() {
        try {
            // Fetch GET ordenado por id_pagina
            const response = await fetch(`${SUPABASE_URL}/rest/v1/${TABLA}?select=*&order=id_pagina.asc`, {
                method: 'GET',
                headers: headers
            });
            
            if (!response.ok) throw new Error('Error al obtener las páginas de Supabase');
            
            const data = await response.json();
            
            // Filtrar las páginas cuyo id sea mayor o igual a 1
            currentFilas = data.filter(fila => fila.id_pagina >= 1);
            
            // Renderizar los contenidos
            renderSpreads(currentFilas);
            renderTabs(currentFilas);
            
            let indicator = document.getElementById('page-indicator');
            if (!indicator) {
                indicator = document.createElement('div');
                indicator.id = 'page-indicator';
                Object.assign(indicator.style, {
                    textAlign: 'center',
                    fontFamily: "'Quicksand', sans-serif",
                    fontWeight: '700',
                    fontSize: '14px',
                    color: '#ff4d6d',
                    letterSpacing: '1px',
                    pointerEvents: 'none',
                    marginBottom: '8px',
                });
                // Insertarlo justo antes de div.book-wrapper
                const bookWrapper = document.querySelector('.book-wrapper');
                bookWrapper.parentNode.insertBefore(indicator, bookWrapper);
            }
            actualizarIndicador();
            
            currentIndex = 0;
            document.dispatchEvent(new CustomEvent('libro:listo'));
        } catch (error) {
            console.error('Error en renderLibro:', error);
        }
    }

    // Renderizar los spreads
    function renderSpreads(filas) {
        const container = document.getElementById('spreads-container');
        if (!container) return;
        
        container.innerHTML = '';
        
        filas.forEach((fila, index) => {
            const spread = document.createElement('div');
            // La primera debe tener active, las demás no
            spread.className = index === 0 ? 'spread active' : 'spread';
            
            const id = fila.id_pagina;
            const layout = id % 3;
            
            // Valores por defecto
            const titulo = fila.titulo || 'Título';
            const subtitulo = fila.subtitulo || 'Subtítulo';
            const contenido_texto = fila.contenido_texto || 'Escribe aquí...';
            const imagen_url = fila.imagen_url || '';
            
            // Estructura común de la foto
            const imgStruct = `
                <div class="photo-placeholder" data-id="${id}" data-column="imagen_url">
                    <span class="img-placeholder-icon">📷</span>
                    <img
                        data-id="${id}"
                        data-column="imagen_url"
                        src="${imagen_url}"
                        alt="Foto página ${id}"
                        style="display:${imagen_url ? '' : 'none'}; width:100%; height:100%; object-fit:cover; border-radius:2px;"
                        onerror="this.style.display='none'; this.previousElementSibling.style.display='';"
                        onload="if(this.src){ this.style.display=''; this.previousElementSibling.style.display='none'; }"
                    >
                </div>
            `;
            
            let leftPageHTML = '';
            let rightPageHTML = '';
            
            if (layout === 0) {
                // LAYOUT 0: foto izquierda / título+texto derecha
                leftPageHTML = `
                    <div class="page left-page flex-center">
                        <div class="polaroid rotate-left">
                            ${imgStruct}
                            <span class="note handwritten"
                                  data-id="${id}" data-column="subtitulo"
                                  contenteditable="true" spellcheck="false">${subtitulo}</span>
                        </div>
                    </div>
                `;
                rightPageHTML = `
                    <div class="page right-page">
                        <h1 data-id="${id}" data-column="titulo"
                            contenteditable="true" spellcheck="false">${titulo}</h1>
                        <p data-id="${id}" data-column="contenido_texto"
                           contenteditable="true" spellcheck="false">${contenido_texto}</p>
                    </div>
                `;
            } else if (layout === 1) {
                // LAYOUT 1: título+texto izquierda / foto derecha
                leftPageHTML = `
                    <div class="page left-page">
                        <h1 data-id="${id}" data-column="titulo"
                            contenteditable="true" spellcheck="false">${titulo}</h1>
                        <p data-id="${id}" data-column="contenido_texto"
                           contenteditable="true" spellcheck="false">${contenido_texto}</p>
                    </div>
                `;
                rightPageHTML = `
                    <div class="page right-page flex-center">
                        <div class="polaroid rotate-right">
                            ${imgStruct}
                            <span class="note handwritten"
                                  data-id="${id}" data-column="subtitulo"
                                  contenteditable="true" spellcheck="false">${subtitulo}</span>
                        </div>
                    </div>
                `;
            } else if (layout === 2) {
                // LAYOUT 2: título izquierda / foto grande derecha
                leftPageHTML = `
                    <div class="page left-page">
                        <h2 data-id="${id}" data-column="titulo"
                            contenteditable="true" spellcheck="false">${titulo}</h2>
                        <div style="margin-top: 50px; text-align: center;">
                            <span class="handwritten"
                                  data-id="${id}" data-column="subtitulo"
                                  contenteditable="true" spellcheck="false"
                                  style="font-size: 34px; color: var(--text-title);">${subtitulo}</span>
                        </div>
                    </div>
                `;
                rightPageHTML = `
                    <div class="page right-page flex-center">
                        <div class="polaroid rotate-left">
                            ${imgStruct}
                        </div>
                    </div>
                `;
            }
            
            spread.innerHTML = leftPageHTML + rightPageHTML;
            container.appendChild(spread);
        });
    }

    // Renderizar la nueva navegación
    function renderTabs(filas) {
        const tabsContainer = document.getElementById('tabs');
        if (!tabsContainer) return;
        
        tabsContainer.innerHTML = '';

        // 1. Botón anterior
        const btnPrev = document.createElement('div');
        btnPrev.className = 'tab tab-1';
        btnPrev.textContent = '◀';
        btnPrev.onclick = paginaAnterior;
        tabsContainer.appendChild(btnPrev);

        // 2. Botón siguiente
        const btnNext = document.createElement('div');
        btnNext.className = 'tab tab-2';
        btnNext.textContent = '▶';
        btnNext.onclick = paginaSiguiente;
        tabsContainer.appendChild(btnNext);

        // 3. Botón agregar
        const btnAdd = document.createElement('div');
        btnAdd.className = 'tab tab-add';
        btnAdd.textContent = '＋';
        btnAdd.style.background = 'rgba(255,77,109,0.15)';
        btnAdd.onclick = agregarPagina;
        tabsContainer.appendChild(btnAdd);

        // 4. Botón eliminar
        const btnDelete = document.createElement('div');
        btnDelete.className = 'tab';
        btnDelete.textContent = '🗑';
        btnDelete.style.background = 'rgba(220,38,38,0.12)';
        btnDelete.onclick = eliminarPaginaActual;
        tabsContainer.appendChild(btnDelete);
    }

    // Funciones de navegación
    function paginaAnterior() {
        if (currentIndex > 0) {
            currentIndex--;
            changePage(currentIndex);
            actualizarIndicador();
        }
    }

    function paginaSiguiente() {
        if (currentIndex < currentFilas.length - 1) {
            currentIndex++;
            changePage(currentIndex);
            actualizarIndicador();
        }
    }

    function actualizarIndicador() {
        const el = document.getElementById('page-indicator');
        if (el) el.textContent = 'Página ' + (currentIndex + 1) + ' de ' + currentFilas.length;
    }

    async function eliminarPaginaActual() {
        if (currentFilas.length === 0) return;
        
        const fila = currentFilas[currentIndex];
        const id   = fila.id_pagina;
        
        // Confirmación antes de borrar
        const ok = window.confirm(
            '¿Eliminar la página ' + (currentIndex + 1) + 
            '? Esta acción no se puede deshacer.'
        );
        if (!ok) return;
        
        try {
            const res = await fetch(
                SUPABASE_URL + '/rest/v1/' + TABLA + 
                '?id_pagina=eq.' + id,
                {
                    method: 'DELETE',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Authorization': 'Bearer ' + SUPABASE_KEY,
                        'Content-Type': 'application/json'
                    }
                }
            );
            if (!res.ok) throw new Error('Error al eliminar: ' + res.status);
            
            // Ajustar índice si era la última página
            if (currentIndex >= currentFilas.length - 1) {
                currentIndex = Math.max(0, currentFilas.length - 2);
            }
            
            await renderLibro();
            changePage(currentIndex);
            actualizarIndicador();
            
        } catch (err) {
            console.error('[Album] Error eliminando página:', err);
            window.alert('No se pudo eliminar la página. Intenta de nuevo.');
        }
    }

    // Lógica para agregar una nueva página en Supabase
    async function agregarPagina() {
        const filas = currentFilas;
        const maxId = filas.length > 0 ? Math.max(...filas.map(f => f.id_pagina)) : 0;
        const nuevoId = Math.max(maxId + 1, 1); // Siempre mayor a 0
        
        // El índice que tendrá la nueva pestaña (al final)
        const indexNuevaPagina = filas.length; 
        
        const payload = {
            id_pagina: nuevoId,
            titulo: null,
            subtitulo: null,
            contenido_texto: null,
            imagen_url: null
        };
        
        try {
            const response = await fetch(`${SUPABASE_URL}/rest/v1/${TABLA}`, {
                method: 'POST',
                headers: {
                    ...headers,
                    'Prefer': 'resolution=merge-duplicates'
                },
                body: JSON.stringify(payload)
            });
            
            if (!response.ok) throw new Error('Error al crear la nueva página');
            
            // Volver a renderizar todo actualizando la DB
            await renderLibro();
            
            // Cambiar a la pestaña recién creada de manera programática
            currentIndex = currentFilas.length - 1;
            actualizarIndicador();
            changePage(indexNuevaPagina);
            
        } catch (error) {
            console.error('Error en agregarPagina:', error);
        }
    }

    // Arranque de la aplicación
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', renderLibro);
    } else {
        renderLibro();
    }

})();

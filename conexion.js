/**
 * conexion.js — Módulo de persistencia Supabase para el Álbum de Recuerdos
 *
 * ⚠️  Cargado AL FINAL del HTML para no bloquear animaciones ni el libro.
 *
 * Tabla requerida en Supabase:
 *   catalogo_paginas (
 *     id_pagina       int  PRIMARY KEY,   -- 0 (portada), 1, 2, 3, 4
 *     titulo          text,
 *     subtitulo       text,
 *     contenido_texto text,
 *     imagen_url      text
 *   )
 */

(function () {
    'use strict';

    // ─── Credenciales ─────────────────────────────────────────────────────────
    const SUPABASE_URL  = 'https://ccqqfcqxdghyvmoshykk.supabase.co';
    const SUPABASE_KEY  = 'sb_publishable_s9dXoOfakAn5HBsEmJIMTA_o_ivnTCL';
    const TABLA         = 'catalogo_paginas';

    // Columnas de texto plano (se inyectan con textContent)
    const COLUMNAS_TEXTO = ['titulo', 'subtitulo', 'subtitulo_b', 'contenido_texto'];

    // ─── Inicialización segura ────────────────────────────────────────────────
    let db;
    try {
        if (!window.supabase) throw new Error('Supabase CDN no cargado todavía.');
        db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        console.info('[Album] Supabase conectado correctamente.');
    } catch (e) {
        console.warn('[Album] Sin conexión a Supabase — modo local.', e.message);
        return; // Salir sin romper el álbum
    }

    // ─── Toast de estado ──────────────────────────────────────────────────────
    let _toastTimer;
    function showToast(msg, isError = false) {
        let toast = document.getElementById('album-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'album-toast';
            Object.assign(toast.style, {
                position:      'fixed',
                bottom:        '22px',
                right:         '22px',
                padding:       '9px 18px',
                borderRadius:  '20px',
                fontFamily:    "'Quicksand', sans-serif",
                fontSize:      '13px',
                fontWeight:    '700',
                zIndex:        '9999',
                pointerEvents: 'none',
                transition:    'opacity 0.4s ease',
                opacity:       '0',
            });
            document.body.appendChild(toast);
        }
        toast.textContent      = msg;
        toast.style.background = isError ? 'rgba(220,38,38,0.92)' : 'rgba(255,77,109,0.92)';
        toast.style.color      = '#ffffff';
        toast.style.opacity    = '1';
        clearTimeout(_toastTimer);
        _toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 2400);
    }

    // ─── Feedback visual de éxito / error en el elemento ─────────────────────
    function flashElement(el, ok) {
        const prevColor      = el.style.color;
        const prevTransition = el.style.transition;
        el.style.transition  = 'color 0.3s ease';
        el.style.color       = ok ? '#10b981' : '#ef4444';
        setTimeout(() => {
            el.style.color = prevColor;
            setTimeout(() => { el.style.transition = prevTransition; }, 300);
        }, 800);
    }

    // ─── Aplicar imagen al contenedor correspondiente ─────────────────────────
    /**
     * Busca el <img data-id data-column="imagen_url"> dentro del contenedor
     * y muestra/oculta placeholder según si la URL existe.
     */
    function applyImageUrl(idPagina, url) {
        // El <img> lleva exactamente data-id y data-column="imagen_url"
        const img = document.querySelector(
            `img[data-id="${idPagina}"][data-column="imagen_url"]`
        );
        if (!img) return;

        const placeholder = img.previousElementSibling; // <span class="img-placeholder-icon">

        if (url) {
            img.src = url;
            // onload/onerror del HTML ya manejan display, pero forzamos aquí también
            img.style.display = '';
            if (placeholder) placeholder.style.display = 'none';
        } else {
            // Sin URL → mostrar placeholder
            img.src = '';
            img.style.display = 'none';
            if (placeholder) placeholder.style.display = '';
        }
    }

    // ─── Carga inicial desde Supabase ─────────────────────────────────────────
    async function fetchAlbumData() {
        try {
            const { data, error } = await db
                .from(TABLA)
                .select('id_pagina, titulo, subtitulo, subtitulo_b, contenido_texto, imagen_url')
                .order('id_pagina', { ascending: true });

            if (error) throw error;

            (data || []).forEach(row => {
                const id = row.id_pagina; // Puede ser 0 (portada)

                // — Columnas de texto —
                COLUMNAS_TEXTO.forEach(columna => {
                    if (row[columna] == null) return; // No sobreescribir con null
                    const el = document.querySelector(
                        `[data-id="${id}"][data-column="${columna}"]`
                    );
                    // Upsert lógico: solo inyectar si Supabase tiene un valor real
                    if (el && row[columna].trim() !== '') {
                        el.textContent = row[columna];
                    }
                });

                // — imagen_url —
                // Se aplica siempre que la fila exista; si es null, se mantiene el placeholder
                applyImageUrl(id, row.imagen_url || null);
            });

            console.info(`[Album] ${(data || []).length} página(s) cargadas.`);
        } catch (e) {
            console.warn('[Album] fetchAlbumData error:', e.message);
        }
    }

    // ─── Guardado automático al salir del foco (blur) ─────────────────────────
    document.addEventListener('blur', async function (e) {
        const el = e.target;
        if (!el.isContentEditable) return;

        // data-id puede ser "0" (portada); usamos dataset.id como string y lo
        // convertimos solo para validar que es un número entero válido.
        const rawId     = el.dataset.id;
        const columna   = el.dataset.column;
        const id_pagina = parseInt(rawId, 10);

        // Rechazar si falta alguno de los atributos o si id no es numérico
        if (rawId === undefined || !columna || isNaN(id_pagina)) return;

        const nuevoTexto = el.textContent.trim();

        showToast('Guardando…');

        try {
            // upsert maneja INSERT + UPDATE automáticamente según onConflict
            const { error } = await db
                .from(TABLA)
                .upsert(
                    { id_pagina, [columna]: nuevoTexto },
                    { onConflict: 'id_pagina' }
                );

            if (error) throw error;

            showToast('✓ Guardado');
            flashElement(el, true);
        } catch (e) {
            console.error('[Album] Error al guardar:', e.message);
            showToast('❌ Error al guardar', true);
            flashElement(el, false);
        }
    }, true); // useCapture=true para capturar blur en elementos sin bubbling

    // ─── Enter confirma sin insertar salto de línea ───────────────────────────
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.isContentEditable) {
            e.preventDefault(); // Bloquear <br> / \n
            e.target.blur();    // Disparar guardado inmediatamente
        }
    });

    // ─── Estilos de edición inline (outline rosa al enfocar) ─────────────────
    const style = document.createElement('style');
    style.textContent = `
        [contenteditable="true"] {
            cursor: text;
            border-radius: 4px;
            transition: outline 0.2s ease;
        }
        [contenteditable="true"]:hover {
            outline: 1px dashed rgba(255, 77, 109, 0.35);
            outline-offset: 3px;
        }
        [contenteditable="true"]:focus {
            outline: 2px dashed rgba(255, 77, 109, 0.65);
            outline-offset: 4px;
        }
    `;
    document.head.appendChild(style);

    // ─── Arranque ─────────────────────────────────────────────────────────────
    document.addEventListener('libro:listo', fetchAlbumData);

})();

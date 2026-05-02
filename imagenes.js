/**
 * imagenes.js — Módulo para subir y eliminar imágenes del álbum.
 * Sin dependencias (usa fetch nativo para Cloudinary y Supabase REST API).
 */
(function () {
    'use strict';

    // ─── Credenciales ─────────────────────────────────────────────────────────
    const CLOUD_NAME     = 'dtvhfqynn';
    const UPLOAD_PRESET  = 'album_unsigned';
    const SUPABASE_URL   = 'https://ccqqfcqxdghyvmoshykk.supabase.co';
    const SUPABASE_KEY   = 'sb_publishable_s9dXoOfakAn5HBsEmJIMTA_o_ivnTCL';
    const TABLA          = 'catalogo_paginas';

    // ─── Estilos dinámicos para el spinner ────────────────────────────────────
    const style = document.createElement('style');
    style.textContent = `
        .img-spinner-anim {
            width: 30px;
            height: 30px;
            border: 3px solid rgba(255, 77, 109, 0.2);
            border-top-color: #ff4d6d;
            border-radius: 50%;
            animation: img-spin 1s linear infinite;
        }
        @keyframes img-spin { 
            to { transform: rotate(360deg); } 
        }
    `;
    document.head.appendChild(style);

    // ─── Utilidad para Toast ──────────────────────────────────────────────────
    let _toastTimer;
    function showToast(msg, isError = false) {
        let toast = document.getElementById('album-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'album-toast';
            Object.assign(toast.style, {
                position: 'fixed',
                bottom: '22px',
                right: '22px',
                padding: '9px 18px',
                borderRadius: '20px',
                fontFamily: "'Quicksand', sans-serif",
                fontSize: '13px',
                fontWeight: '700',
                zIndex: '9999',
                pointerEvents: 'none',
                transition: 'opacity 0.4s ease',
                opacity: '0'
            });
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.style.background = isError ? 'rgba(220,38,38,0.92)' : 'rgba(255,77,109,0.92)';
        toast.style.color = '#ffffff';
        toast.style.opacity = '1';
        clearTimeout(_toastTimer);
        _toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 2400);
    }

    // ─── Petición a Supabase REST API (Upsert) ────────────────────────────────
    async function upsertSupabase(idPagina, imagenUrl) {
        const url = SUPABASE_URL + '/rest/v1/' + TABLA + '?on_conflict=id_pagina';
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': 'Bearer ' + SUPABASE_KEY,
                'Content-Type': 'application/json',
                'Prefer': 'resolution=merge-duplicates'
            },
            body: JSON.stringify({
                id_pagina: Number(idPagina),
                imagen_url: imagenUrl
            })
        });
        if (!res.ok) {
            throw new Error(`Error Supabase: ${res.status}`);
        }
    }

    // ─── Input oculto para seleccionar archivo ────────────────────────────────
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    let currentContainer = null;

    // ─── Creación dinámica del Botón Eliminar ─────────────────────────────────
    // Como las páginas son dinámicas, creamos el botón ✕ al pasar el ratón si no existe
    document.addEventListener('mouseover', function(e) {
        const container = e.target.closest('div[data-column="imagen_url"], .cover-photo');
        if (!container) return;
        
        const img = container.querySelector('img[data-column="imagen_url"]');
        if (!img) return;

        const srcAttr = img.getAttribute('src');
        const hasImage = !!(srcAttr && srcAttr.trim() !== '');
        let btn = container.querySelector('.img-delete-btn');

        if (hasImage && !btn) {
            btn = document.createElement('button');
            btn.className = 'img-delete-btn';
            btn.textContent = '✕';
            btn.title = 'Eliminar foto';
            container.appendChild(btn);
        } else if (!hasImage && btn) {
            btn.remove();
        }
    });

    // ─── 1. Click en los contenedores de imagen ───────────────────────────────
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('img-delete-btn')) return;

        const contenedor = e.target.closest('div[data-column="imagen_url"], .cover-photo');
        if (!contenedor) return;

        const img = contenedor.querySelector('img[data-column="imagen_url"]');
        if (!img) return;

        const id = img.getAttribute('data-id');
        if (id === null) return;

        currentContainer = contenedor;
        fileInput.value = ''; // Reset para permitir seleccionar la misma imagen
        fileInput.click();
    });

    // ─── 2. Lógica de eliminación delegada ────────────────────────────────────
    document.addEventListener('click', async function(e) {
        if (!e.target.classList.contains('img-delete-btn')) return;

        e.stopPropagation(); // Prevenir que se abra el input file (Excepción)
        const btn = e.target;
        const container = btn.closest('div[data-column="imagen_url"], .cover-photo');
        if (!container) return;

        const img = container.querySelector('img[data-column="imagen_url"]');
        if (!img) return;
        const id = img.getAttribute('data-id');
        
        showToast('Eliminando...');
        btn.disabled = true;

        try {
            await upsertSupabase(id, null);
            
            img.src = '';
            img.style.display = 'none';
            
            const placeholder = container.querySelector('.img-placeholder-icon');
            if (placeholder) {
                placeholder.style.display = '';
            }
            
            btn.remove();
            showToast('✓ Foto eliminada');
        } catch (error) {
            console.error('[Imagenes]', error);
            showToast('❌ Error al eliminar', true);
            btn.disabled = false;
        }
    });

    // ─── 3. Subida al seleccionar un archivo ──────────────────────────────────
    fileInput.addEventListener('change', async function() {
        const file = this.files[0];
        if (!file || !currentContainer) return;

        const container = currentContainer;
        currentContainer = null;

        const img = container.querySelector('img[data-column="imagen_url"]');
        const id = img.getAttribute('data-id');
        const placeholder = container.querySelector('.img-placeholder-icon');

        // a. Mostrar overlay de carga
        const overlay = document.createElement('div');
        Object.assign(overlay.style, {
            position: 'absolute',
            top: '0', left: '0', right: '0', bottom: '0',
            background: 'rgba(255, 255, 255, 0.7)',
            zIndex: '20',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 'inherit'
        });
        const spinner = document.createElement('div');
        spinner.className = 'img-spinner-anim';
        overlay.appendChild(spinner);
        
        container.appendChild(overlay);
        
        showToast('Subiendo foto...');

        try {
            // b. Subir a Cloudinary via fetch POST
            const formData = new FormData();
            formData.append('file', file);
            formData.append('upload_preset', UPLOAD_PRESET);

            const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
                method: 'POST',
                body: formData
            });

            if (!uploadRes.ok) {
                throw new Error('Error al subir imagen a Cloudinary');
            }

            const json = await uploadRes.json();
            const secure_url = json.secure_url;

            // d. Guardar en Supabase con upsert
            await upsertSupabase(id, secure_url);

            // e. Inyectar la imagen y ocultar placeholder
            img.src = secure_url;
            img.style.display = '';
            if (placeholder) {
                placeholder.style.display = 'none';
            }

            showToast('✓ Foto guardada');
        } catch (error) {
            console.error('[Imagenes]', error);
            showToast('❌ Error al subir foto', true);
        } finally {
            if (overlay.parentNode) {
                overlay.parentNode.removeChild(overlay);
            }
        }
    });

})();

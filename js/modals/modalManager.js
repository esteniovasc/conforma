export function createModalHTML(id, title, bodyHtml, footerHtml = '') {
    return `
        <div id="${id}" class="glass-modal-overlay">
            <div class="glass-modal">
                <div class="modal-header">
                    <h3 class="modal-title">${title}</h3>
                    <button class="btn-close-modal" onclick="window.closeModal('${id}')">&times;</button>
                </div>
                <div class="modal-body">
                    ${bodyHtml}
                </div>
                ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
            </div>
        </div>
    `;
}

export function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.add('open');
    }
}

export function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.remove('open');
    }
}

let modalMouseDownTarget = false;

document.addEventListener('mousedown', (e) => {
    if (e.target.classList.contains('glass-modal-overlay')) {
        modalMouseDownTarget = true;
    } else {
        modalMouseDownTarget = false;
    }
});

document.addEventListener('mouseup', (e) => {
    if (e.target.classList.contains('glass-modal-overlay') && modalMouseDownTarget) {
        e.target.classList.remove('open');
    }
    modalMouseDownTarget = false;
});

// Tornar funções globais para usar em onclicks do HTML renderizado
window.closeModal = closeModal;

/* ========================================
   Naproti Kostky - Menu Component
   Side slide-in menu
   ======================================== */

export class Menu {
    constructor({ items = [], onItemClick = () => {}, footerHTML = '' }) {
        this.items = items;
        this.onItemClick = onItemClick;
        this.footerHTML = footerHTML;
        this.isOpen = false;
        this.el = null;
        this.overlay = null;
    }

    render(container) {
        this.container = container;

        this.overlay = document.createElement('div');
        this.overlay.className = 'menu-overlay';
        this.overlay.addEventListener('click', () => this.close());

        this.el = document.createElement('div');
        this.el.className = 'side-menu';

        this.el.innerHTML = `
            <div class="menu-header">
                <span class="menu-title">Menu</span>
                <button class="close-menu">\u2715</button>
            </div>
            ${this.items.map(item => `
                <div class="menu-item ${item.danger ? 'danger' : ''}" data-id="${item.id}">
                    ${item.label}
                </div>
            `).join('')}
            ${this.footerHTML ? `<div class="menu-footer">${this.footerHTML}</div>` : ''}
        `;

        this.el.querySelector('.close-menu').addEventListener('click', () => this.close());
        this.el.querySelectorAll('.menu-item').forEach(el => {
            el.addEventListener('click', () => {
                const id = el.dataset.id;
                this.close();
                this.onItemClick(id);
            });
        });

        container.appendChild(this.overlay);
        container.appendChild(this.el);
    }

    open() {
        if (!this.el) return;
        this.isOpen = true;
        this.el.classList.add('open');
        this.overlay.classList.add('show');
    }

    close() {
        if (!this.el) return;
        this.isOpen = false;
        this.el.classList.remove('open');
        this.overlay.classList.remove('show');
    }

    toggle() {
        this.isOpen ? this.close() : this.open();
    }

    destroy() {
        if (this.overlay) this.overlay.remove();
        if (this.el) this.el.remove();
    }
}

export default Menu;

/* ========================================
   Naproti Kostky - AuthScreen
   Signup/Login entry for online mode.
   ======================================== */

import { t } from '../i18n/i18n.js';

export class AuthScreen {
    constructor({ container, onBack, onSignup, onLogin }) {
        this.container = container;
        this.onBack = onBack;
        this.onSignup = onSignup;
        this.onLogin = onLogin;
        this.mode = 'login';
    }

    render() {
        this.container.innerHTML = '';
        const screen = document.createElement('div');
        screen.className = 'setup-screen online-entry-screen';
        screen.innerHTML = `
            <button class="setup-back-btn" id="authBackBtn">${t('setup.back')}</button>
            <h2 class="setup-title">${t('auth.title')}</h2>
            <p class="online-subtitle">${t('auth.subtitle')}</p>
            <div class="online-form-card">
                <div class="online-actions">
                    <button class="btn btn-primary" id="authLoginTab">${t('auth.login')}</button>
                    <button class="btn" id="authSignupTab">${t('auth.signup')}</button>
                </div>
                <label class="online-label" for="authDisplayName">${t('auth.displayName')}</label>
                <input id="authDisplayName" type="text" maxlength="24" class="online-input" placeholder="${t('auth.displayNamePlaceholder')}">
                <label class="online-label" for="authEmail">${t('auth.email')}</label>
                <input id="authEmail" type="email" maxlength="120" class="online-input" placeholder="${t('auth.emailPlaceholder')}">
                <label class="online-label" for="authPassword">${t('auth.password')}</label>
                <input id="authPassword" type="password" maxlength="120" class="online-input" placeholder="${t('auth.passwordPlaceholder')}">
                <div class="online-actions">
                    <button class="btn btn-primary" id="authSubmitBtn">${t('auth.login')}</button>
                </div>
                <p class="online-error" id="authError"></p>
            </div>
        `;

        const backBtn = screen.querySelector('#authBackBtn');
        const loginTab = screen.querySelector('#authLoginTab');
        const signupTab = screen.querySelector('#authSignupTab');
        const displayNameInput = screen.querySelector('#authDisplayName');
        const emailInput = screen.querySelector('#authEmail');
        const passwordInput = screen.querySelector('#authPassword');
        const submitBtn = screen.querySelector('#authSubmitBtn');
        const errorEl = screen.querySelector('#authError');

        const applyMode = () => {
            const isSignup = this.mode === 'signup';
            displayNameInput.style.display = isSignup ? 'block' : 'none';
            const displayLabel = screen.querySelector('label[for="authDisplayName"]');
            displayLabel.style.display = isSignup ? 'block' : 'none';
            loginTab.classList.toggle('btn-primary', !isSignup);
            signupTab.classList.toggle('btn-primary', isSignup);
            submitBtn.textContent = isSignup ? t('auth.signup') : t('auth.login');
        };

        backBtn.addEventListener('click', () => this.onBack());
        loginTab.addEventListener('click', () => {
            this.mode = 'login';
            errorEl.textContent = '';
            applyMode();
        });
        signupTab.addEventListener('click', () => {
            this.mode = 'signup';
            errorEl.textContent = '';
            applyMode();
        });

        submitBtn.addEventListener('click', async () => {
            const email = emailInput.value.trim();
            const password = passwordInput.value.trim();
            const displayName = displayNameInput.value.trim();
            if (!email || !password) {
                errorEl.textContent = t('auth.errorRequired');
                return;
            }
            errorEl.textContent = '';
            if (this.mode === 'signup') {
                await this.onSignup({ email, password, displayName });
            } else {
                await this.onLogin({ email, password });
            }
        });

        applyMode();
        this.container.appendChild(screen);
    }

    destroy() {
        this.container.innerHTML = '';
    }
}

export default AuthScreen;

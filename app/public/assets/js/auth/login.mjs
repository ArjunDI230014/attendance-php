import {connectPasswordToggle} from './password-toggle.mjs';

const form = document.getElementById('login-form');
if (form) {
    const password = document.getElementById('password');
    const showPassword = connectPasswordToggle(password, document.getElementById('password-toggle'));
    const submit = document.getElementById('login-submit');
    const capsLock = document.getElementById('caps-lock');

    const checkCapsLock = event => {
        if (typeof event.getModifierState !== 'function') return;
        const message = event.getModifierState('CapsLock') ? 'Caps Lock is on.' : '';
        if (capsLock.textContent !== message) capsLock.textContent = message;
    };
    password.addEventListener('keydown', checkCapsLock);
    password.addEventListener('keyup', checkCapsLock);
    password.addEventListener('blur', () => { capsLock.textContent = ''; });

    form.addEventListener('submit', () => {
        // Hide the password again so browsers treat it as a password when offering to save it.
        showPassword(false);
        submit.disabled = true;
        submit.textContent = 'Signing in…';
    });
    // Back and Forward can restore the page exactly as it was left.
    window.addEventListener('pageshow', () => { submit.disabled = false; submit.textContent = 'Sign in'; });
}

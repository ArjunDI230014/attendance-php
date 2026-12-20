// Small page-wide conveniences. Delegated listeners keep working after in-app navigation.
const isTyping = target => target?.closest?.('input, textarea, select, [contenteditable="true"]');

document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    if (document.querySelector('dialog[open]')) return;
    const search = [...document.querySelectorAll('main input[type="search"]')].find(input => input.offsetParent);
    if (!search) return;
    event.preventDefault();
    search.focus();
    search.select();
});

// Close marked dialogs from the backdrop, but not when a text selection merely ends there.
function onBackdrop(event) {
    const dialog = event.target;
    if (!dialog.matches?.('dialog[data-light-dismiss]')) return false;
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
}
let pressedBackdrop = false;
document.addEventListener('pointerdown', event => { pressedBackdrop = onBackdrop(event); });
document.addEventListener('click', event => {
    if (pressedBackdrop && onBackdrop(event)) event.target.close();
    const toggle = event.target.closest('[data-toggle-password]');
    if (!toggle) return;
    const input = document.getElementById(toggle.dataset.togglePassword);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide password' : 'Show password';
    input.focus();
});

document.addEventListener('change', event => {
    if (event.target.matches('select[data-auto-submit]')) event.target.form.requestSubmit();
});

// The button only appears when this script is available to handle it.
for (const toggle of document.querySelectorAll('[data-toggle-password]')) toggle.hidden = false;

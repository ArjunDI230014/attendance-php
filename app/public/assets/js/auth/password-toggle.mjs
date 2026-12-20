// Connects a Show/Hide button to its password field and returns a setter for other controls.
export function connectPasswordToggle(input, button) {
    function showPassword(show) {
        input.type = show ? 'text' : 'password';
        button.textContent = show ? 'Hide' : 'Show';
        button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    }
    // The button only appears when this script can handle it.
    button.hidden = false;
    button.addEventListener('click', () => { showPassword(input.type === 'password'); input.focus(); });
    return showPassword;
}

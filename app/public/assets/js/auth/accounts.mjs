import {connectPasswordToggle} from './password-toggle.mjs';

const $ = id => document.getElementById(id);
const rows = [...document.querySelectorAll('[data-account]')];

// Search and filters
const search = $('account-search');
const roleFilter = $('account-role-filter');
const statusFilter = $('account-status-filter');
const count = $('account-count');
const fullCount = count.textContent;

function applyFilters() {
    const query = search.value.trim().toLowerCase();
    let shown = 0;
    for (const row of rows) {
        const {account, role, status} = row.dataset;
        row.hidden = !account.toLowerCase().includes(query)
            || (roleFilter.value !== '' && role !== roleFilter.value)
            || (statusFilter.value !== '' && status !== statusFilter.value);
        if (!row.hidden) shown++;
    }
    const filtered = query || roleFilter.value || statusFilter.value;
    count.textContent = filtered ? `Showing ${shown} of ${rows.length} accounts` : fullCount;
    $('account-empty').hidden = shown > 0 || rows.length === 0;
    document.querySelector('.account-table').hidden = shown === 0;
}
search.addEventListener('input', applyFilters);
roleFilter.addEventListener('change', applyFilters);
statusFilter.addEventListener('change', applyFilters);
$('account-filter-reset').addEventListener('click', () => {
    search.value = roleFilter.value = statusFilter.value = '';
    applyFilters();
    search.focus();
});
$('account-filters').hidden = false;
applyFilters();

function generatePassword(length = 16) {
    // Leaves out characters that are easy to misread, such as 0/O and 1/l.
    const letters = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    const limit = 256 - 256 % letters.length;
    let password = '';
    while (password.length < length) {
        for (const value of crypto.getRandomValues(new Uint8Array(length))) {
            if (value < limit && password.length < length) password += letters[value % letters.length];
        }
    }
    return password;
}

function connectDialog(dialog) {
    const form = dialog.querySelector('form');
    const submit = form.querySelector('[type="submit"]');
    const submitLabel = submit.textContent;
    const roles = [...form.querySelectorAll('[name="role"]')];
    const workspaces = [...form.querySelectorAll('[name="workspaces[]"]')];
    const statuses = [...form.querySelectorAll('[name="status"]')];
    const password = form.querySelector('[name="password"]');
    const showPassword = connectPasswordToggle(password, form.querySelector('[data-password-toggle]'));
    const copy = form.querySelector('[data-password-copy]');
    const passwordStatus = form.querySelector('[data-password-status]');
    let chosen = [];

    const selectedRole = () => roles.find(role => role.checked)?.value;
    function checkWorkspaces() {
        const missing = selectedRole() !== 'admin' && !workspaces.some(workspace => workspace.checked);
        workspaces[0].setCustomValidity(missing ? 'Choose at least one workspace.' : '');
    }
    // Admins always have both workspaces; the earlier choice returns when another role is selected.
    function showWorkspaces() {
        const admin = selectedRole() === 'admin';
        for (const workspace of workspaces) {
            workspace.checked = admin || chosen.includes(workspace.value);
            workspace.disabled = admin;
        }
        checkWorkspaces();
    }
    function limitOwnAccount(own) {
        // An Admin keeps their own role and status, even when a rejected change is shown again.
        if (own) for (const option of [...roles, ...statuses]) option.checked = ['admin', 'active'].includes(option.value);
        for (const option of [...roles, ...statuses]) option.disabled = own && !option.checked;
        form.querySelector('[data-own-account]').hidden = !own;
    }
    function clearPassword() {
        password.value = '';
        passwordStatus.textContent = '';
        copy.hidden = true;
        showPassword(false);
    }
    function readForm() {
        chosen = workspaces.filter(workspace => workspace.checked).map(workspace => workspace.value);
        limitOwnAccount(dialog.hasAttribute('data-own'));
        showWorkspaces();
    }
    function fill({role, access, status, own}) {
        for (const option of roles) { option.disabled = false; option.checked = option.value === role; }
        for (const option of statuses) { option.disabled = false; option.checked = option.value === status; }
        for (const workspace of workspaces) workspace.checked = access.includes(workspace.value);
        dialog.toggleAttribute('data-own', own);
        dialog.querySelector('.is-error')?.remove();
        clearPassword();
        readForm();
    }

    for (const role of roles) role.addEventListener('change', showWorkspaces);
    for (const workspace of workspaces) workspace.addEventListener('change', () => {
        chosen = workspaces.filter(option => option.checked).map(option => option.value);
        checkWorkspaces();
    });
    form.querySelector('.account-password-tools').hidden = false;
    form.querySelector('[data-password-generate]').addEventListener('click', () => {
        password.value = generatePassword();
        showPassword(true);
        copy.hidden = !navigator.clipboard;
        passwordStatus.textContent = 'New password ready.';
    });
    password.addEventListener('input', () => { passwordStatus.textContent = ''; copy.hidden = true; });
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(password.value);
            passwordStatus.textContent = 'Copied.';
        } catch {
            password.select();
            passwordStatus.textContent = 'Press Ctrl+C to copy.';
        }
    });
    for (const close of form.querySelectorAll('[data-account-close]')) close.addEventListener('click', event => {
        event.preventDefault();
        dialog.close();
    });
    dialog.addEventListener('close', clearPassword);
    form.addEventListener('submit', () => {
        showPassword(false);
        submit.disabled = true;
        submit.textContent = 'Saving…';
    });
    // Back and Forward can restore the page exactly as it was left.
    window.addEventListener('pageshow', () => { submit.disabled = false; submit.textContent = submitLabel; });

    readForm();
    // The server leaves the dialog open after an error. Reopen it as a modal.
    if (dialog.open) {
        dialog.removeAttribute('open');
        dialog.showModal();
        if (location.search) history.replaceState(history.state, '', location.pathname);
        (form.querySelector('[aria-invalid="true"]') ?? password).focus();
    }
    return {fill, form};
}

const createDialog = $('account-create');
const editDialog = $('account-edit');
const create = connectDialog(createDialog);
const edit = connectDialog(editDialog);
const plainClick = event => event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

document.querySelector('[data-account-create]').addEventListener('click', event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    createDialog.showModal();
    create.form.elements.username.focus();
});
for (const link of document.querySelectorAll('[data-account-edit]')) link.addEventListener('click', event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    const row = link.closest('[data-account]');
    edit.form.elements.username.value = row.dataset.account;
    $('edit-username').textContent = row.dataset.account;
    edit.fill({
        role: row.dataset.role, status: row.dataset.status,
        access: row.dataset.workspaces.split(' '), own: row.hasAttribute('data-own'),
    });
    editDialog.showModal();
    editDialog.scrollTop = 0;
});

// Guide
const guide = $('account-guide');
document.querySelector('[data-open-guide]').addEventListener('click', event => {
    event.preventDefault();
    guide.open = true;
    guide.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    guide.querySelector('summary').focus({preventScroll: true});
});

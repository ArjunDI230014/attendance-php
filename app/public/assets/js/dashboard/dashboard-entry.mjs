import {initializeDashboard} from './app.mjs';
const state = JSON.parse(document.getElementById('dashboard-state').textContent);
globalThis.SummitNextDashboardCleanup?.();
globalThis.SummitNextDashboardCleanup = initializeDashboard(state);

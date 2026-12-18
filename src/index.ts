/* ModernUI entrypoint: orchestrates initialization and window compatibility hooks. */

import {
  initSplitComponents,
  restoreAccordionState,
  initAccordionComponents,
  initTabComponents,
  applyAsideStateForCurrentTab,
  initButtonComponents,
  setupToolButtons,
  setupDropdowns,
  createButtonsForExtensions,
} from './components';
import { setupGenerateObservers, setupControlDynamicObservers } from './observers';
import { setUserColors } from './color-hue';
import { showContributors } from './contributors';
import { initServerInfo } from './server-info';
import { state } from './state';
import { setupLogger, largeErrorOverlay } from './logger';
import { loadAllTemplates } from './templates';
import { loadAllPortals, loadRetryPortals } from './portals';
import { removeStyleAssets } from './styles';
import { uiuxOptionSettings } from './options';
import { setupAnimationEventListeners, trackAsideFocus, switchMobile, applyAutoHide } from './layout';
import { applyTweaks } from './tweaks';
import { functionWaitForFlag } from './utils';
import { initHotkeys } from './hotkeys';
import { bindVideoButtons } from './video';

const htmlPath = '/html';
const rootTemplate = 'template-app-root';
const tabId = '#tab_sdnext_uiux_core';

function loadSchedulerWhenVisible(): void {
  const host = document.getElementById('scheduler-grid');
  if (!host) return;
  let loading = false;
  const observer = new IntersectionObserver((entries) => {
    if (loading || !entries.some((entry) => entry.isIntersecting)) return;
    loading = true;
    observer.disconnect();
    const currentUrl = new URL(import.meta.url);
    const schedulerUrl = new URL('./scheduler.mjs', currentUrl);
    schedulerUrl.search = currentUrl.search;
    import(schedulerUrl.href)
      .then(({ initScheduler }) => initScheduler())
      .catch((err: unknown) => error('loadScheduler', err));
  });
  observer.observe(host);
}

function loadChatWhenVisible(): void {
  const host = document.getElementById('chat-session-toggle');
  const nav = document.getElementById('chat_nav');
  if (!host || !nav) return;
  let loading = false;
  const observer = new IntersectionObserver((entries) => {
    if (loading || !nav.classList.contains('active') || !entries.some((entry) => entry.isIntersecting)) return;
    loading = true;
    observer.disconnect();
    const currentUrl = new URL(import.meta.url);
    const chatUrl = new URL('./chat.mjs', currentUrl);
    chatUrl.search = currentUrl.search;
    import(chatUrl.href)
      .then(({ initChat }) => initChat())
      .catch((err: unknown) => error('loadChat', err));
  });
  observer.observe(host);
}

// Window compatibility hooks
window.getUICurrentTabContent = () => gradioApp().querySelector('.xtabs-item:not(.hidden) > .split');
window.getSettingsTabs = () => gradioApp().querySelectorAll('#layout-settings .tabitem');

window.waitForUiReady = functionWaitForFlag(() => state.uiFlagInitialized);
const waitForUiPortal = functionWaitForFlag(() => state.uiFlagPortalInitialized);

async function mainUiUx(): Promise<void> {
  let theme = 'modern';
  if (window.opts.theme_type) theme = (window.opts.theme_type as string).toLowerCase();
  if (theme.startsWith('standard')) return;
  try {
    const t0 = performance.now();
    log('initModernUi');
    await removeStyleAssets();
    await setupLogger();
    await loadAllTemplates(htmlPath, rootTemplate, tabId);
    createButtonsForExtensions();
    setupAnimationEventListeners();
    initSplitComponents();
    await loadAllPortals();
    initTabComponents();
    initButtonComponents();
    setupToolButtons();
    setupDropdowns();
    initAccordionComponents();

    const t1 = performance.now();
    await waitForUiPortal();
    const t2 = performance.now();
    log('waitForUiPortal', Math.round(t2 - t1));

    setupGenerateObservers();
    setupControlDynamicObservers();
    uiuxOptionSettings();
    setUserColors();
    showContributors();
    switchMobile();
    restoreAccordionState();
    applyAsideStateForCurrentTab();
    trackAsideFocus();
    applyAutoHide();
    applyTweaks();
    initServerInfo();
    initHotkeys();
    bindVideoButtons();
    loadSchedulerWhenVisible();
    loadChatWhenVisible();

    loadRetryPortals(); // some elements may be late so retrying

    state.uiFlagInitialized = true;
    const t3 = performance.now();
    log('mainUiUx', { total: Math.round(t3 - t0), load: Math.round(t1 - t0), portal: Math.round(t2 - t1), post: Math.round(t3 - t2) });
    timer('waitForUiPortal:total', t3 - t0);
    timer('waitForUiPortal:load', t1 - t0);
    timer('waitForUiPortal:portal', t2 - t1);
    timer('waitForUiPortal:post', t3 - t2);
  } catch (err) {
    const msg = 'An error occurred during ModernUI initialization';
    try {
      error(msg, err);
    } catch {
      console.error(msg, err);
    }
    largeErrorOverlay(msg, err as Error);
  }
}

onUiReady(mainUiUx);

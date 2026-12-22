// End-to-end checks against the built, portable file opened from file://.
// Usage: npm run build && npm run e2e   (needs the `playwright` package and Chromium)
const { chromium } = require('playwright');
const path = require('path');

const FILE = 'file://' + path.resolve(__dirname, '../dist/MediatorOS.html');
const HOST = 'file://' + path.resolve(__dirname, 'iframe-host.html');
const MON14 = '2027-01-11T14:00:00.000Z';
const TUE14 = '2027-01-12T14:00:00.000Z';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  -> ' + detail}`);
};

async function open(browser, hash, viewport = { width: 1440, height: 900 }, extra = {}) {
  const context = await browser.newContext({ viewport, ...extra });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) requests.push(r.url()); });
  await page.goto(FILE + '#' + hash);
  await page.waitForSelector('#root > *');
  return { context, page, errors, requests };
}
const settle = (page) => page.waitForTimeout(90);
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(80); };
const text = (page, sel = 'body') => page.locator(sel).innerText();
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function recordSupport(page, scope, amount, context = 'first') {
  await page.locator(`${scope} [data-issue="i5"] button`).click(); await new Promise((r) => setTimeout(r, 90));
  const dlg = page.locator('dialog[open]');
  await dlg.locator('.seg label', { hasText: 'Agreed' }).click(); await new Promise((r) => setTimeout(r, 90));
  await dlg.locator('#issue-amount').fill(String(amount));
  if (context === 'first') await dlg.locator('#issue-wording').fill(`Jamie will pay Alex £${amount} a month in child maintenance, by standing order on the 1st.`);
  return dlg;
}

async function mainJourney(browser) {
  const { page, errors, context } = await open(browser, '/');
  // Landing
  check('landing: hero headline and owner sentence', (await text(page)).includes('The system behind 150+ divorces a month. Now yours.') && (await text(page)).includes('Built by mediators who handle 150+ divorce cases every month.'));
  check('landing: card starts at 4 of 6 agreed, £650 vs £500, open question', /4 of 6 agreed/.test(await text(page, '.case-card')) && /£650 vs £500/.test(await text(page, '.case-card')) && /Open question/.test(await text(page, '.case-card')));
  await page.getByRole('button', { name: 'Walk through a case' }).first().click(); await new Promise((r) => setTimeout(r, 90));
  check('tour: opens as a dialog', await page.locator('dialog[open]').isVisible());
  await page.getByRole('button', { name: 'Next' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.getByRole('button', { name: 'Back', exact: true }).click(); await new Promise((r) => setTimeout(r, 90));
  check('tour: back returns to step 1', /step 1 of 6/i.test(await text(page, 'dialog[open]')));
  await page.keyboard.press('Escape');
  check('tour: Escape closes it', (await page.locator('dialog[open]').count()) === 0);
  await page.getByRole('button', { name: /03\s+Session/ }).click(); await new Promise((r) => setTimeout(r, 90));
  check('landing: stage buttons change the preview', /session in case #1042/i.test(await text(page, '.sample-preview')));
  await page.locator('.sample-preview a').click(); await new Promise((r) => setTimeout(r, 90));
  check('landing: stage link opens the same stage in the app', page.url().endsWith('#/case/1042/session'));
  await go(page, '/');
  await page.getByRole('link', { name: /Open case #1042/ }).click(); await new Promise((r) => setTimeout(r, 90));
  check('landing → case #1042', page.url().endsWith('#/case/1042') && (await text(page, 'h1')).includes('Alex Morgan & Jamie Reed'));
  check('app: demo strip visible', (await text(page, '.demo-strip')).includes('Interactive demo · Fictional data only'));

  // Availability and booking
  await page.getByRole('link', { name: 'Availability', exact: true }).click(); await new Promise((r) => setTimeout(r, 90));
  check('availability: two real shared times', (await page.locator('[data-testid="common-list"] li').count()) === 2);
  await page.locator('[data-testid="common-list"] li').first().getByRole('button', { name: 'Book' }).click(); await new Promise((r) => setTimeout(r, 90));
  const invites = await text(page, 'dialog[open]');
  check('booking: separate invitations in each time zone, preview only', invites.includes('To Alex Morgan') && invites.includes('To Jamie Reed') && invites.includes('14:00') && invites.includes('15:00') && invites.includes('not sent'));
  await page.getByRole('button', { name: 'Confirm time' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('booking: confirmed', (await text(page, '[data-testid="booked"]')).includes('Mon 11 Jan, 14:00'));
  await go(page, '/app');
  check('today: new session listed once', ((await text(page)).match(/Alex Morgan & Jamie Reed/g) || []).length >= 1 && (await page.locator('a.row-link[href*="/case/1042/session"]').count()) === 1);
  await go(page, '/app/calendar');
  check('calendar: one session for #1042', (await page.locator('[data-testid="cal-session"]', { hasText: '#1042' }).count()) === 1);
  await go(page, '/case/1042/availability');
  await page.locator('[data-testid="common-list"] li', { hasText: 'Tue 12 Jan' }).getByRole('button', { name: 'Move here' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.getByRole('button', { name: 'Move session' }).click(); await new Promise((r) => setTimeout(r, 90));
  await go(page, '/app/calendar');
  const cal = page.locator('[data-testid="cal-session"]', { hasText: '#1042' });
  check('reschedule: still one session, on the new day', (await cal.count()) === 1 && (await text(page, '.cal-day:nth-child(2)')).includes('#1042'));
  await go(page, '/app');
  check('today: moved session no longer listed today', (await page.locator('a.row-link[href*="/case/1042/session"]').count()) === 0);
  await go(page, '/portal/a');
  const tzA = await text(page);
  await go(page, '/portal/b');
  check('portals: each person sees the session in their own time zone', tzA.includes('Tue 12 Jan, 14:00') && (await text(page)).includes('Tue 12 Jan, 15:00') && !(await text(page)).includes('14:00'));
  await go(page, '/');
  check('landing: preview reflects the booking', await (async () => { await page.getByRole('button', { name: /02\s+Schedule/ }).click(); return (await text(page, '.sample-preview')).includes('Session booked: Tue 12 Jan, 14:00'); })());

  // Session room
  await go(page, '/case/1042/session');
  check('session: no-connection notice', (await text(page, '[data-testid="no-connection"]')).includes('No call is connected') && (await text(page, '[data-testid="no-connection"]')).includes('nothing is recorded or transcribed'));
  await page.getByRole('button', { name: 'Open the room' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('session: both start in the waiting area', (await page.locator('[data-testid="tiles"] [data-party]').count()) === 0 && ((await text(page, '[data-testid="people"]')).match(/In the waiting area/g) || []).length === 2);
  await page.locator('[data-testid="people"] [data-party="a"]').getByRole('button', { name: 'Admit to joint room' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('[data-testid="people"] [data-party="b"]').getByRole('button', { name: 'Admit to joint room' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('session: both visible in the joint room', (await page.locator('[data-testid="tiles"] [data-party]').count()) === 2);
  await page.locator('[data-testid="people"] [data-party="a"]').getByRole('button', { name: 'Speak separately' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('session: separate conversation hides the other person', (await page.locator('[data-testid="tiles"] [data-party="a"]').count()) === 1 && (await page.locator('[data-testid="tiles"] [data-party="b"]').count()) === 0 && (await text(page, '[data-testid="people"] [data-party="b"]')).includes('Sees nobody'));
  await page.getByRole('button', { name: 'Go back to the joint room' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('[data-testid="people"] [data-party="a"]').getByRole('button', { name: 'Return to joint room' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('session: back together', (await page.locator('[data-testid="tiles"] [data-party]').count()) === 2);

  // Record £575 by hand
  await page.locator('.agenda-panel [data-issue="i5"] button').click(); await new Promise((r) => setTimeout(r, 90));
  check('arrangement: amount field starts empty and no figure is suggested', (await page.locator('#issue-amount').inputValue()) === '' && (await page.locator('#issue-wording').inputValue()) === '' && !(await text(page)).includes('575'));
  await page.keyboard.press('Escape');
  let dlg = await recordSupport(page, '.agenda-panel', 575);
  await dlg.getByRole('button', { name: 'Save arrangement' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('arrangement: cannot be agreed without explicit confirmation', (await dlg.locator('[role="alert"]').innerText()).includes('both people confirmed'));
  await dlg.locator('input[name="confirmed"]').check();
  await dlg.getByRole('button', { name: 'Save arrangement' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('arrangement: £575 recorded as agreed', (await text(page, '.agenda-panel [data-issue="i5"]')).includes('Agreed · £575'));
  check('case header: 5 of 6 agreed', (await text(page, '.case-head')).includes('5 of 6 agreed'));
  await page.getByRole('button', { name: 'End session' }).click(); await new Promise((r) => setTimeout(r, 90));
  await go(page, '/');
  check('landing: hero card updated after app changes', (await text(page, '.case-card')).includes('5 of 6 agreed') && (await text(page, '.case-card')).includes('Agreed · £575'));

  // Draft, review, share
  await go(page, '/case/1042/agreement');
  await page.locator('[data-testid="generate"]').click(); await new Promise((r) => setTimeout(r, 150)); const loaderShown = await page.locator('.brand-loader .mark-anim').count(); check('brand: drafting shows the symbol loader', loaderShown === 1); await new Promise((r) => setTimeout(r, 1100));
  const draft = await text(page, '.grid-agree');
  check('draft: simulated AI label', (await text(page, '[data-testid="ai-label"]')) === 'Simulated AI · For mediator review');
  check('draft: five confirmed clauses, each with a source', (await page.locator('.grid-agree .doc-clauses > li').count()) === 5 && (await page.locator('.grid-agree .doc-source').count()) === 5 && draft.includes('£575'));
  check('draft: open topic listed separately, not in the text', (await text(page, '[data-testid="missing"]')).includes('Holiday priority') && !(await text(page, '.grid-agree .doc')).includes('Holiday priority'));
  check('draft: holiday/weekend conflict flagged', (await text(page, '[data-testid="flags"]')).includes('Weekends and holidays can overlap'));
  check('draft: no claim of legal force', (await text(page, '.grid-agree .doc')).includes('Not signed, not a court order'));
  check('review: sharing locked before the check', (await page.locator('[data-testid="share"]').count()) === 0 && (await page.locator('[data-testid="mark-reviewed"]').isDisabled()));
  await go(page, '/portal/a');
  check('portal A: nothing visible before sharing', (await text(page)).includes('Nothing shared yet') && !(await text(page)).includes('£575'));
  await go(page, '/case/1042/agreement');
  for (const box of await page.locator('.review input[type="checkbox"]').all()) await box.check();
  await page.locator('[data-testid="mark-reviewed"]').click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('[data-testid="share"]').click(); await new Promise((r) => setTimeout(r, 90));
  check('share: confirmation says nothing is sent', (await text(page, 'dialog[open]')).includes('nothing is sent'));
  await page.locator('[data-testid="share-confirm"]').click(); await new Promise((r) => setTimeout(r, 90));
  check('share: two separate pending confirmations', ((await text(page, '[data-testid="accepts"]')).match(/Not confirmed yet/g) || []).length === 2);

  // Portals
  const leak = { a: ['jamie.reed@example.org', '07700 900358', 'Text first', 'rather not do handovers', '£500', 'I can manage', 'Weekends should stay fixed'], b: ['alex.morgan@example.com', '07700 900142', 'Personal email only', 'left off the school email list', '£650', 'would cover half', 'Holiday weeks should come first'] };
  for (const id of ['a', 'b']) {
    await go(page, `/portal/${id}`);
    const body = await text(page);
    const html = await page.content().then((h) => h.slice(h.indexOf('<div id="root">'), h.lastIndexOf('<script')));
    check(`portal ${id.toUpperCase()}: shows practice brand and the shared draft`, body.includes('Harbour Family Mediation') && (await text(page, '[data-testid="portal-draft"]')).includes('£575'));
    const found = leak[id].filter((s) => body.includes(s) || html.includes(s));
    check(`portal ${id.toUpperCase()}: no private data of the other person in the rendered DOM`, found.length === 0, found.join(' | '));
    check(`portal ${id.toUpperCase()}: own private answer still visible to its owner`, body.includes(id === 'a' ? 'left off the school email list' : 'rather not do handovers'));
    check(`portal ${id.toUpperCase()}: no calendar grid, no source labels`, (await page.locator('.avail, .doc-source').count()) === 0);
    await page.locator('[data-testid="portal-accept"]').click(); await new Promise((r) => setTimeout(r, 90));
    check(`portal ${id.toUpperCase()}: confirmation recorded`, await page.locator('[data-testid="portal-confirmed"]').isVisible());
  }
  await go(page, '/case/1042/agreement');
  check('mediator: both confirmations shown separately', ((await text(page, '[data-testid="accepts"]')).match(/Confirmed/g) || []).length === 2 && !(await text(page, '[data-testid="accepts"]')).includes('Not confirmed yet'));

  // Change the amount → invalidation
  dlg = await recordSupport(page, '[data-testid="recorded"]', 590, 'change');
  check('change: wording follows the typed figure', (await dlg.locator('#issue-wording').inputValue()).includes('£590'));
  check('change: confirmation tick is cleared and must be given again', !(await dlg.locator('input[name="confirmed"]').isChecked()));
  await dlg.locator('input[name="confirmed"]').check();
  await dlg.getByRole('button', { name: 'Save arrangement' }).click(); await new Promise((r) => setTimeout(r, 90));
  const inv = await text(page, '[data-testid="invalidated"]');
  check('change: version withdrawn, check and confirmations cleared', inv.includes('Version 1 no longer applies') && inv.includes('confirmations were withdrawn'));
  check('change: version list shows it withdrawn', (await text(page, '[data-testid="versions"]')).includes('Withdrawn'));
  await page.locator('[data-testid="versions"] button').first().click(); await new Promise((r) => setTimeout(r, 90));
  check('versions: preview dialog shows the old text', (await text(page, 'dialog[open]')).includes('£575'));
  await page.keyboard.press('Escape');
  await go(page, '/portal/a');
  check('portal A: earlier confirmation no longer counts, old draft hidden', (await page.locator('[data-testid="portal-updating"]').isVisible()) && !(await text(page)).includes('£575') && (await page.locator('[data-testid="portal-confirmed"]').count()) === 0);
  await go(page, '/case/1042/agreement');
  await page.locator('[data-testid="generate"]').click(); await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => setTimeout(r, 1100));
  check('change: new draft is version 2 with the new figure and needs a fresh check', (await text(page, '.version-line')).includes('Version 2') && (await text(page, '.grid-agree .doc')).includes('£590') && (await page.locator('[data-testid="mark-reviewed"]').isDisabled()));
  await go(page, '/portal/b');
  check('portal B: unchecked version 2 is not visible', !(await text(page)).includes('£590'));

  // State survives a reload when sessionStorage is available
  await page.reload();
  await go(page, '/case/1042/agreement');
  check('state: survives reload via sessionStorage', (await text(page, '.case-head')).includes('5 of 6 agreed'));

  // Reset
  await page.getByRole('button', { name: 'Reset demo' }).first().click(); await new Promise((r) => setTimeout(r, 90));
  check('reset: asks for confirmation', (await text(page, 'dialog[open]')).includes('Reset the demo?'));
  await page.locator('dialog[open]').getByRole('button', { name: 'Reset demo' }).click(); await new Promise((r) => setTimeout(r, 90));
  await go(page, '/case/1042/agreement');
  check('reset: back to 4 of 6 and no draft', (await text(page, '.case-head')).includes('4 of 6 agreed') && (await page.locator('[data-testid="versions"]').count()) === 0);
  await go(page, '/app/calendar');
  check('reset: booking removed', (await page.locator('[data-testid="cal-session"]', { hasText: '#1042' }).count()) === 0);
  check('main journey: no console errors', errors.length === 0, errors.join(' | '));
  await context.close();
}

async function polish(browser) {
  const { page, errors, context } = await open(browser, '/');
  await page.locator('.lang-switch').click(); await new Promise((r) => setTimeout(r, 90));
  const body = await text(page);
  check('polish: language switch opens #/pl with Polish headline and owner sentence', page.url().endsWith('#/pl') && body.includes('System, który stoi za 150+ rozwodami miesięcznie.') && body.includes('Teraz Twój.') && body.includes('ponad 150 spraw rozwodowych miesięcznie'));
  check('polish: page language is announced as Polish', (await page.evaluate(() => document.documentElement.lang + '|' + document.querySelector('.landing').lang)) === 'pl|pl');
  check('polish: live card is translated and still follows the demo state', /Uzgodniono 4 z 6/.test(await text(page, '.case-card')) && (await text(page, '.case-card')).includes('Alimenty miesięczne') && (await text(page, '.case-card')).includes('£650 vs £500') && (await text(page, '.case-card')).includes('Otwarte pytanie'));
  check('polish: founder, pricing and FAQ are in Polish', body.includes('Kamil Jura jest mediatorem i prawnikiem') && body.includes('Uczyłeś się mediować.') && body.includes('Podział majątku i finanse') && body.includes('Do czego nie służy') && body.includes('Płacisz za sprawy, które otwierasz.') && body.includes('Czy spotkania są nagrywane albo transkrybowane?') && body.includes('Demo jest po angielsku'));
  const english = ['Walk through a case', 'Try the live demo', 'How it works', 'Pricing', 'Session agenda', 'Practice name', 'per month'].filter((w) => body.includes(w));
  check('polish: no English interface strings left on the page', english.length === 0, english.join(', '));
  await page.getByRole('button', { name: /03\s+Spotkanie/ }).click(); await new Promise((r) => setTimeout(r, 90));
  check('polish: stage preview works', /spotkanie w sprawie #1042/i.test(await text(page, '.sample-preview')) && (await text(page, '.sample-preview')).includes('Nic nie jest nagrywane'));
  await page.locator('#calc-cases').fill('20');
  check('polish: calculator recommends in Polish', (await text(page, '.calc-summary')).includes('Najtaniej wychodzi plan Practice: €299 miesięcznie'));
  await page.getByRole('button', { name: 'Przejdź przez sprawę' }).first().click(); await new Promise((r) => setTimeout(r, 90));
  check('polish: tour is translated', /krok 1 z 6/i.test(await text(page, 'dialog[open]')) && (await text(page, 'dialog[open]')).includes('Dwa stanowiska obok siebie'));
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Wypróbuj demo' }).first().click(); await new Promise((r) => setTimeout(r, 90));
  check('polish: demo opens (in English)', page.url().endsWith('#/app') && (await text(page, 'h1')) === 'Good morning');
  await page.getByRole('link', { name: 'Back to site' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('polish: “Back to site” returns to the Polish page', page.url().endsWith('#/pl'));
  await page.locator('.lang-switch').click(); await new Promise((r) => setTimeout(r, 90));
  check('polish: switch back to English', page.url().endsWith('#/') && (await text(page)).includes('The system behind 150+ divorces a month.') && (await page.evaluate(() => document.documentElement.lang)) === 'en-GB');
  check('polish: no console errors', errors.length === 0, errors.join(' | '));
  await context.close();
}

async function edgeCases(browser) {
  const { page, errors, context } = await open(browser, '/case/1042/availability');
  // No shared time
  await page.locator('.avail-controls .seg label', { hasText: 'Alex' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator(`[data-slot="${MON14}"]`).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator(`[data-slot="${TUE14}"]`).click(); await new Promise((r) => setTimeout(r, 90));
  check('no shared time: empty state shown', (await text(page)).includes('No shared time this week') && (await page.locator('[data-testid="common-list"]').count()) === 0);
  await page.getByRole('button', { name: 'Ask both for more times' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('no shared time: separate requests in preview', (await page.locator('dialog[open] .invite').count()) === 2);
  await page.keyboard.press('Escape');
  await go(page, '/app');
  check('no shared time: surfaces under Needs your decision', (await text(page)).includes('No shared time this week'));
  await go(page, '/case/1042/availability');
  await page.locator('#av-zone').selectOption('Europe/Madrid');
  check('time zones: grid relabels to Madrid', (await text(page, '.avail tbody tr:first-child th')).trim() === '10:00');
  await page.locator('.avail-controls .seg label', { hasText: 'You' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator(`[data-slot="${MON14}"]`).click(); await new Promise((r) => setTimeout(r, 90));
  check('mediator availability: toggling yours changes the grid', (await page.locator(`[data-slot="${MON14}"]`).getAttribute('aria-pressed')) === 'false');

  // Refusal
  await go(page, '/case/1045');
  check('attempts: 2 of 4 used at the start', (await text(page, '[data-testid="party-b"]')).includes('2 of 4'));
  await page.locator('[data-testid="party-b"]').getByRole('button', { name: 'Preview next invitation' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.getByRole('button', { name: 'Record attempt (demo)' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('attempts: third attempt recorded in the timeline', (await text(page, '[data-testid="party-b"]')).includes('3 of 4') && (await text(page, '[data-testid="timeline"]')).includes('Contact attempt 3 of 4'));
  check('consent: wording keeps participation apart from sharing', (await text(page, '[data-testid="party-b"]')).includes('It is not permission to share or publish'));
  await page.locator('[data-testid="party-b"]').getByRole('button', { name: 'Record refusal' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('refusal: invitations halted with a banner', (await text(page, '[data-testid="halt-banner"]')).includes('Automatic invitations are stopped') && (await text(page, '[data-testid="halt-banner"]')).includes('Marcus declined'));
  check('refusal: no further invitation can be prepared for either person', (await page.locator('[data-testid="party-a"]').getByRole('button', { name: 'Preview next invitation' }).isDisabled()) && (await page.locator('[data-testid="party-b"]').getByRole('button', { name: 'Preview next invitation' }).isDisabled()));
  await go(page, '/case/1045/availability');
  check('refusal: booking blocked', (await text(page)).includes('Booking is not available'));
  await go(page, '/app');
  check('refusal: appears under Needs your decision', (await text(page)).includes('Marcus declined to take part'));

  // Safety, limit setting, pause and stop
  await go(page, '/case/1047');
  check('safety: seeded assessment halts invitations', (await text(page, '[data-testid="halt-banner"]')).includes('safety assessment is needed') && (await page.locator('[data-testid="party-b"]').getByRole('button', { name: 'Preview next invitation' }).isDisabled()));
  await go(page, '/app/settings');
  await page.getByRole('button', { name: 'Fewer attempts' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.getByRole('button', { name: 'Fewer attempts' }).click(); await new Promise((r) => setTimeout(r, 90));
  await go(page, '/case/1044');
  check('settings: attempt limit is configurable', (await text(page, '[data-testid="party-a"]')).includes('0 of 2'));
  await page.getByRole('button', { name: 'Put on hold' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('dialog[open]').getByRole('button', { name: 'Confirm' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('pause: case on hold, session cancelled', (await text(page, '.case-head')).includes('On hold') && (await text(page)).includes('Not booked'));
  await page.getByRole('button', { name: 'Resume case' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.getByRole('button', { name: 'Stop mediation' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('dialog[open]').getByRole('button', { name: 'Confirm' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('stop: case stopped', (await text(page, '.case-head')).includes('Stopped'));

  // Brand
  await go(page, '/app/branding');
  await page.getByLabel('Practice name').fill('Northgate Mediation');
  await page.getByLabel('Initials').fill('NM');
  await page.getByRole('button', { name: 'Use colour #7A3E5C' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.getByLabel('Example portal address').fill('clients.northgate.example');
  const brandPage = await text(page);
  check('brand: invitation, portal preview and document update at once', (brandPage.match(/Northgate Mediation/g) || []).length >= 4 && brandPage.includes('clients.northgate.example'));
  await go(page, '/portal/b');
  const head = await page.locator('.portal-head').evaluate((el) => getComputedStyle(el).backgroundColor);
  check('brand: portal carries the new name and colour', (await text(page, '.portal-head')).includes('Northgate Mediation') && head === 'rgb(122, 62, 92)');
  await go(page, '/app');
  const side = await page.locator('.sidebar').evaluate((el) => getComputedStyle(el).backgroundColor);
  check('brand: mediator workspace colours stay fixed', side === 'rgb(18, 62, 52)');
  await go(page, '/');
  check('brand: landing white-label preview uses the same state', (await text(page, '#white-label')).includes('Northgate Mediation'));

  // Cases list
  await go(page, '/app/cases');
  check('cases: eight varied cases', (await page.locator('[data-testid="case-list"] a').count()) === 8);
  await page.locator('#case-search').fill('nair');
  check('cases: search narrows the list', (await page.locator('[data-testid="case-list"] a').count()) === 1);
  await page.locator('#case-search').fill('zzzz');
  check('cases: empty result state', (await text(page)).includes('No cases match'));
  await page.getByRole('button', { name: 'Clear search and filters' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('#case-status').selectOption('closed');
  check('cases: status filter', (await page.locator('[data-testid="case-list"] a').count()) === 1 && (await text(page, '[data-testid="case-list"]')).includes('Eleanor Hughes'));
  await page.locator('#case-status').selectOption('all');
  await page.locator('#case-sort').selectOption('name');
  check('cases: sort by name', (await page.locator('[data-testid="case-list"] a').first().innerText()).includes('Alex Morgan'));

  // New case
  await page.getByRole('link', { name: 'New case' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.getByRole('button', { name: 'Open case' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('new case: empty form is rejected with messages', (await page.locator('.field-msg').count()) >= 4 && page.url().endsWith('/app/cases/new'));
  await page.locator('[name="a-name"]').fill('Nadia Farouk');
  await page.locator('[name="a-email"]').fill('nadia.farouk@example.com');
  await page.locator('[name="b-name"]').fill('Nadia Farouk');
  await page.locator('[name="b-email"]').fill('nadia.farouk@example.com');
  await page.getByRole('button', { name: 'Open case' }).click(); await new Promise((r) => setTimeout(r, 90));
  const msgs = await text(page, '.new-case');
  check('new case: the two people must be separate', msgs.includes('two different people') && msgs.includes('own email address'));
  await page.locator('[name="b-name"]').fill('Owen Price');
  await page.locator('[name="b-email"]').fill('owen.price@example.com');
  await page.locator('[name="b-tz"]').selectOption('Europe/Dublin');
  await page.getByRole('button', { name: 'Open case' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('new case: opens as #1048 with consent pending', page.url().endsWith('#/case/1048') && (await text(page, 'h1')).includes('Nadia Farouk & Owen Price') && ((await text(page)).match(/Awaiting reply/g) || []).length === 2);
  await go(page, '/app/cases');
  check('new case: list and counters updated', (await page.locator('[data-testid="case-list"] a').count()) === 9 && (await text(page, '[data-testid="case-counts"]')).startsWith('9 cases'));
  await go(page, '/case/1048/preparation');
  await page.getByRole('button', { name: 'Add the first topic' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('#new-topic').fill('Summer holidays');
  await page.locator('dialog[open]').getByRole('button', { name: 'Add topic' }).click(); await new Promise((r) => setTimeout(r, 90));
  check('new case: topics can be added', (await text(page, '[data-testid="topics"]')).includes('Summer holidays'));

  // Billing
  await go(page, '/case/1042/fees');
  await page.getByRole('button', { name: '60 / 40' }).click(); await new Promise((r) => setTimeout(r, 90));
  await page.locator('[data-testid="shares"] [data-party="a"]').getByRole('button', { name: 'Mark as requested' }).click(); await new Promise((r) => setTimeout(r, 90));
  const shares = await text(page, '[data-testid="shares"]');
  check('billing: custom split with separate statuses', shares.includes('£288') && shares.includes('£192') && shares.includes('Requested') && shares.includes('Not requested'));
  await go(page, '/portal/b');
  check('billing: portal shows only that person’s share', (await text(page)).includes('£192') && !(await text(page)).includes('£288'));
  check('edge cases: no console errors', errors.length === 0, errors.join(' | '));
  await context.close();
}

const ROUTES = ['/', '/pl', '/app', '/app/cases', '/app/cases/new', '/app/calendar', '/app/branding', '/app/billing', '/app/settings', '/app/more',
  '/case/1042', '/case/1042/preparation', '/case/1042/availability', '/case/1042/session', '/case/1042/agreement', '/case/1042/fees',
  '/case/1031/agreement', '/case/1047', '/portal/a', '/portal/b?case=1031'];

async function viewports(browser) {
  for (const width of [360, 390, 768, 1440]) {
    const { page, errors, context } = await open(browser, '/', { width, height: width < 700 ? 780 : 900 });
    const bad = [];
    let small = [];
    for (const r of ROUTES) {
      await go(page, r);
      if (r === '/case/1042/session') await page.getByRole('button', { name: 'Open the room' }).click();
      const o = await overflow(page);
      if (o > 0) bad.push(`${r} (+${o}px)`);
      if (width <= 390) {
        small = small.concat(await page.evaluate((route) => [...document.querySelectorAll('button, a.btn, .bottom-nav a, .tabs a, .strip-btn, select, input:not([type=checkbox]):not([type=radio])')]
          .filter((el) => el.offsetParent !== null).map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.height < 43.5).map(({ el, r }) => `${route}: "${(el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 24)}" ${Math.round(r.height)}px`), r));
      }
    }
    check(`${width}px: no horizontal scrolling on ${ROUTES.length} screens`, bad.length === 0, bad.join(', '));
    check(`${width}px: no console errors`, errors.length === 0, errors.join(' | '));
    if (width <= 390) check(`${width}px: controls are at least 44px tall`, small.length === 0, [...new Set(small)].slice(0, 8).join(' ; '));
    if (width === 390) {
      await go(page, '/app');
      check('mobile: bottom navigation Today, Cases, Calendar, More', (await text(page, '.bottom-nav')).replace(/\s+/g, ' ').trim() === 'Today Cases Calendar More' && !(await page.locator('.sidebar').isVisible()));
      await page.locator('.bottom-nav a', { hasText: 'More' }).click(); await new Promise((r) => setTimeout(r, 90));
      check('mobile: More lists the secondary screens', (await text(page, 'main')).includes('Branding') && (await text(page, 'main')).includes('Billing'));
      await go(page, '/case/1042/session');
      check('mobile: agenda panel is replaced by a toggle', !(await page.locator('.agenda-panel').isVisible()));
      await page.getByRole('button', { name: /Agenda ·/ }).click(); await new Promise((r) => setTimeout(r, 90));
      const sheet = await page.locator('dialog[open]').boundingBox();
      check('mobile: agenda slides up as a bottom sheet', sheet && Math.abs(sheet.y + sheet.height - 780) < 2 && sheet.width === 390);
      await page.locator('dialog[open] [data-issue="i6"] button').click(); await new Promise((r) => setTimeout(r, 90));
      check('mobile: outcome can be recorded from the sheet', (await text(page, 'dialog[open]')).includes('Holiday priority') && await page.locator('#issue-wording').isVisible());
      await page.keyboard.press('Escape');
      // Simulated on-screen keyboard: the visible area shrinks while a field has focus.
      await go(page, '/app/cases/new');
      await page.setViewportSize({ width: 390, height: 420 });
      await page.locator('[name="b-email"]').click();
      await page.waitForTimeout(100);
      const box = await page.locator('[name="b-email"]').boundingBox();
      check('mobile keyboard (simulated): tab bar gets out of the way and the field stays in view', !(await page.locator('.bottom-nav').isVisible()) && box.y >= 0 && box.y + box.height <= 420 && (await overflow(page)) <= 0);
      await page.setViewportSize({ width: 390, height: 780 });
      await page.locator('h1').click(); await new Promise((r) => setTimeout(r, 90));
      check('mobile keyboard (simulated): tab bar returns afterwards', await page.locator('.bottom-nav').isVisible());
    }
    if (width === 1440) {
      await go(page, '/app');
      check('desktop: sidebar navigation, no bottom bar', (await page.locator('.sidebar').isVisible()) && !(await page.locator('.bottom-nav').isVisible()));
      await go(page, '/case/1042');
      const cols = await page.locator('.grid-2').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      check('desktop: case detail in two columns', cols === 2);
    }
    await context.close();
  }
}

async function visual(browser) {
  const expectStage = { 1440: '42px', 694: '20px', 390: '20px' };
  for (const width of [1440, 694, 390]) {
    const { page, context } = await open(browser, '/', { width, height: 900 });
    const s = await page.evaluate(() => {
      const cs = (sel) => getComputedStyle(document.querySelector(sel));
      const stage = document.querySelector('.hero .case-stage');
      const card = stage.querySelector('.case-card');
      const paths = [...stage.querySelectorAll('svg.wave-background path')];
      const sr = stage.getBoundingClientRect(), cr = card.getBoundingClientRect(), hero = document.querySelector('.hero');
      const copy = hero.children[0].getBoundingClientRect();
      return {
        bodyBg: cs('body').backgroundColor, bodyFont: cs('body').fontFamily, bodySize: cs('body').fontSize,
        stageBg: cs('.hero .case-stage').backgroundColor, stageRadius: cs('.hero .case-stage').borderRadius, padTop: cs('.hero .case-stage').paddingTop,
        padSide: (cr.left - sr.left) / sr.width, firstIsSvg: stage.firstElementChild.matches('svg.wave-background'), svgAttrs: [stage.firstElementChild.getAttribute('viewBox'), stage.firstElementChild.getAttribute('preserveAspectRatio')].join('|'),
        paths: paths.length, d0: paths[0].getAttribute('d'), d33: paths[33].getAttribute('d'),
        strokes: new Set(paths.map((p) => [p.getAttribute('stroke'), p.getAttribute('stroke-width'), p.getAttribute('opacity'), p.getAttribute('fill')].join('|'))).size, stroke0: [paths[0].getAttribute('stroke'), paths[0].getAttribute('stroke-width'), paths[0].getAttribute('opacity')].join('|'),
        groupOpacity: getComputedStyle(stage.firstElementChild).opacity,
        cardRadius: cs('.case-card').borderRadius, cardPad: cs('.case-card').paddingTop, cardShadow: cs('.case-card').boxShadow,
        h1: [cs('.marketing-title').fontFamily, cs('.marketing-title').fontWeight, cs('.marketing-title').fontSize].join('|'), em: cs('.marketing-title em').color,
        h2: cs('.sample .section-title').fontFamily, sampleBg: cs('.sample').backgroundColor, sampleRadius: cs('.sample').borderRadius, eyebrow: cs('.sample .eyebrow').color,
        stepBtn: [cs('.sample-steps .btn').backgroundColor, cs('.sample-steps .btn').borderRadius, cs('.sample-steps .btn').color].join('|'),
        steps: [...document.querySelectorAll('.sample-steps .btn')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()),
        stepsClipped: [...document.querySelectorAll('.sample-steps .btn')].some((b) => b.scrollWidth > b.clientWidth + 1),
        cols: getComputedStyle(hero).gridTemplateColumns.split(' ').map(parseFloat), copyTop: copy.top, cardTop: sr.top, containerMax: cs('.hero').maxWidth,
        pill: [cs('.case-card .pill-agreed').backgroundColor, cs('.case-card .pill-agreed').color, cs('.case-card .pill-agreed').borderTopLeftRadius].join('|'),
        progress: [cs('.case-card .progress').height, document.querySelector('.case-card .progress span').getBoundingClientRect().width / document.querySelector('.case-card .progress').getBoundingClientRect().width].join('|'),
        primary: [cs('.hero-cta .btn-primary').backgroundColor, cs('.hero-cta .btn-primary').color, cs('.hero-cta .btn-primary').borderRadius].join('|'),
      };
    });
    const wide = width > 850;
    check(`visual ${width}: cream page, Arial 15px body`, s.bodyBg === 'rgb(250, 249, 243)' && s.bodyFont.startsWith('Arial') && s.bodySize === '15px');
    check(`visual ${width}: sage frame, radius 28px, padding ${expectStage[width]} / ${wide ? '6%' : '4%'}`, s.stageBg === 'rgb(223, 235, 221)' && s.stageRadius === '28px' && s.padTop === expectStage[width] && Math.abs(s.padSide - (wide ? 0.06 : 0.04)) < 0.002, JSON.stringify([s.stageBg, s.stageRadius, s.padTop, s.padSide]));
    check(`visual ${width}: wave is first child with 34 paths, exact geometry, 1 unit stroke, 0.53 opacity each, none on the group`, s.firstIsSvg && s.svgAttrs === '0 0 500 500|none' && s.paths === 34 && s.d0 === 'M-10 220 Q210 -220 510 160 M-10 560 Q280 620 510 150' && s.d33 === 'M-10 517 Q210 143 510 -38 M-10 362 Q280 257 510 447' && s.strokes === 1 && s.stroke0 === '#81AB89|1|0.53' && s.groupOpacity === '1', JSON.stringify([s.d0, s.d33, s.stroke0]));
    check(`visual ${width}: white card, radius 18px, padding ${wide ? 24 : 18}px, soft shadow`, s.cardRadius === '18px' && s.cardPad === (wide ? '24px' : '18px') && s.cardShadow.includes('18px 36px'));
    check(`visual ${width}: Georgia headings, green emphasis`, s.h1.startsWith('Georgia') && s.h1.includes('|400|') && s.em === 'rgb(64, 122, 86)' && s.h2.startsWith('Georgia'), s.h1);
    check(`visual ${width}: four-step section (forest, 20px radius, lime buttons, labels intact)`, s.sampleBg === 'rgb(18, 62, 52)' && s.sampleRadius === '20px' && s.eyebrow === 'rgb(215, 245, 156)' && s.stepBtn === 'rgb(215, 245, 156)|10px|rgb(21, 62, 53)' && s.steps.join(',') === '01 Preparation,02 Schedule,03 Session,04 Agreement' && !s.stepsClipped, JSON.stringify(s.steps));
    check(`visual ${width}: status pill fully rounded, 6px progress at 4/6, 10px dark buttons`, s.pill.startsWith('rgb(228, 244, 231)|rgb(36, 100, 68)|999') && s.progress.startsWith('6px|0.66') && s.primary === 'rgb(21, 62, 53)|rgb(255, 255, 255)|10px', JSON.stringify([s.pill, s.progress, s.primary]));
    if (wide) check(`visual ${width}: hero columns 1fr / 1.07fr inside a 1280px container`, s.cols.length === 2 && Math.abs(s.cols[1] / s.cols[0] - 1.07) < 0.01 && s.containerMax === '1280px', JSON.stringify(s.cols));
    else check(`visual ${width}: hero stacks, message first then card`, s.cols.length === 1 && s.copyTop < s.cardTop);
    await page.screenshot({ path: path.resolve(__dirname, 'shots', `initial-${width}.png`) });
    await context.close();
  }
}

async function accessibility(browser) {
  const { page, errors, context } = await open(browser, '/app');
  await page.keyboard.press('Tab');
  check('keyboard: first Tab reaches a visible skip link', await page.evaluate(() => document.activeElement.classList.contains('skip-link') && document.activeElement.getBoundingClientRect().top >= 0));
  await go(page, '/case/1042/availability');
  await page.locator(`[data-slot="${MON14}"]`).focus();
  const outline = await page.evaluate(() => { const el = document.activeElement; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' })); return getComputedStyle(el).outlineStyle; });
  await page.keyboard.press('Space');
  check('keyboard: grid cells toggle with Space', (await page.locator(`[data-slot="${MON14}"]`).getAttribute('aria-pressed')) === 'false', outline);
  await page.keyboard.press('Enter');
  await go(page, '/case/1042/preparation');
  const trigger = page.locator('[data-issue="i5"]').getByRole('button', { name: 'Change status or wording' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  check('dialog: opens modally with focus inside', await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d && d.matches(':modal') && d.contains(document.activeElement) && d.hasAttribute('aria-labelledby'); }));
  await page.keyboard.press('Escape');
  check('dialog: Escape closes and focus returns to the trigger', (await page.locator('dialog[open]').count()) === 0 && await trigger.evaluate((el) => el === document.activeElement));
  const sem = await page.evaluate(() => ({ main: document.querySelectorAll('main').length, h1: document.querySelectorAll('h1').length, nav: document.querySelectorAll('nav[aria-label]').length, lang: document.documentElement.lang, unlabelled: [...document.querySelectorAll('input, select, textarea')].filter((el) => !el.labels?.length && !el.getAttribute('aria-label')).length }));
  check('semantics: one main, one h1, labelled navs and fields, lang set', sem.main === 1 && sem.h1 === 1 && sem.nav >= 2 && sem.lang === 'en-GB' && sem.unlabelled === 0, JSON.stringify(sem));
  await context.close();
  const reduced = await open(browser, '/', undefined, { reducedMotion: 'reduce' });
  const rm = await reduced.page.evaluate(() => [getComputedStyle(document.documentElement).scrollBehavior, getComputedStyle(document.querySelector('.btn')).transitionDuration]);
  check('reduced motion: smooth scrolling and transitions are off', rm[0] === 'auto' && parseFloat(rm[1]) === 0, rm.join('|'));
  check('accessibility run: no console errors', errors.length + reduced.errors.length === 0);
  await reduced.context.close();
}

async function deadButtons(browser) {
  const { page, context } = await open(browser, '/');
  await page.evaluate(() => { window.print = () => { document.body.dataset.printed = '1'; }; });
  const dead = [];
  let clicked = 0;
  for (const r of ROUTES) {
    const prep = async () => {
      await page.evaluate(() => { try { sessionStorage.clear(); } catch (e) {} });
      await page.reload();
      await page.evaluate(() => { window.print = () => { document.body.dataset.printed = String(Date.now()); }; });
      await go(page, r);
      if (r === '/case/1042/session') await page.getByRole('button', { name: 'Open the room' }).click();
    };
    await prep();
    const count = await page.locator('button:visible:enabled').count();
    for (let i = 0; i < count; i++) {
      if (i > 0) await prep();
      const b = page.locator('button:visible:enabled').nth(i);
      const label = ((await b.innerText()) || (await b.getAttribute('aria-label')) || '').replace(/\s+/g, ' ').trim();
      const snap = () => page.evaluate(() => [...document.body.outerHTML].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) + '|' + location.hash + '|' + document.querySelectorAll('dialog[open]').length + '|' + (document.body.dataset.printed || '') + '|' + [...document.querySelectorAll('[aria-pressed],[aria-current],input')].map((e) => (e.getAttribute('aria-pressed') || '') + (e.getAttribute('aria-current') || '') + (e.checked ? 1 : 0) + (e.value || '')).join(',') + '|' + Math.round(window.scrollY));
      const before = await snap();
      const already = (await b.getAttribute('aria-pressed')) === 'true' && !(await b.evaluate((el) => el.classList.contains('slot')));
      await b.click();
      await page.waitForTimeout(r === '/' ? 450 : 60);
      clicked += 1;
      if (!already && (await snap()) === before) dead.push(`${r}: "${label}"`);
    }
    const hrefs = await page.locator('a:visible').evaluateAll((as) => as.map((a) => a.getAttribute('href') || '').filter((h) => !/^#\/(app|case|portal)?/.test(h) && h !== '#main'));
    if (hrefs.length) dead.push(`${r}: links ${hrefs.join(',')}`);
  }
  check(`dead controls: each of ${clicked} enabled buttons across ${ROUTES.length} screens does something; every link is an in-app route`, dead.length === 0, dead.join(' ; '));
  await context.close();
}

async function offlineAndEmbed(browser) {
  const off = await open(browser, '/', undefined, { offline: true });
  await off.context.route(/^https?:/, (r) => r.abort());
  const founder = await off.page.evaluate(() => ({ text: document.querySelector('#founder').innerText, imgs: [...document.querySelectorAll('#founder img')].map((i) => i.src.startsWith('data:image/jpeg') && i.complete && i.naturalWidth > 0) }));
  check('founder: Kamil Jura and Nowy Etap section with embedded photos that load offline', founder.text.includes('Kamil Jura') && founder.text.includes('Nowy Etap') && founder.text.includes('150+') && founder.imgs.length === 2 && founder.imgs.every(Boolean), JSON.stringify(founder.imgs));
  const brand = await off.page.evaluate(() => ({ splash: !!document.querySelector('#splash svg rect'), icon: (document.querySelector('link[rel=icon]')?.href || '').startsWith('data:image/svg+xml'), logo: document.querySelectorAll('.land-nav .logo svg.mark rect').length }));
  check('brand: loading screen, favicon and tile logo are embedded', brand.splash && brand.icon && brand.logo === 1, JSON.stringify(brand));
  for (const r of ROUTES) await go(off.page, r);
  check('offline: runs from file:// with the network off', (await text(off.page)).includes('Demo preview') && off.errors.length === 0, off.errors.join('|'));
  check('offline: no network requests at runtime', off.requests.length === 0, off.requests.join(','));
  const html = require('fs').readFileSync(path.resolve(__dirname, '../dist/MediatorOS.html'), 'utf8');
  check('portable file: JS and CSS inlined, no external references', !/<script[^>]+src=|<link[^>]+href="(?!data:)|@import|url\(\s*["']?https?:/.test(html));
  check('portable file: no parent/top access, no media, analytics or network APIs', !/window\.(parent|top)\b|getUserMedia|RTCPeerConnection|MediaRecorder|sendBeacon|gtag\(|XMLHttpRequest\(|\bfetch\(/.test(html.replace(/[A-Za-z]+\.fetch\(/g, '')), (html.match(/window\.(parent|top)\b|getUserMedia|RTCPeerConnection|MediaRecorder|sendBeacon|gtag\(|XMLHttpRequest\(|\bfetch\(/g) || []).join(','));
  await off.context.close();

  const context = await browser.newContext({ viewport: { width: 1200, height: 950 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(HOST);
  const frame = page.frameLocator('#demo');
  await frame.locator('.demo-strip').waitFor();
  check('iframe: app renders in a sandbox without same-origin access', (await frame.locator('h1').innerText()) === 'Good morning');
  check('iframe embed: no marketing navigation', (await frame.locator('a', { hasText: 'Back to site' }).count()) === 0 && (await frame.locator('.land-nav').count()) === 0);
  await frame.locator('.sidebar a', { hasText: 'Cases' }).click(); await new Promise((r) => setTimeout(r, 90));
  await frame.locator('[data-testid="case-list"] a', { hasText: 'Alex Morgan' }).click(); await new Promise((r) => setTimeout(r, 90));
  await frame.getByRole('link', { name: 'Availability', exact: true }).click(); await new Promise((r) => setTimeout(r, 90));
  await frame.locator('[data-testid="common-list"] li').first().getByRole('button', { name: 'Book' }).click(); await new Promise((r) => setTimeout(r, 90));
  await frame.getByRole('button', { name: 'Confirm time' }).click(); await new Promise((r) => setTimeout(r, 90));
  await frame.locator('.sidebar a', { hasText: 'Today' }).click(); await new Promise((r) => setTimeout(r, 90));
  const url = await page.frames()[1].evaluate(() => location.hash);
  check('iframe: state held in memory when storage is blocked, embed flag stays in the URL', (await frame.locator('a.row-link[href*="/case/1042/session"]').count()) === 1 && url.includes('embed=1'), url);
  await frame.locator('a.row-link[href*="/case/1042/session"]').click(); await new Promise((r) => setTimeout(r, 90));
  await page.frames()[1].evaluate(() => { location.hash = '/'; });
  await page.waitForTimeout(100);
  check('iframe embed: landing route falls back to the app', (await frame.locator('.land-nav').count()) === 0 && (await frame.locator('.demo-strip').count()) === 1);
  check('iframe: no console errors', errors.length === 0, errors.join(' | '));
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  const only = process.argv[2];
  const suites = { mainJourney, polish, edgeCases, viewports, visual, accessibility, deadButtons, offlineAndEmbed };
  for (const [name, fn] of Object.entries(suites)) {
    if (only && only !== name) continue;
    console.log(`\n== ${name}`);
    try { await fn(browser); } catch (e) { check(`${name}: completed without a script error`, false, String(e).split('\n').slice(0, 4).join(' ')); }
  }
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})();

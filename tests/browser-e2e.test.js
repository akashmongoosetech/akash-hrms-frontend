/**
 * Two-browser end-to-end test of the HRMS chat + WebRTC call module.
 *
 * Uses two isolated Chromium contexts (one per user) with fake camera/
 * microphone devices, so real getUserMedia + RTCPeerConnection negotiation
 * happens between them.
 *
 * Covers: login seeding, presence, messaging, app-wide incoming ringing
 * (receiver is NOT on the chat page), accept, real WebRTC connection state
 * == 'connected', remote audio+video track delivery, mute/camera toggles,
 * and call teardown.
 *
 * Prerequisites:
 *   1. Backend running on :5000 with the local test DB.
 *   2. Vite dev server running on :5173.
 *   3. playwright installed (it is intentionally NOT a dependency):
 *        npm i --no-save playwright && npx playwright install chromium
 *   4. Two existing Employee accounts that have messaged each other, whose
 *      ids are set as CALLER.id / RECEIVER.id below (defaults match the
 *      local seed data).
 *
 * Usage: node tests/browser-e2e.test.js
 */
const path = require('path');
const backendDir = path.join(__dirname, '..', '..', 'akash-hrms-backend');
const frontendDir = path.join(__dirname, '..');

const { chromium } = require(path.join(frontendDir, 'node_modules', 'playwright'));
const jwt = require(path.join(backendDir, 'node_modules', 'jsonwebtoken'));
const fs = require('fs');

const JWT_SECRET = fs.readFileSync(path.join(backendDir, '.env'), 'utf8').match(/^JWT_SECRET=(.*)$/m)[1].trim();

const APP = 'http://localhost:5173';
const CALLER = {
  id: '6afca0330840e89ecaa8d64b',
  name: 'Test Employee',
  peerLabel: 'Priya Verma',
  peerFirstName: 'Priya',
};
const RECEIVER = {
  id: '6afca2480e1ef45d91e027e3',
  name: 'Priya Verma',
  peerLabel: 'Test Employee',
  peerFirstName: 'Test',
};

const tokenFor = (id) => jwt.sign({ id }, JWT_SECRET, { expiresIn: '2h' });

const results = [];
let failures = 0;
const check = (name, cond, detail = '') => {
  results.push({ name, ok: !!cond });
  if (!cond) failures += 1;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const seedAuth = (ctx, user) =>
  ctx.addInitScript(
    ([token, role, userId, userName]) => {
      localStorage.setItem('token', token);
      localStorage.setItem('role', role);
      localStorage.setItem('userId', userId);
      localStorage.setItem('userName', userName);
    },
    [tokenFor(user.id), 'Employee', user.id, user.name],
  );

/** Record PeerConnection state transitions for post-failure diagnostics. */
const installPcProbe = (ctx) =>
  ctx.addInitScript(() => {
    window.__pcLog = [];
    const Orig = window.RTCPeerConnection;
    window.RTCPeerConnection = function (cfg) {
      const pc = new Orig(cfg);
      const rec = { idx: window.__pcLog.length, events: [], candidates: 0, remoteDesc: false };
      window.__pcLog.push(rec);
      const push = (e, v) => rec.events.push(`${e}${v ? '=' + v : ''}`);
      pc.addEventListener('icegatheringstatechange', () => push('gather', pc.iceGatheringState));
      pc.addEventListener('iceconnectionstatechange', () => push('ice', pc.iceConnectionState));
      pc.addEventListener('connectionstatechange', () => push('conn', pc.connectionState));
      pc.addEventListener('track', (ev) => push('track', ev.track.kind));
      pc.addEventListener('icecandidateerror', (ev) => push('iceErr', `${ev.errorCode}:${ev.url}`));
      const origAdd = pc.addIceCandidate.bind(pc);
      pc.addIceCandidate = async (c) => {
        if (c && c.candidate) rec.candidates += 1;
        return origAdd(c);
      };
      const origSR = pc.setRemoteDescription.bind(pc);
      pc.setRemoteDescription = async (d) => {
        rec.remoteDesc = true;
        return origSR(d);
      };
      return pc;
    };
    window.RTCPeerConnection.prototype = Orig.prototype;
  });

/** Poll a page-side expression until `isReady(value)` returns true. */
const poll = async (page, fn, arg, timeoutMs = 20000, intervalMs = 300, isReady = (v) => !!v) => {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await page.evaluate(fn, arg);
      if (isReady(last)) return last;
    } catch {
      // page may be mid-navigation
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return last;
};

const whenConnected = (r) => !!(r && r.statusText);

/**
 * Stricter than `whenConnected`: the remote video element must have decoded at
 * least one frame (videoWidth > 0). Right after `connected` flips the element
 * may still be warming up, so this is what the frame assertions poll for.
 */
const whenVideoFrames = (r) =>
  !!(r && r.statusText && r.remoteVideos.some((x) => x.src && x.v > 0 && x.w > 0));

/** Live remote-media report for the ActiveCall overlay on this page. */
const remoteMediaReport = () => {
  const vids = Array.from(document.querySelectorAll('video'));
  const remoteVids = vids.filter((v) => !String(v.className).includes('w-24')); // exclude self-view
  const audios = Array.from(document.querySelectorAll('audio'));
  const live = (t) => t.readyState === 'live';
  const info = (el) => {
    const s = el.srcObject;
    if (!s) return { src: false, v: 0, a: 0, w: 0, h: 0 };
    return {
      src: true,
      v: s.getVideoTracks().filter(live).length,
      a: s.getAudioTracks().filter(live).length,
      w: el.videoWidth || 0,
      h: el.videoHeight || 0,
    };
  };
  return {
    remoteVideos: remoteVids.map(info),
    audios: audios.map(info),
    statusText: (document.body.innerText.match(/Connected \(connected\)/) || [])[0] || '',
    endedText: /Call ended|Missed|Rejected|Call failed/.test(document.body.innerText),
  };
};

(async () => {
  console.log('=== HRMS two-browser E2E tests ===\n');

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-features=IsolateOrigins,site-per-process',
    ],
  });

  const ctxA = await browser.newContext({ permissions: ['camera', 'microphone'] });
  const ctxB = await browser.newContext({ permissions: ['camera', 'microphone'] });
  seedAuth(ctxA, CALLER);
  seedAuth(ctxB, RECEIVER);
  installPcProbe(ctxA);
  installPcProbe(ctxB);

  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  const consoleErrors = [];
  for (const [label, p] of [['A', pageA], ['B', pageB]]) {
    p.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(`[${label}] ${m.text()}`);
    });
    p.on('pageerror', (e) => consoleErrors.push(`[${label}] pageerror: ${e.message}`));
  }

  try {
    // ---------------------------------------------------------------------
    // 1. Load chat for both users
    // ---------------------------------------------------------------------
    console.log('-- boot --');
    await pageA.goto(`${APP}/chat`, { waitUntil: 'domcontentloaded' });
    await pageB.goto(`${APP}/chat`, { waitUntil: 'domcontentloaded' });

    const aListed = await poll(
      pageA,
      (peer) => document.body.innerText.includes(peer),
      CALLER.peerLabel,
      25000,
    );
    const bListed = await poll(
      pageB,
      (peer) => document.body.innerText.includes(peer),
      RECEIVER.peerLabel,
      25000,
    );
    check('caller chat list loads and shows the peer', !!aListed);
    check('receiver chat list loads and shows the peer', !!bListed);

    // ---------------------------------------------------------------------
    // 2. Open the conversation -> live presence in the header
    // ---------------------------------------------------------------------
    console.log('\n-- presence --');
    await pageA.locator('aside button').filter({ hasText: CALLER.peerLabel }).first().click();
    await pageA.locator(`textarea[placeholder="Message ${CALLER.peerFirstName}..."]`).waitFor({ timeout: 15000 });
    check('conversation opens (message composer visible)', true);

    const onlineLabel = await poll(
      pageA,
      () => (document.body.innerText.match(/\bOnline\b/) || [])[0] || '',
      null,
      15000,
    );
    check('peer shows as Online in the header', !!onlineLabel, onlineLabel || 'not found');

    // ---------------------------------------------------------------------
    // 3. Messaging
    // ---------------------------------------------------------------------
    console.log('\n-- messaging --');
    const text = `browser-e2e-${Date.now()}`;
    await pageA.locator(`textarea[placeholder="Message ${CALLER.peerFirstName}..."]`).fill(text);
    await pageA.getByRole('button', { name: 'Send message' }).click();

    const bGot = await poll(pageB, (t) => document.body.innerText.includes(t), text, 20000);
    check('receiver sees the sent message', !!bGot, text);

    const aGot = await poll(pageA, (t) => document.body.innerText.includes(t), text, 15000);
    check('sender sees their own message echoed', !!aGot);

    // ---------------------------------------------------------------------
    // 4. App-wide ringing: move the receiver OFF the chat page first
    // ---------------------------------------------------------------------
    console.log('\n-- incoming ring (receiver on /dashboard) --');
    await pageB.goto(`${APP}/dashboard`, { waitUntil: 'domcontentloaded' });
    await pageB.waitForTimeout(1500);

    await pageA.getByRole('button', { name: 'Start voice call' }).click();

    const ringVisible = await poll(
      pageB,
      () => /incoming voice call/i.test(document.body.innerText),
      null,
      15000,
    );
    check('incoming call rings on a NON-chat page (app-wide)', !!ringVisible);

    const ringOnA = await poll(
      pageA,
      () => /calling|connecting/i.test(document.body.innerText),
      null,
      10000,
    );
    check('caller sees calling state', !!ringOnA);

    // Ringtone / ringback audio state (WebAudio singleton test hook).
    const ringbackOnA = await poll(
      pageA,
      () => document.body.dataset.ringtone,
      null,
      8000,
      300,
      (v) => v === 'ringback',
    );
    check('caller plays the outgoing ringback tone', ringbackOnA === 'ringback', String(ringbackOnA));

    const ringingOnB = await poll(
      pageB,
      () => document.body.dataset.ringtone,
      null,
      8000,
      300,
      (v) => v === 'ringing',
    );
    check('receiver plays the incoming ringtone', ringingOnB === 'ringing', String(ringingOnB));

    const ringCtx = await pageB.evaluate(() => document.body.dataset.ringtoneCtx);
    check(
      'receiver AudioContext is running (autoplay not blocked)',
      ringCtx === 'running',
      String(ringCtx),
    );

    // User-type badge + animation hooks on the incoming popup.
    const roleBadge = await pageB
      .locator('[data-testid="incoming-caller-role"]')
      .first()
      .textContent()
      .catch(() => null);
    check(
      'incoming popup shows the caller user-type badge',
      !!roleBadge && /employee/i.test(roleBadge),
      String(roleBadge),
    );
    const pulseClass = await pageB
      .locator('.call-ring-pulse')
      .first()
      .evaluate((el) => String(el.className))
      .catch(() => '');
    check('incoming popup avatar has the ring animation', /call-ring-pulse/.test(pulseClass), pulseClass);

    // ---------------------------------------------------------------------
    // 5. Accept -> real WebRTC connection
    // ---------------------------------------------------------------------
    console.log('\n-- accept + WebRTC connect (voice) --');
    await pageB.getByRole('button', { name: 'Accept call' }).click();

    const aConnected = await poll(pageA, remoteMediaReport, null, 40000, 300, whenConnected);
    const bConnected = await poll(pageB, remoteMediaReport, null, 40000, 300, whenConnected);

    check(
      'caller RTCPeerConnection state == connected',
      !!(aConnected && aConnected.statusText),
      aConnected ? JSON.stringify(aConnected) : 'timeout',
    );
    check(
      'receiver RTCPeerConnection state == connected',
      !!(bConnected && bConnected.statusText),
      bConnected ? JSON.stringify(bConnected) : 'timeout',
    );

    if (!(aConnected && aConnected.statusText)) {
      const dump = {
        A: await pageA.evaluate(() => window.__pcLog),
        B: await pageB.evaluate(() => window.__pcLog),
        ABody: (await pageA.evaluate(() => document.body.innerText)).match(/Calling|Connecting|Connected[^\n]*/g),
        BBody: (await pageB.evaluate(() => document.body.innerText)).match(/Calling|Connecting|Connected[^\n]*/g),
      };
      console.log('  DIAGNOSTIC:', JSON.stringify(dump, null, 2));
    }

    // Voice call: remote audio must be attached and live on both sides.
    const aAudio = aConnected && aConnected.audios.find((x) => x.src && x.a > 0);
    const bAudio = bConnected && bConnected.audios.find((x) => x.src && x.a > 0);
    check('caller receives a live remote audio track', !!aAudio, JSON.stringify(aConnected && aConnected.audios));
    check('receiver receives a live remote audio track', !!bAudio, JSON.stringify(bConnected && bConnected.audios));

    // Accepting must silence BOTH tones — no background ringing allowed.
    const silentB = await poll(
      pageB,
      () => document.body.dataset.ringtone,
      null,
      8000,
      300,
      (v) => v === '',
    );
    check('incoming ringtone stops on the receiver after accept', silentB === '', String(silentB));

    const silentA = await poll(
      pageA,
      () => document.body.dataset.ringtone,
      null,
      8000,
      300,
      (v) => v === '',
    );
    check('ringback stops on the caller after accept', silentA === '', String(silentA));

    // ---------------------------------------------------------------------
    // 6. Teardown from the caller
    // ---------------------------------------------------------------------
    console.log('\n-- end call --');
    await pageA.getByRole('button', { name: 'End call' }).click();

    const aClosed = await poll(pageA, () => !document.body.innerText.includes('Connected (connected)'), null, 10000);
    check('caller overlay closes immediately after End', !!aClosed);

    const bEnded = await poll(pageB, () => /Call ended/.test(document.body.innerText), null, 15000);
    check('receiver sees terminal "Call ended"', !!bEnded);

    await pageB.waitForTimeout(1500);

    // ---------------------------------------------------------------------
    // 7. Video call back the other way, with remote video track assertions
    // ---------------------------------------------------------------------
    console.log('\n-- video call (receiver -> caller) --');
    await pageB.goto(`${APP}/chat`, { waitUntil: 'domcontentloaded' });
    await pageB.locator('aside button').filter({ hasText: RECEIVER.peerLabel }).first().click();
    await pageB.locator(`textarea[placeholder="Message ${RECEIVER.peerFirstName}..."]`).waitFor({ timeout: 15000 });

    // Caller stays on the chat page for this round.
    await pageB.getByRole('button', { name: 'Start video call' }).click();

    const aRings = await poll(pageA, () => /incoming video call/i.test(document.body.innerText), null, 15000);
    check('caller receives the incoming video ring', !!aRings);

    await pageA.getByRole('button', { name: 'Accept call' }).click();

    const aVid = await poll(pageA, remoteMediaReport, null, 40000, 300, whenVideoFrames);
    const bVid = await poll(pageB, remoteMediaReport, null, 40000, 300, whenVideoFrames);

    check(
      'caller video call reaches connected',
      !!(aVid && aVid.statusText),
      aVid ? JSON.stringify(aVid) : 'timeout',
    );
    check(
      'receiver video call reaches connected',
      !!(bVid && bVid.statusText),
      bVid ? JSON.stringify(bVid) : 'timeout',
    );

    const aRemoteVid = aVid && aVid.remoteVideos.find((x) => x.v > 0);
    const bRemoteVid = bVid && bVid.remoteVideos.find((x) => x.v > 0);
    check(
      'caller receives a live remote VIDEO track (frames decoding)',
      !!(aRemoteVid && aRemoteVid.w > 0),
      JSON.stringify(aVid && aVid.remoteVideos),
    );
    check(
      'receiver receives a live remote VIDEO track (frames decoding)',
      !!(bRemoteVid && bRemoteVid.w > 0),
      JSON.stringify(bVid && bVid.remoteVideos),
    );

    // For video calls the audio track rides along on the <video> element;
    // a separate <audio> element is only rendered for voice-only calls.
    const aVidWithAudio = aVid && aVid.remoteVideos.find((x) => x.src && x.a > 0);
    const bVidWithAudio = bVid && bVid.remoteVideos.find((x) => x.src && x.a > 0);
    check(
      'video call carries a live remote audio track (caller)',
      !!aVidWithAudio,
      JSON.stringify(aVid && aVid.remoteVideos),
    );
    check(
      'video call carries a live remote audio track (receiver)',
      !!bVidWithAudio,
      JSON.stringify(bVid && bVid.remoteVideos),
    );

    // Duration counter should be ticking once connected (it lives in the
    // overlay's monospace timer, not anywhere else on the page).
    const dur1 = await poll(
      pageA,
      () => document.querySelector('[data-testid="call-duration"]')?.textContent || '',
      null,
      10000,
      300,
      (t) => /^\d{2}:\d{2}$/.test(t || ''),
    );
    await pageA.waitForTimeout(2600);
    const dur2 = await pageA.evaluate(
      () => document.querySelector('[data-testid="call-duration"]')?.textContent || '',
    );
    check(
      'call duration timer is running and incrementing',
      /^\d{2}:\d{2}$/.test(dur1 || '') && dur2 !== dur1,
      `${dur1} -> ${dur2}`,
    );

    // Mute / camera toggles must drive the REAL MediaStreamTrack.enabled
    // (these were hardcoded false before the rewrite).
    console.log('\n-- mute + camera toggles --');
    const localTrackState = (page) =>
      page.evaluate(() => {
        // The self-view <video> is fed the whole LOCAL MediaStream, so both
        // the camera and microphone tracks are readable from it.
        const vids = Array.from(document.querySelectorAll('video'));
        const local = vids.find((v) => String(v.className).includes('w-24'));
        const src = local && local.srcObject;
        const v = src && src.getVideoTracks()[0];
        const a = src && src.getAudioTracks()[0];
        return {
          videoEnabled: v ? v.enabled : null,
          audioEnabled: a ? a.enabled : null,
        };
      });

    const beforeToggle = await localTrackState(pageA);
    await pageA.getByRole('button', { name: 'Disable camera' }).click();
    await pageA.getByRole('button', { name: 'Mute microphone' }).click();
    await pageA.waitForTimeout(500);
    const afterToggle = await localTrackState(pageA);
    check(
      'camera toggle flips the real video track to disabled',
      beforeToggle.videoEnabled === true && afterToggle.videoEnabled === false,
      `${JSON.stringify(beforeToggle)} -> ${JSON.stringify(afterToggle)}`,
    );
    check(
      'mic toggle flips the real audio track to disabled',
      beforeToggle.audioEnabled === true && afterToggle.audioEnabled === false,
      `${JSON.stringify(beforeToggle)} -> ${JSON.stringify(afterToggle)}`,
    );
    check(
      'button labels reflect the muted/camera-off state',
      (await pageA.getByRole('button', { name: 'Enable camera' }).count()) === 1 &&
        (await pageA.getByRole('button', { name: 'Unmute microphone' }).count()) === 1,
    );

    // Toggle back so the peer keeps receiving media for the rest of the run.
    await pageA.getByRole('button', { name: 'Enable camera' }).click();
    await pageA.getByRole('button', { name: 'Unmute microphone' }).click();
    await pageA.waitForTimeout(500);
    const restored = await localTrackState(pageA);
    check(
      'toggles restore the tracks',
      restored.videoEnabled === true && restored.audioEnabled === true,
      JSON.stringify(restored),
    );

    // -----------------------------------------------------------------
    // Speaker control + switch camera (req. 6) on the live video call
    // -----------------------------------------------------------------
    console.log('\n-- speaker + switch camera --');
    const peerRoleBadge = await pageA
      .locator('[data-testid="active-peer-role"]')
      .first()
      .textContent()
      .catch(() => null);
    check(
      'active call shows the peer user-type badge',
      !!peerRoleBadge && /employee/i.test(peerRoleBadge),
      String(peerRoleBadge),
    );

    await pageA.getByRole('button', { name: 'Turn speaker off' }).click();
    await pageA.waitForTimeout(400);
    const speakerOff = await pageA.evaluate(
      () => document.querySelector('[data-testid="remote-video"]')?.muted ?? null,
    );
    check('speaker off mutes the remote media element', speakerOff === true, String(speakerOff));

    await pageA.getByRole('button', { name: 'Turn speaker on' }).click();
    await pageA.waitForTimeout(400);
    const speakerOn = await pageA.evaluate(
      () => document.querySelector('[data-testid="remote-video"]')?.muted ?? null,
    );
    check('speaker on unmutes the remote media element', speakerOn === false, String(speakerOn));

    // Switch camera: supported or not, it must never break a live call.
    const switchBtn = pageA.getByRole('button', { name: 'Switch camera' });
    const hadSwitch = (await switchBtn.count()) > 0;
    if (hadSwitch) await switchBtn.first().click();
    await pageA.waitForTimeout(2500);
    const afterSwitch = await poll(pageA, remoteMediaReport, null, 15000, 300, whenConnected);
    check(
      'switch camera leaves the call connected (or hides itself when unsupported)',
      !!(afterSwitch && afterSwitch.statusText) || !hadSwitch,
      JSON.stringify({ hadSwitch, report: afterSwitch && afterSwitch.statusText }),
    );

    // ---------------------------------------------------------------------
    // 8. Reject path
    // ---------------------------------------------------------------------
    console.log('\n-- reject --');
    await pageB.getByRole('button', { name: 'End call' }).click();

    // Each side keeps a terminal overlay open; dismiss it before the next
    // call (the call buttons are intentionally disabled while any non-idle
    // call state is on screen).
    const aEnded = await poll(pageA, () => /Call ended/.test(document.body.innerText), null, 15000);
    check('caller sees "Call ended" when the peer hangs up', !!aEnded);
    await pageA.getByRole('button', { name: 'Close', exact: true }).first().click();
    await pageA.waitForTimeout(800);

    await pageA.getByRole('button', { name: 'Start voice call' }).click();
    const bRing2 = await poll(pageB, () => /incoming voice call/i.test(document.body.innerText), null, 15000);
    check('second incoming ring works', !!bRing2);
    await pageB.getByRole('button', { name: 'Reject call' }).click();

    const aAfterReject = await poll(
      pageA,
      () => /Rejected|Call ended|Call failed|Busy/i.test(document.body.innerText),
      null,
      15000,
    );
    check('caller sees a terminal state after reject', !!aAfterReject);
    await pageA.waitForTimeout(800);

    // Dismiss any lingering overlay so the page is clean.
    const closeBtn = pageA.getByRole('button', { name: 'Close', exact: true });
    if (await closeBtn.count()) await closeBtn.first().click().catch(() => {});

    // ---------------------------------------------------------------------
    // 9. Cancel: caller hangs up while the receiver is still ringing
    // ---------------------------------------------------------------------
    console.log('\n-- cancel (caller hangs up while ringing) --');
    await pageA.waitForTimeout(800);

    await pageA.getByRole('button', { name: 'Start video call' }).click();
    const bRingCancel = await poll(
      pageB,
      () => document.querySelector('[data-testid="incoming-call-popup"]') !== null,
      null,
      15000,
    );
    check('receiver gets an incoming popup for the cancellable call', !!bRingCancel);

    const ringBeforeCancel = await pageB.evaluate(() => document.body.dataset.ringtone);
    check('receiver is ringing before the cancel', ringBeforeCancel === 'ringing', String(ringBeforeCancel));

    await pageA.getByRole('button', { name: 'End call' }).click();

    const bPopupGone = await poll(
      pageB,
      () => document.querySelector('[data-testid="incoming-call-popup"]') === null,
      null,
      10000,
    );
    check('cancel closes the receiver popup immediately', !!bPopupGone);

    const bSilentAfterCancel = await poll(
      pageB,
      () => document.body.dataset.ringtone,
      null,
      8000,
      300,
      (v) => v === '',
    );
    check('receiver ringtone stops on cancel', bSilentAfterCancel === '', String(bSilentAfterCancel));

    const aIdleAfterCancel = await poll(
      pageA,
      () =>
        document.querySelector('[data-testid="active-call-overlay"]') === null &&
        document.body.dataset.ringtone === '',
      null,
      8000,
    );
    check('caller returns to idle with no lingering ringback', !!aIdleAfterCancel);

    // ---------------------------------------------------------------------
    // 10. Multi-tab: two receiver tabs, one answers
    // ---------------------------------------------------------------------
    console.log('\n-- multi-tab receiver --');
    const pageB2 = await ctxB.newPage();
    pageB2.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(`[B2] ${m.text()}`);
    });
    pageB2.on('pageerror', (e) => consoleErrors.push(`[B2] pageerror: ${e.message}`));
    await pageB2.goto(`${APP}/dashboard`, { waitUntil: 'domcontentloaded' });
    await pageB2.waitForTimeout(1500);

    await pageA.getByRole('button', { name: 'Start voice call' }).click();

    const b1Ring = await poll(
      pageB,
      () => document.querySelector('[data-testid="incoming-call-popup"]') !== null,
      null,
      15000,
    );
    const b2Ring = await poll(
      pageB2,
      () => document.querySelector('[data-testid="incoming-call-popup"]') !== null,
      null,
      15000,
    );
    check('both receiver tabs ring for the same call', !!(b1Ring && b2Ring), JSON.stringify({ b1Ring, b2Ring }));

    await pageB.getByRole('button', { name: 'Accept call' }).click();

    const b2Closed = await poll(
      pageB2,
      () => document.querySelector('[data-testid="incoming-call-popup"]') === null,
      null,
      15000,
    );
    check('second tab closes its popup when the first tab answers', !!b2Closed);

    const b2Failed = await pageB2.evaluate(() => /Call failed/i.test(document.body.innerText));
    check('second tab shows no bogus failure overlay', !b2Failed, String(b2Failed));

    await poll(pageA, remoteMediaReport, null, 40000, 300, whenConnected);
    await pageA.getByRole('button', { name: 'End call' }).click();
    await poll(
      pageA,
      () => document.querySelector('[data-testid="active-call-overlay"]') === null,
      null,
      10000,
    );

    const b1Ended = await poll(pageB, () => /Call ended/.test(document.body.innerText), null, 15000);
    check('answering tab sees the call end', !!b1Ended);
    const b1Close = pageB.getByRole('button', { name: 'Close', exact: true });
    if (await b1Close.count()) await b1Close.first().click().catch(() => {});
    await pageB.waitForTimeout(800);
    await pageB2.close();

    // ---------------------------------------------------------------------
    // 11. Missed call: nobody answers until the server timeout
    // ---------------------------------------------------------------------
    console.log('\n-- missed timeout --');
    await pageA.waitForTimeout(500);
    await pageA.getByRole('button', { name: 'Start voice call' }).click();

    const bRingMissed = await poll(
      pageB,
      () => document.querySelector('[data-testid="incoming-call-popup"]') !== null,
      null,
      15000,
    );
    check('receiver rings for the unanswered call', !!bRingMissed);

    const aMissed = await poll(pageA, () => /Missed/i.test(document.body.innerText), null, 55000, 500);
    check('caller sees "Missed" after the answer timeout', !!aMissed);

    const bPopupGoneMissed = await poll(
      pageB,
      () => document.querySelector('[data-testid="incoming-call-popup"]') === null,
      null,
      10000,
    );
    check('receiver popup closes when the call becomes missed', !!bPopupGoneMissed);

    const bSilentMissed = await poll(
      pageB,
      () => document.body.dataset.ringtone,
      null,
      8000,
      300,
      (v) => v === '',
    );
    check('receiver ringtone stops after the missed timeout', bSilentMissed === '', String(bSilentMissed));

    const aCloseMissed = pageA.getByRole('button', { name: 'Close', exact: true });
    if (await aCloseMissed.count()) await aCloseMissed.first().click().catch(() => {});
    await pageA.waitForTimeout(800);

    // ---------------------------------------------------------------------
    // 12. Console error sanity
    // ---------------------------------------------------------------------
    console.log('\n-- runtime errors --');
    const realErrors = consoleErrors.filter(
      (e) =>
        !/favicon|404 \(Not Found\)|net::ERR_ABORTED|Download the React DevTools|ResizeObserver loop/i.test(e),
    );
    check('no unexpected page/console errors', realErrors.length === 0, realErrors.slice(0, 5).join(' | '));
  } catch (err) {
    check('test run completed without harness exception', false, err.message);
    console.error(err);
  } finally {
    await browser.close();
  }

  console.log(`\n=== ${results.length - failures}/${results.length} passed, ${failures} failed ===`);
  process.exit(failures ? 1 : 0);
})();

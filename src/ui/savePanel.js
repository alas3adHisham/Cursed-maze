// HTML overlay for BACKUP (show/copy/share a save code) and RESTORE (paste a code).
// A real <textarea> is used because canvas text can't be selected or pasted into on phones.
import { Save, storageIsPersistent } from '../storage/save.js';
import { encodeSave, decodeSave } from '../storage/saveCode.js';
import { Audio } from '../audio/audio.js';

const levels = (n) => `${n} LEVEL${n === 1 ? '' : 'S'} CLEARED`;

const CSS = `
.cm-save{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;
  background:rgba(5,4,12,.82);font-family:ui-monospace,Menlo,Consolas,monospace;
  -webkit-user-select:text;user-select:text;-webkit-touch-callout:default;touch-action:auto}
.cm-save .box{width:min(92vw,380px);max-height:92vh;overflow:auto;box-sizing:border-box;padding:16px;
  background:#0d0a1f;border:2px solid #a855ff;box-shadow:0 0 24px #a855ff66;color:#d8d4f0;letter-spacing:.5px}
.cm-save h2{margin:0 0 8px;font-size:18px;color:#3ff5e0;letter-spacing:3px;text-align:center}
.cm-save p{margin:6px 0;font-size:12px;line-height:1.45;color:#a9a3d0}
.cm-save textarea{width:100%;box-sizing:border-box;height:96px;margin:8px 0;padding:8px;resize:none;
  background:#05040c;color:#fff;border:1px solid #4a4570;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;word-break:break-all}
.cm-save .row{display:flex;gap:8px;margin-top:8px}
.cm-save button{flex:1;padding:11px 6px;font:bold 13px ui-monospace,Menlo,Consolas,monospace;letter-spacing:1px;
  color:#fff;background:#1a1438;border:2px solid #a855ff;cursor:pointer}
.cm-save button:active{background:#a855ff}
.cm-save button.alt{border-color:#3ff5e0}
.cm-save button.warn{border-color:#ff2a6d}
.cm-save button.dim{border-color:#4a4570;color:#a9a3d0}
.cm-save .msg{min-height:16px;font-size:12px;margin-top:8px;text-align:center}
.cm-save .ok{color:#55ff88}.cm-save .err{color:#ff5a7a}
.cm-save .tabs{display:flex;gap:6px;margin-bottom:10px}
.cm-save .tabs button{padding:8px 4px;font-size:12px}
.cm-save .tabs button.on{background:#a855ff}
`;

let styleAdded = false;

export function openSavePanel(scene, onRestored) {
  if (!styleAdded) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); styleAdded = true; }
  const kb = scene.input.keyboard;
  if (kb) { kb.enabled = false; kb.disableGlobalCapture?.(); }
  scene.input.enabled = false;

  const root = document.createElement('div');
  root.className = 'cm-save';
  root.innerHTML = `<div class="box" role="dialog" aria-label="Backup and restore">
    <h2>SAVE CODE</h2>
    <div class="tabs"><button data-tab="backup" class="on">BACKUP</button><button data-tab="restore">RESTORE</button></div>
    <div class="pane"></div>
    <div class="msg" aria-live="polite"></div>
    <div class="row"><button class="dim close">CLOSE</button></div>
    <p class="persist"></p>
  </div>`;
  document.body.appendChild(root);
  const pane = root.querySelector('.pane');
  const msg = root.querySelector('.msg');
  const say = (t, cls = 'ok') => { msg.textContent = t; msg.className = 'msg ' + cls; };

  const close = () => {
    root.remove();
    if (kb) { kb.enabled = true; kb.enableGlobalCapture?.(); }
    scene.input.enabled = true;
    Audio.play('click');
  };
  root.querySelector('.close').onclick = close;
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); e.stopPropagation(); });

  storageIsPersistent().then((p) => {
    root.querySelector('.persist').textContent = p
      ? 'THIS DEVICE KEEPS YOUR SAVE PERMANENTLY. IT IS STILL LOST IF YOU CLEAR SITE DATA OR UNINSTALL, SO KEEP A CODE.'
      : 'YOUR SAVE LIVES ONLY IN THIS BROWSER. KEEP A CODE SOMEWHERE SAFE (NOTES, EMAIL TO YOURSELF).';
  });

  const showBackup = async () => {
    pane.innerHTML = `<p>COPY THIS CODE AND KEEP IT SOMEWHERE SAFE. ON A NEW PHONE, OPEN THE GAME, GO TO SETTINGS &gt; BACKUP / RESTORE &gt; RESTORE AND PASTE IT.</p>
      <textarea readonly aria-label="Your save code"></textarea>
      <div class="row"><button class="alt copy">COPY</button>${navigator.share ? '<button class="alt share">SHARE</button>' : ''}</div>`;
    const ta = pane.querySelector('textarea');
    const code = await encodeSave(Save.data);
    ta.value = code;
    say(`${levels(Math.max(0, Save.data.unlocked - 1))}, ${Save.data.coins} COINS`, 'ok');
    pane.querySelector('.copy').onclick = async () => {
      try { await navigator.clipboard.writeText(code); say('COPIED!'); }
      catch { ta.focus(); ta.select(); say('SELECTED - USE YOUR PHONE\'S COPY', 'ok'); }
      Audio.play('click');
    };
    const sh = pane.querySelector('.share');
    if (sh) sh.onclick = () => navigator.share({ title: 'Cursed Maze save code', text: code }).catch(() => {});
  };

  const showRestore = () => {
    pane.innerHTML = `<p>PASTE A SAVE CODE BELOW. THIS REPLACES ALL PROGRESS ON THIS DEVICE.</p>
      <textarea placeholder="CMZ1...." aria-label="Paste a save code" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      <div class="row">${navigator.clipboard?.readText ? '<button class="alt paste">PASTE</button>' : ''}<button class="warn load">RESTORE</button></div>`;
    const ta = pane.querySelector('textarea');
    const paste = pane.querySelector('.paste');
    if (paste) paste.onclick = async () => { try { ta.value = await navigator.clipboard.readText(); say(''); } catch { ta.focus(); say('LONG-PRESS THE BOX AND CHOOSE PASTE', 'ok'); } };
    let armed = null;
    const loadBtn = pane.querySelector('.load');
    loadBtn.onclick = async () => {
      try {
        const data = await decodeSave(ta.value);
        if (armed !== ta.value) {
          armed = ta.value;
          loadBtn.textContent = 'TAP AGAIN TO CONFIRM';
          say(`CODE OK: ${levels(Math.max(0, (data.unlocked || 1) - 1))}, ${data.coins} COINS. CURRENT PROGRESS WILL BE REPLACED.`, 'ok');
          return;
        }
        Save.replace(data);
        Audio.play('buy');
        say('SAVE RESTORED!');
        setTimeout(() => { close(); onRestored?.(); }, 700);
      } catch (e) {
        armed = null; loadBtn.textContent = 'RESTORE';
        Audio.play('deny');
        say(e.message || 'THAT CODE DID NOT WORK', 'err');
      }
    };
    ta.addEventListener('input', () => { armed = null; loadBtn.textContent = 'RESTORE'; });
  };

  const tabs = root.querySelectorAll('.tabs button');
  tabs.forEach((t) => { t.onclick = () => { tabs.forEach((x) => x.classList.toggle('on', x === t)); say(''); (t.dataset.tab === 'backup' ? showBackup : showRestore)(); }; });
  showBackup();
  return close;
}

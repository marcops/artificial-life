import { byId, format } from './dom.js';

function fileError(message) {
  byId('fileError').textContent = message;
  byId('fileError').hidden = !message;
}

function download({ file, t }) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'artificial-life-' + t + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

const warnings = {
  storageError: 'Your browser could not save this world. Download a copy to keep your progress.',
  restoreError:
    'Could not read the previous save. Autosave is off until you load a valid file or reset the habitat.',
  saveConflict:
    'Another tab saved a different world. Autosave is off here. Download this world before reloading to open the other save.',
};

function saveStatus({ type, t, retryable }) {
  const warning = warnings[type];
  byId('saveStatus').textContent = warning ?? 'Saved in this browser at step ' + format(t) + '.';
  byId('files').classList.toggle('warning', Boolean(warning));
  byId('saveHint').hidden = Boolean(warning);
  byId('saveNow').disabled = Boolean(warning) && !retryable;
}

export function handleFileMessage(message) {
  switch (message.type) {
    case 'saved':
    case 'storageError':
    case 'restoreError':
    case 'saveConflict':
      saveStatus(message);
      break;
    case 'download':
      download(message);
      break;
    case 'loaded':
      byId('saves').close();
      break;
    case 'importError':
      fileError('Invalid or incompatible save file. Your current world is unchanged.');
      break;
  }
}

function confirmImport() {
  const file = byId('file').files[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) {
    fileError('Choose a file up to 8 MB.');
    byId('file').value = '';
    return;
  }
  byId('replace').returnValue = '';
  byId('replace').showModal();
}

async function loadFile(send) {
  const file = byId('file').files[0];
  byId('file').value = '';
  if (byId('replace').returnValue !== 'load') return;
  try {
    send('import', await file.text());
  } catch {
    fileError('Could not read the file.');
  }
}

export function bindFiles(send) {
  byId('files').onclick = () => {
    fileError('');
    byId('saves').showModal();
  };
  byId('closeSaves').onclick = () => byId('saves').close();
  byId('download').onclick = () => send('export');
  byId('saveNow').onclick = () => {
    byId('saveStatus').textContent = 'Saving…';
    send('save');
  };
  byId('upload').onclick = () => byId('file').click();
  byId('file').onchange = confirmImport;
  byId('replace').onclose = () => loadFile(send);
}

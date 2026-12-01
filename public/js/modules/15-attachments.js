/* Moody AI frontend module: 15-attachments.js
 * File selection, image processing, attachment previews, and validation hints.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
var fileInput = $('file-input');
if (fileInput) {
  fileInput.multiple = true;
}

if (menuPhotoBtn && fileInput) {
  menuPhotoBtn.addEventListener('click', function () {
    closePlusMenu();
    fileInput.accept = 'image/*';
    fileInput.click();
  });
}

if (menuFilesBtn && fileInput) {
  menuFilesBtn.addEventListener('click', function () {
    closePlusMenu();
    fileInput.removeAttribute('accept');
    fileInput.click();
  });
}

if (fileInput) {
  fileInput.addEventListener('change', async function (event) {
    var files = Array.prototype.slice.call(event.target.files || []);
    event.target.value = '';
    var totalBytes = state.attachments.reduce(function (sum, item) { return sum + (item.size || 0); }, 0);
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      if (state.attachments.length >= 10) { toast('Maksimal 10 file per pesan.', 'error'); break; }
      if (file.size > 8 * 1024 * 1024) { toast('File "' + file.name + '" melebihi batas 8 MB.', 'error'); continue; }
      if (totalBytes + file.size > 24 * 1024 * 1024) { toast('Total ukuran lampiran maksimal 24 MB.', 'error'); break; }
      try {
        var dataUrl = /^image\/(jpeg|png|webp|gif)$/i.test(file.type)
          ? await downscaleImage(file, 1280)
          : await readFileAsDataUrl(file);
        state.attachments.push({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: dataUrl,
        });
        totalBytes += file.size;
      } catch (e) {
        toast('Tidak bisa membaca file "' + file.name + '".', 'error');
      }
    }
    renderAttachments();
  });
}

function readFileAsDataUrl(file) {
  return new Promise(function (resolve, reject) {
    var reader = new FileReader();
    reader.onerror = function () { reject(new Error('Read failed')); };
    reader.onload = function () { resolve(String(reader.result || '')); };
    reader.readAsDataURL(file);
  });
}

function downscaleImage(file, maxDim) {
  return new Promise(function (resolve, reject) {
    if (!file.type || !/^image\/(jpeg|png|webp|gif)$/i.test(file.type) || file.size > 8 * 1024 * 1024) { reject(new Error('Not a supported image')); return; }
    var reader = new FileReader();
    reader.onerror = function () { reject(new Error('Read failed')); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { reject(new Error('Decode failed')); };
      img.onload = function () {
        var scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        try { resolve(canvas.toDataURL('image/jpeg', 0.82)); }
        catch (e) { resolve(reader.result); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderAttachments() {
  if (!attachmentsEl) return;
  attachmentsEl.innerHTML = '';
  attachmentsEl.classList.toggle('hidden', state.attachments.length === 0);
  attachmentsEl.classList.toggle('flex', state.attachments.length > 0);
  state.attachments.forEach(function (att, idx) {
    var chip = document.createElement('div');
    chip.className = 'attachment-chip group';
    var isImage = /^image\//i.test(att.mimeType || '') && att.dataUrl;
    if (isImage) {
      var img = document.createElement('img');
      img.src = att.dataUrl;
      img.alt = att.name || 'Image attachment';
      img.className = 'attachment-thumbnail';
      chip.appendChild(img);
    } else {
      var icon = document.createElement('span');
      icon.className = 'attachment-file-icon';
      icon.textContent = (String(att.name || 'FILE').split('.').pop() || 'FILE').slice(0, 5).toUpperCase();
      chip.appendChild(icon);
      var name = document.createElement('span');
      name.className = 'attachment-file-name';
      name.textContent = att.name || 'Attached file';
      chip.appendChild(name);
    }
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remove attachment');
    remove.className = 'attachment-remove';
    remove.textContent = '×';
    remove.addEventListener('click', function () {
      state.attachments.splice(idx, 1);
      renderAttachments();
    });
    chip.appendChild(remove);
    attachmentsEl.appendChild(chip);
  });
  updateAttachHint();
}

function updateAttachHint() {
  if (!attachHint) return;
  var hasUnsupportedImages = state.attachments.some(function (item) {
    return /^image\//i.test(item.mimeType || '') && !state.models.some(function (model) { return model.id === state.model && model.vision; });
  });
  attachHint.classList.toggle('hidden', !hasUnsupportedImages);
  if (hasUnsupportedImages) attachHint.textContent = 'Model ini tidak mencantumkan dukungan Vision; file teks dan dokumen tetap bisa dibaca.';
}


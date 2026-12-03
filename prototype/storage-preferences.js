(() => {
  if (window.boroughPrivacy) return;
  const preference = 'aia-storage-choice-v1';
  const optional = new Set(['aia-field-notes-v1', 'aia-field-notes-client']);
  const memory = new Map();
  const {getItem, setItem, removeItem} = Storage.prototype;
  let disk, choice = null;
  try {
    disk = window.localStorage;
    choice = getItem.call(disk, preference);
  } catch { /* Allow visit-only browsing. */ }

  Storage.prototype.getItem = function (key) {
    if (this === disk && optional.has(key) && (choice !== 'allow' || memory.has(key))) return memory.get(key) ?? null;
    return getItem.call(this,key);
  };
  Storage.prototype.setItem = function (key,value) {
    if (this !== disk || !optional.has(key)) return setItem.call(this,key,value);
    if (choice === 'allow') {
      try { setItem.call(this,key,value); memory.delete(key); return; } catch {}
    }
    memory.set(key,String(value));
  };
  Storage.prototype.removeItem = function (key) {
    if (this === disk) memory.delete(key);
    return removeItem.call(this,key);
  };

  function apply(next, save) {
    choice = next;
    if (disk) {
      try {
        if (save) setItem.call(disk,preference,next);
        if (next === 'allow') {
          for (const [key,value] of memory) {
            setItem.call(disk,key,value);
            memory.delete(key);
          }
        } else {
          for (const key of optional) {
            const value = getItem.call(disk,key);
            if (value !== null && !memory.has(key)) memory.set(key,value);
            removeItem.call(disk,key);
          }
          for (const key of Object.keys(disk)) {
            if (key === 'borough-notepad-remember-v1' || key.startsWith('borough-notepad-page-v1-')) removeItem.call(disk,key);
          }
        }
      } catch { /* The in-memory preference still applies. */ }
    }
    if (save && next === 'necessary') {
      try { window.indexedDB.deleteDatabase('aia-field-notes-media'); } catch {}
    }
    window.dispatchEvent(new Event('borough:privacy'));
  }
  window.boroughPrivacy = {
    choice: () => choice,
    allowed: () => choice === 'allow',
    set: on => apply(on ? 'allow' : 'necessary', true)
  };
  window.addEventListener('storage', event => {
    if (event.storageArea === disk && (event.key === preference || event.key === null)) apply(event.newValue,false);
  });
})();

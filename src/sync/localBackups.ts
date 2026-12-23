const PREFIXES = ['mybudget_auto_backup_', 'mybudget_backup_count'];

/** Retire les sauvegardes que l'app gardait dans le navigateur : elles sont maintenant sur le serveur. */
export function removeLocalBackups() {
  for (const key of Object.keys(localStorage)) {
    if (PREFIXES.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
  }
}

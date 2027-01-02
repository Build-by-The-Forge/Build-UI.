/** Device storage is per student: a shared phone mustn't show one student another's. */
export function ownedKey(base: string, owner: string): string {
  if (!/^[A-Za-z0-9-]+$/.test(owner)) throw new Error('No signed-in student.');
  return `${base}:${owner}`;
}

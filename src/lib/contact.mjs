export const cases = ['manufacturing', 'supply-chain', 'royalties'];
export const maxMessage = 3000;
export const maxName = 80;
export const maxEmail = 254;

// Single mailbox only. No display names, multiple recipients or header controls.
export function validEmail(value) {
  if (typeof value !== 'string' || value.length > maxEmail) return false;
  const [local, domain, extra] = value.split('@');
  return extra === undefined && !!domain && local.length <= 64 &&
    /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i.test(local) &&
    domain.includes('.') && domain.split('.').every(part => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part));
}

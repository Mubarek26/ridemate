import { hashAdminPassword, verifyAdminPassword } from './admin-password.util';

describe('admin password utilities', () => {
  it('hashes and verifies passwords with unique random salts', () => {
    const h1 = hashAdminPassword('SuperSecret123!');
    const h2 = hashAdminPassword('SuperSecret123!');
    expect(h1).not.toBe(h2);
    expect(verifyAdminPassword('SuperSecret123!', h1)).toBe(true);
    expect(verifyAdminPassword('SuperSecret123!', h2)).toBe(true);
    expect(verifyAdminPassword('WrongPassword', h1)).toBe(false);
    expect(verifyAdminPassword('SuperSecret123!', 'malformed')).toBe(false);
  });
});

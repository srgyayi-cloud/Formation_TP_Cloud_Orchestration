import { describe, expect, it, vi } from 'vitest';
import { createDatabase } from '../src/db.js';

describe('createDatabase', () => {
  it("journalise la perte d'une connexion inactive au lieu d'arrêter le processus", async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    const db = createDatabase('postgres://test:test@localhost:1/test');

    const coupure = () =>
      db.emit('error', new Error('terminating connection due to administrator command'));

    expect(coupure).not.toThrow();
    expect(log).toHaveBeenCalled();

    log.mockRestore();
    await db.end();
  });
});
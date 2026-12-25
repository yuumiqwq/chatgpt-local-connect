import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, rmdir, writeFile, open, stat } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { join } from 'node:path';

export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('hex');
export class PhoneStore {
  constructor(readonly dir: string) {}
  async read<T>(name: string): Promise<T | undefined> {
    try { return JSON.parse(await readFile(join(this.dir, name), 'utf8')) as T; }
    catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return; throw new Error('PHONE_STATE_CORRUPT'); }
  }
  async save(name: string, value: unknown) {
    const target = join(this.dir, name), temp = `${target}.${token()}.tmp`;
    const file = await open(temp, 'wx', 0o600);
    try { await file.writeFile(JSON.stringify(value)); await file.sync(); } finally { await file.close(); }
    await rename(temp, target);
  }
  async paused() { try { await stat(join(this.dir, 'PAUSED')); return true; } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false; throw e; } }
  // Only a host command creates the commands subdirectory. A non-recursive
  // mkdir joins that group atomically or fails if the last member just left.
  // Phone clients, previous versions and the deployer still require exclusive
  // ownership of the outer operation.lock for their entire operation.
  private async joinCommands(group: string, member: string) {
    const path = join(this.dir, 'operation.lock');
    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        await mkdir(path);
        await mkdir(group);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
      try { await mkdir(member); return; }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        // A phone owner or a group in transition. Bound the wait for publication.
        if (attempt < 9) await delay(5);
      }
    }
    throw new Error('PHONE_BUSY_OR_ABANDONED_LOCK');
  }
  async command<T>(work: () => Promise<T>): Promise<T> {
    const path = join(this.dir, 'operation.lock');
    const group = join(path, 'commands');
    const member = join(group, `${process.pid}-${token()}`);
    await this.joinCommands(group, member);
    try { return await work(); }
    finally {
      await rmdir(member);
      // rmdir is the atomic last-member check. Never recursively remove peers.
      let last = false;
      try { await rmdir(group); last = true; }
      catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== 'ENOTEMPTY' && code !== 'EEXIST' && code !== 'ENOENT') throw error;
      }
      if (last) await rmdir(path);
    }
  }
  async lock<T>(work: () => Promise<T>): Promise<T> {
    const path = join(this.dir, 'operation.lock');
    try { await mkdir(path); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw new Error('PHONE_BUSY_OR_ABANDONED_LOCK'); throw e; }
    try { await writeFile(join(path, 'pid'), String(process.pid)); return await work(); }
    finally { await rm(path, { recursive: true }); }
  }
}

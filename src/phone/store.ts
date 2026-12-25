import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, rmdir, unlink, writeFile, open, stat } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { join } from 'node:path';

export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('hex');
// Queue local writers before contending for a file lock across processes.
const pending = new Map<string, Promise<unknown>>();
export async function serialize<T>(key: string, work: () => Promise<T>): Promise<T> {
  const previous = pending.get(key) ?? Promise.resolve();
  const current = previous.then(() => work(), () => work());
  pending.set(key, current);
  try { return await current; }
  finally { if (pending.get(key) === current) pending.delete(key); }
}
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
  // Hold the cross-process gate only while editing group membership. Phone
  // clients and the deployer still take operation.lock exclusively as before.
  private async updateCommands(change: () => Promise<void>) {
    const gate = join(this.dir, 'command-membership.lock');
    await serialize(gate, async () => {
      const deadline = Date.now() + 3000;
      for (;;) {
        try { await writeFile(gate, String(process.pid), { flag: 'wx', mode: 0o600 }); break; }
        catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (code !== 'EEXIST' && !(process.platform === 'win32' && code === 'EPERM')) throw error;
          if (Date.now() >= deadline) throw new Error('PHONE_BUSY_OR_ABANDONED_LOCK');
          await delay(5 + Math.random() * 10);
        }
      }
      try { await change(); }
      finally { await unlink(gate); }
    });
  }
  async command<T>(work: () => Promise<T>): Promise<T> {
    const path = join(this.dir, 'operation.lock');
    const group = join(path, 'commands');
    const member = join(group, `${process.pid}-${token()}`);
    await this.updateCommands(async () => {
      try { await mkdir(path); await mkdir(group); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
      // Only an existing command group can be joined. Never create a group
      // under a phone operation, a deployment, or an abandoned exclusive lock.
      try { await mkdir(member); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new Error('PHONE_BUSY_OR_ABANDONED_LOCK');
        throw error;
      }
    });
    try { return await work(); }
    finally {
      await this.updateCommands(async () => {
        await rmdir(member);
        if ((await readdir(group)).length === 0) {
          await rmdir(group);
          await rmdir(path);
        }
      });
    }
  }
  async lock<T>(work: () => Promise<T>): Promise<T> {
    const path = join(this.dir, 'operation.lock');
    try { await mkdir(path); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw new Error('PHONE_BUSY_OR_ABANDONED_LOCK'); throw e; }
    try { await writeFile(join(path, 'pid'), String(process.pid)); return await work(); }
    finally { await rm(path, { recursive: true }); }
  }
}

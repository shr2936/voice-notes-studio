export interface Recording {
  id: string;
  name: string;
  createdAt: number;
  durationMs: number;
  size: number;
  peaks: number[];
  sample?: boolean;
}

export interface NewRecording {
  meta: Recording;
  audio: Blob;
}

export type Repository = ReturnType<typeof openRepository>;

const META = 'recordings';
const AUDIO = 'audio';

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    // Quota errors can surface as an abort with no preceding request error.
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/**
 * Metadata and audio live in separate stores so listing thousands of notes never
 * pulls their audio into memory. Writes touch both stores in a single transaction.
 */
export function openRepository(factory: IDBFactory, name = 'voice-notes') {
  let connection: Promise<IDBDatabase> | null = null;

  const open = () =>
    (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(META, { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
        request.result.createObjectStore(AUDIO);
      };
      request.onsuccess = () => {
        // Let a newer tab upgrade the schema instead of blocking it forever.
        request.result.onversionchange = () => {
          request.result.close();
          connection = null;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        connection = null;
        reject(request.error);
      };
    }));

  const write = async (body: (meta: IDBObjectStore, audio: IDBObjectStore) => void) => {
    const tx = (await open()).transaction([META, AUDIO], 'readwrite');
    const finished = done(tx);
    try {
      body(tx.objectStore(META), tx.objectStore(AUDIO));
    } catch (error) {
      // A synchronous throw (e.g. uncloneable value) must not commit the earlier puts.
      finished.catch(() => {});
      tx.abort();
      throw error;
    }
    await finished;
  };

  return {
    /** Newest first. */
    async list(): Promise<Recording[]> {
      const tx = (await open()).transaction(META);
      const rows = await result(tx.objectStore(META).index('createdAt').getAll());
      return (rows as Recording[]).reverse();
    },
    async audio(id: string): Promise<Blob | undefined> {
      const tx = (await open()).transaction(AUDIO);
      return result(tx.objectStore(AUDIO).get(id) as IDBRequest<Blob | undefined>);
    },
    add: (items: NewRecording[]) =>
      write((meta, audio) => {
        for (const item of items) {
          meta.put(item.meta);
          audio.put(item.audio, item.meta.id);
        }
      }),
    update: (recording: Recording) => write((meta) => void meta.put(recording)),
    remove: (id: string) =>
      write((meta, audio) => {
        meta.delete(id);
        audio.delete(id);
      }),
    async close() {
      (await connection)?.close();
      connection = null;
    },
  };
}

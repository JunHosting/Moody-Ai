/** Serialize asynchronous mutations while allowing later tasks after a failure. */
export function createSerialQueue() {
  let tail = Promise.resolve();
  return function schedule(task) {
    if (typeof task !== 'function') throw new TypeError('Queue task must be a function.');
    const operation = tail.catch(() => {}).then(task);
    tail = operation;
    return operation;
  };
}

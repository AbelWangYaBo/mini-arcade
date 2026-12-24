import { writeFile } from 'node:fs/promises';

export async function connectCdp(port = 31234) {
  const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
  const target = list.find((item) => item.type === 'page');
  if (!target) throw new Error('No Chrome page target found');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(`${message.error.message} (${message.error.code})`));
      else entry.resolve(message.result);
    } else if (message.method) {
      for (const listener of listeners.get(message.method) || []) listener(message.params);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression, options = {}) => {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: options.awaitPromise ?? true,
      returnByValue: options.returnByValue ?? true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.exception?.description ||
          result.exceptionDetails.text ||
          'Runtime.evaluate failed',
      );
    }
    return result.result?.value;
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (expression, timeoutMs = 8000, intervalMs = 100) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (await evaluate(expression)) return true;
      await wait(intervalMs);
    }
    throw new Error(`Timed out waiting for: ${expression}`);
  };
  const screenshot = async (path) => {
    const result = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path, Buffer.from(result.data, 'base64'));
  };
  const setViewport = async (width, height, options = {}) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: options.dpr ?? 1,
      mobile: options.mobile ?? false,
    });
  };
  const goto = async (url, settleMs = 800) => {
    await send('Page.navigate', { url });
    await waitFor("document.readyState === 'complete'", 12000);
    await wait(settleMs);
  };
  const mouseClick = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  const mouseDrag = async (fromX, fromY, toX, toY, steps = 8) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fromX, y: fromY, button: 'left', clickCount: 1 });
    for (let i = 1; i <= steps; i += 1) {
      await send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: fromX + ((toX - fromX) * i) / steps,
        y: fromY + ((toY - fromY) * i) / steps,
        button: 'left',
        buttons: 1,
      });
    }
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: toX, y: toY, button: 'left', clickCount: 1 });
  };
  const on = (method, listener) => {
    const list = listeners.get(method) || [];
    list.push(listener);
    listeners.set(method, list);
  };
  return {
    send,
    evaluate,
    wait,
    waitFor,
    screenshot,
    setViewport,
    goto,
    mouseClick,
    mouseDrag,
    on,
    close: () => socket.close(),
  };
}

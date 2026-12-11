export async function api(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) {
    let msg = r.statusText;
    try {
      msg = (await r.json()).detail || msg;
    } catch (e) {}
    throw new Error(msg);
  }
  return r.json();
}

export function apiJSON(method, url, body) {
  return api(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// Stream Server-Sent Events từ các endpoint AI. Gọi onText(accumulated) mỗi lần có thêm chữ.
// Trả về chuỗi đầy đủ khi xong.
export async function streamSSE(url, payload, onText) {
  let acc = "";
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      let d = r.statusText;
      try {
        d = (await r.json()).detail;
      } catch (e) {}
      onText("Lỗi: " + d);
      return acc;
    }
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop();
      for (const p of parts) {
        const line = p.trim();
        if (!line.startsWith("data:")) continue;
        const data = JSON.parse(line.slice(5).trim());
        if (data.error) {
          onText(data.error);
          return acc;
        }
        if (data.done) return acc;
        if (data.text) {
          acc += data.text;
          onText(acc);
        }
      }
    }
  } catch (e) {
    onText("Lỗi: " + e.message);
  }
  return acc;
}

export function beacon(payload) {
  try {
    navigator.sendBeacon(
      "/api/progress-beacon",
      new Blob([JSON.stringify(payload)], { type: "application/json" })
    );
  } catch (e) {}
}

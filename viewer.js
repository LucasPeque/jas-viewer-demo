console.log("viewer.js cargado correctamente");

// =============================
// Utilidades
// =============================

function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

function base64UrlToUint8Array(base64Url) {
  const base64 = base64Url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(base64Url.length + (4 - base64Url.length % 4) % 4, "=");

  const binary = atob(base64);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

// =============================
// Descifrado
// =============================

async function decryptRecord(encryptedData, base64Key) {
  const keyBytes = base64UrlToUint8Array(base64Key);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );

  const iv = Uint8Array.from(
    encryptedData.iv.match(/.{2}/g).map(b => parseInt(b, 16))
  );

  const encryptedBytes = Uint8Array.from(
    encryptedData.content.match(/.{2}/g).map(b => parseInt(b, 16))
  );

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    encryptedBytes
  );

  return JSON.parse(new TextDecoder().decode(decryptedBuffer));
}

// =============================
// Carga y renderizado
// =============================

async function loadHistory() {
  const status = document.getElementById("status");
  const container = document.getElementById("historial");

  status.textContent = "Cargando historial…";
  container.innerHTML = "";

  const decryptionKey = getQueryParam("key");

  if (!decryptionKey) {
    status.textContent = "Falta la clave de descifrado";
    return;
  }

  try {
    // 🔹 CID directo (estable para demo y venta)
    const cid =
      "QmXrDJKWAjgou6SRE3xkrovyDVVPrkuVrS1d4BNgKs2u4q";

    // 🔹 Gateway IPFS (en producción se cambia fácilmente)
    const DEFAULT_GATEWAY = "https://ipfs.io";
    const url = `${DEFAULT_GATEWAY}/ipfs/${cid}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("No se pudo descargar el historial");

    const encryptedRecord = await response.json();

    const record = await decryptRecord(encryptedRecord, decryptionKey);

    status.textContent = "Historial cargado correctamente";

    record.historial_medico.forEach(evento => {
      const div = document.createElement("div");
      div.className = "event";

      div.innerHTML = `
        <strong>${evento.fecha}</strong><br>
        <em>${evento.tipo}</em><br>
        ${evento.descripcion || ""}
      `;

      if (evento.adjuntos) {
        evento.adjuntos.forEach(adj => {
          const link = document.createElement("a");
          link.href = `${DEFAULT_GATEWAY}/ipfs/${adj.cid}`;
          link.target = "_blank";
          link.textContent = `📄 Ver ${adj.nombre}`;
          div.appendChild(document.createElement("br"));
          div.appendChild(link);
        });
      }

      container.appendChild(div);
    });
  } catch (err) {
    console.error(err);
    status.textContent = "Error cargando el historial";
    container.innerHTML = `<pre>${err.message}</pre>`;
  }
}

// =============================
// Arranque automático (QR)
// =============================

window.addEventListener("load", () => {
  if (getQueryParam("key")) {
    loadHistory();
  }
});

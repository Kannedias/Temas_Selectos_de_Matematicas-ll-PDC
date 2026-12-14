const SicalAPI = {
  async post(accion, payload = {}) {
    if (!SICAL_CONFIG.SCRIPT_URL || SICAL_CONFIG.SCRIPT_URL.includes("PEGA_AQUI")) {
      throw new Error("Falta configurar SCRIPT_URL en js/config.js");
    }

    const respuesta = await fetch(SICAL_CONFIG.SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify({ accion, ...payload })
    });

    const data = await respuesta.json();
    if (data.status !== "éxito") {
      throw new Error(data.mensaje || "Error desconocido en backend.gs");
    }
    return data;
  }
};

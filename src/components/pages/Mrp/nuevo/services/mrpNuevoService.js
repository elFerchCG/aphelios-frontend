import axios from "axios";

// ======================================================
// MRP NUEVO - SERVICIO FRONTEND
// Operación espejo del MRP actual.
// ======================================================

const apiUrl =
  process.env.NODE_ENV === "production"
    ? process.env.REACT_APP_API_URL
    : process.env.REACT_APP_API_URL_LOCAL;

const BASE_URL = `${apiUrl}/mrpNuevo`;
const BASE_URL_MRP_ACTUAL = `${apiUrl}/mrp`;
const BASE_URL_JOBS = `${apiUrl}/job`;

const getAuthHeaders = () => ({
  headers: {
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  },
});

// ======================================================
// 1. RESUMEN GENERAL
// ======================================================

export async function obtenerResumenMRP(signal) {
  const { data } = await axios.get(`${BASE_URL}/resumen`, {
    ...getAuthHeaders(),
    signal,
  });

  return data.data;
}

// ======================================================
// 2. LISTADO DE NECESIDADES
// ======================================================

export async function obtenerNecesidadesMRP(filtros = {}, signal) {
  const params = {
    pagina: filtros.pagina ?? 1,
    limite: filtros.limite ?? 25,
  };

  if (filtros.busqueda?.trim()) {
    params.busqueda = filtros.busqueda.trim();
  }

  if (filtros.proveedorId && filtros.proveedorId !== "todos") {
    params.proveedorId = filtros.proveedorId;
  }

  if (filtros.prioridad && filtros.prioridad !== "todas") {
    params.prioridad = filtros.prioridad;
  }

  if (filtros.configuracion && filtros.configuracion !== "todos") {
    params.configuracion = filtros.configuracion;
  }

  if (filtros.soloNecesidades === true) {
    params.soloNecesidades = true;
  }

  const { data } = await axios.get(`${BASE_URL}/necesidades`, {
    ...getAuthHeaders(),
    params,
    signal,
  });

  return {
    data: data.data,
    paginacion: data.paginacion,
  };
}

// ======================================================
// 3. CATÁLOGO DE PROVEEDORES
// ======================================================

export async function obtenerProveedoresMRP(signal) {
  const { data } = await axios.get(`${BASE_URL}/proveedores`, {
    ...getAuthHeaders(),
    signal,
  });

  return data.data;
}

// ======================================================
// 4. DETALLE DEL PRODUCTO
// ======================================================

export async function obtenerDetalleProductoMRP(productoId, signal) {
  const { data } = await axios.get(`${BASE_URL}/productos/${productoId}`, {
    ...getAuthHeaders(),
    signal,
  });

  return data.data;
}

// ======================================================
// 5. ACTUALIZAR EXISTENCIAS EN CAMINO Y RECALCULAR
// Reutiliza el endpoint del MRP anterior.
// ======================================================

export async function actualizarCaminoYTotalMRP(proveedorId) {
  const id = Number(proveedorId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error("Selecciona un proveedor válido.");
  }

  const { data } = await axios.post(
    `${BASE_URL_MRP_ACTUAL}/refreshCaminoYTotal`,
    {
      proveedor_id: id,
    },
    getAuthHeaders(),
  );

  if (data?.ok !== true) {
    throw new Error(
      data?.message || "No fue posible recalcular las necesidades.",
    );
  }

  return data;
}

// ======================================================
// 6. ÚLTIMA SINCRONIZACIÓN DE MERCADO LIBRE
// ======================================================

export async function obtenerUltimaActualizacionML(signal) {
  const { data } = await axios.get(
    `${BASE_URL_MRP_ACTUAL}/ml/lastUpdate`,
    {
      ...getAuthHeaders(),
      signal,
    },
  );

  if (data?.ok !== true) {
    throw new Error(
      data?.message ||
        "No fue posible consultar la última actualización.",
    );
  }

  return {
    total: Number(data.total) || 0,
    min: data.min ?? null,
    max: data.max ?? null,
    sameDay: data.sameDay === true,
  };
}

// ======================================================
// 7. INICIAR ACTUALIZACIÓN DE STOCKS ML
// ======================================================

export async function iniciarActualizacionStocksML({
  proveedorId = null,
  usuarioId,
} = {}) {
  const idUsuario = Number(usuarioId);

  if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
    throw new Error("No se pudo identificar al usuario.");
  }

  const payload = {
    usuario_id: idUsuario,
  };

  if (
    proveedorId !== null &&
    proveedorId !== "" &&
    proveedorId !== "todos"
  ) {
    const idProveedor = Number(proveedorId);

    if (
      !Number.isSafeInteger(idProveedor) ||
      idProveedor <= 0
    ) {
      throw new Error("Selecciona un proveedor válido.");
    }

    payload.proveedor_id = idProveedor;
  }

  const { data } = await axios.post(
    `${BASE_URL_MRP_ACTUAL}/refreshMl`,
    payload,
    getAuthHeaders(),
  );

  if (data?.ok !== true || !data?.jobId) {
    throw new Error(
      data?.message ||
        "No fue posible iniciar la actualización de stocks.",
    );
  }

  return data;
}

// ======================================================
// 8. CONSULTAR ESTADO DE ACTUALIZACIÓN
// ======================================================

export async function obtenerEstadoJobMRP(jobId, signal) {
  if (!jobId) {
    throw new Error("No se proporcionó el ID del proceso.");
  }

  const { data } = await axios.get(
    `${BASE_URL_JOBS}/${encodeURIComponent(jobId)}`,
    {
      ...getAuthHeaders(),
      signal,
    },
  );

  if (data?.ok !== true || !data?.job) {
    throw new Error(
      data?.message ||
        "No fue posible consultar el estado del proceso.",
    );
  }

  return data.job;
}

// ======================================================
// 9. CONSULTAR ACTUALIZACIONES ACTIVAS DE STOCKS ML
// ======================================================

export async function obtenerJobsActivosStocksML(signal) {
  const { data } = await axios.get(
    `${BASE_URL_JOBS}/active`,
    {
      ...getAuthHeaders(),
      params: {
        job_type: "refreshStocksML",
      },
      signal,
    },
  );

  if (data?.ok !== true || !Array.isArray(data?.jobs)) {
    throw new Error(
      data?.message ||
        "No fue posible consultar los procesos activos.",
    );
  }

  return data.jobs;
}

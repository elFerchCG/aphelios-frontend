
/**
 * ============================================================
 * APHELIOS - AGRUPACIÓN DE PERMISOS
 * ============================================================
 *
 * Organiza los permisos del catálogo por jerarquía:
 *
 * Área
 *   └── Módulo
 *        └── Permisos / operaciones
 *
 * No crea permisos inexistentes.
 * Utiliza el catálogo y los módulos del backend.
 * ============================================================
 */

const normalizarTexto = (valor) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// ------------------------------------------------------------
// CLASIFICAR UNA OPERACIÓN
// ------------------------------------------------------------

export const obtenerOperacionPermiso = (permiso) => {
  const clave = normalizarTexto(permiso.clave);
  const ultimaParte = clave.split(".").pop();

  const operaciones = {
    ver: "ver",
    listar: "ver",
    consultar: "ver",

    crear: "crear",
    agregar: "crear",

    editar: "actualizar",
    actualizar: "actualizar",
    modificar: "actualizar",

    eliminar: "eliminar",
    borrar: "eliminar",
  };

  return operaciones[ultimaParte] || "especial";
};

// ------------------------------------------------------------
// IDENTIFICAR SI ES EXCLUSIVO DEL ROL
// ------------------------------------------------------------

export const esPermisoExclusivoRol = (permiso) => {
  const clave = String(permiso?.clave || "");

  return (
    clave === "configuracion.ver" ||
    clave.startsWith("configuracion.")
  );
};

// ------------------------------------------------------------
// AGRUPAR PERMISOS
// ------------------------------------------------------------

export const agruparPermisos = (
  catalogo = [],
  modulos = [],
) => {
  const mapaModulos = new Map(
    modulos.map((modulo) => [
      Number(modulo.id),
      modulo,
    ]),
  );

  const obtenerArea = (modulo) => {
    if (!modulo) return null;

    const visitados = new Set();
    let actual = modulo;

    while (actual?.parent_id != null) {
      const id = Number(actual.id);

      if (visitados.has(id)) break;
      visitados.add(id);

      const padre = mapaModulos.get(
        Number(actual.parent_id),
      );

      if (!padre) break;

      actual = padre;
    }

    return actual;
  };

  const areas = new Map();

  for (const permiso of catalogo) {
    const moduloId = Number(permiso.modulo_id);

    const modulo = mapaModulos.get(moduloId);

    const area = obtenerArea(modulo);

    const areaClave =
      area?.clave ||
      String(permiso.clave || "").split(".")[0] ||
      "otros";

    const areaNombre =
      area?.nombre ||
      areaClave.replaceAll("_", " ");

    const moduloNombre =
      modulo?.nombre ||
      permiso.modulo_nombre ||
      "Otros";

    const moduloClave =
      modulo?.clave ||
      `modulo_${moduloId || permiso.modulo_nombre || "otros"}`;

    if (!areas.has(areaClave)) {
      areas.set(areaClave, {
        clave: areaClave,
        nombre: areaNombre,
        orden: Number(area?.orden ?? 9999),
        modulos: new Map(),
      });
    }

    const areaActual = areas.get(areaClave);

    if (!areaActual.modulos.has(moduloClave)) {
      areaActual.modulos.set(moduloClave, {
        clave: moduloClave,
        nombre: moduloNombre,
        moduloId,
        orden: Number(modulo?.orden ?? 9999),
        permisos: [],
      });
    }

    areaActual.modulos.get(moduloClave).permisos.push({
      ...permiso,
      id: Number(permiso.id),
      operacion: obtenerOperacionPermiso(permiso),
      exclusivoRol: esPermisoExclusivoRol(permiso),
    });
  }

  const ordenar = (a, b) =>
    a.orden - b.orden ||
    a.nombre.localeCompare(b.nombre, "es");

  return Array.from(areas.values())
    .map((area) => ({
      ...area,
      modulos: Array.from(area.modulos.values())
        .map((modulo) => ({
          ...modulo,
          permisos: modulo.permisos.sort((a, b) =>
            String(a.nombre || a.clave).localeCompare(
              String(b.nombre || b.clave),
              "es",
            ),
          ),
        }))
        .sort(ordenar),
    }))
    .sort(ordenar);
};

// ------------------------------------------------------------
// ESTADÍSTICAS
// ------------------------------------------------------------

export const obtenerEstadisticasGrupo = (
  permisos = [],
  seleccionados = [],
) => {
  const ids = new Set(
    Array.from(seleccionados).map(Number),
  );

  const total = permisos.length;

  const asignados = permisos.filter((permiso) =>
    ids.has(Number(permiso.id)),
  ).length;

  return {
    total,
    asignados,
    sinAsignar: total - asignados,
    completo: total > 0 && asignados === total,
    parcial: asignados > 0 && asignados < total,
  };
};

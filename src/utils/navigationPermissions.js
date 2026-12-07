// ============================================================
// EVALUAR PERMISOS DEL MENÚ
// ============================================================

export const tieneAccesoMenu = (
  item,
  permisosUsuario = [],
  cargado = false
) => {
  if (!cargado) return false;

  if (item.publico === true) {
    return true;
  }

  if (typeof item.permiso === "string") {
    return permisosUsuario.includes(item.permiso);
  }

  if (Array.isArray(item.permisos)) {
    if (item.permisos.length === 0) return false;

    if (item.operador === "alguno") {
      return item.permisos.some((permiso) =>
        permisosUsuario.includes(permiso)
      );
    }

    return item.permisos.every((permiso) =>
      permisosUsuario.includes(permiso)
    );
  }

  // Los grupos sin permiso propio se consideran
  // accesibles si tienen al menos un hijo autorizado.
  if (Array.isArray(item.children)) {
    return item.children.some((hijo) =>
      tieneAccesoMenu(hijo, permisosUsuario, cargado)
    );
  }

  // Sin configuración explícita: acceso denegado
  return false;
};
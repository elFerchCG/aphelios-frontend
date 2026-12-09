import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import { Tooltip } from "@mui/material";

import usePermisosStore from "../../store/permisosStore";

import "../../estilos/header.css";

const SidebarNavigation = ({ items, userRole, onNavigate }) => {
  const [openMenus, setOpenMenus] = useState({});

  // ============================================================
  // PERMISOS DINÁMICOS
  // ============================================================

  const permisos = usePermisosStore((state) => state.permisos);
  const cargado = usePermisosStore((state) => state.cargado);
  const cargando = usePermisosStore((state) => state.cargando);

  // ============================================================
  // ABRIR / CERRAR SUBMENÚS
  // ============================================================

  const toggleMenu = (key) => {
    setOpenMenus((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // ============================================================
  // VALIDACIÓN ORIGINAL POR ROLES
  // ============================================================

  const puedeVerPorRol = (item) => {
    if (item.excludeRoles && item.excludeRoles.includes(userRole)) {
      return false;
    }

    if (item.roles) {
      return item.roles.includes(userRole);
    }

    return true;
  };

  // ============================================================
  // VALIDACIÓN DINÁMICA
  // ============================================================

  const tienePermisoDinamico = (item) => {
    if (!item.permiso) return true;

    return cargado && permisos.includes(item.permiso);
  };

  // ============================================================
  // VISIBILIDAD
  //
  // Los elementos con permiso dinámico permanecen visibles.
  // Los demás conservan su validación original por roles.
  // ============================================================

  const puedeMostrar = (item) => {
    // Los elementos con permiso dinámico solamente
    // aparecen cuando el usuario está autorizado.
    if (item.permiso) {
      return tienePermisoDinamico(item);
    }

    // Todos los demás conservan la lógica por roles.
    return puedeVerPorRol(item);
  };

  // ============================================================
  // ICONOS
  // ============================================================

  const renderIcon = (icon, muiClassName, imageClassName) => {
    if (!icon) return null;

    if (typeof icon === "string") {
      return <img src={icon} alt="" className={imageClassName} />;
    }

    const IconComponent = icon;

    return <IconComponent className={muiClassName} />;
  };

  // ============================================================
  // RENDERIZAR ELEMENTOS
  // ============================================================

  const renderItems = (menuItems, level = 0, parentKey = "") => {
    return menuItems.filter(puedeMostrar).map((item) => {
      const itemKey = parentKey ? `${parentKey}-${item.label}` : item.label;

      const tieneSubmenu =
        Array.isArray(item.children) &&
        item.children.filter(puedeMostrar).length > 0;

      const abierto = Boolean(openMenus[itemKey]);

      // ========================================================
      // MENÚS PADRE
      // ========================================================

      if (tieneSubmenu) {
        return (
          <div key={itemKey} className={`sidebar-group sidebar-level-${level}`}>
            <button
              type="button"
              className={`sidebar-link sidebar-parent ${
                level > 0 ? "sidebar-nested-parent" : ""
              } ${abierto ? "submenu-active" : ""}`}
              onClick={() => toggleMenu(itemKey)}
            >
              {renderIcon(
                item.icon,
                level === 0 ? "sidebar-mui-icon" : "sidebar-mui-subicon",
                level === 0 ? "sidebar-image-icon" : "sidebar-subicon",
              )}

              <span>{item.label}</span>

              <span className={`sidebar-chevron ${abierto ? "open" : ""}`}>
                ▾
              </span>
            </button>

            <div
              className={`sidebar-submenu ${abierto ? "open" : ""} ${
                level > 0 ? "sidebar-submenu-nested" : ""
              }`}
            >
              {renderItems(item.children, level + 1, itemKey)}
            </div>
          </div>
        );
      }

      // ========================================================
      // OPCIÓN CON PERMISO DINÁMICO
      // ========================================================

      if (item.permiso) {
        const autorizado = tienePermisoDinamico(item);

        const mensaje =
          cargando || !cargado
            ? "Verificando permisos..."
            : "No tienes permisos";

        return (
          <Tooltip
            key={item.path || itemKey}
            title={autorizado ? "" : mensaje}
            arrow
            placement="right"
          >
            <span
              style={{
                display: "block",
                cursor: autorizado ? "pointer" : "not-allowed",
              }}
            >
              {autorizado ? (
                <NavLink
                  to={item.path}
                  className={level === 0 ? "sidebar-link" : "sidebar-sublink"}
                  onClick={onNavigate}
                >
                  {renderIcon(
                    item.icon,
                    level === 0 ? "sidebar-mui-icon" : "sidebar-mui-subicon",
                    level === 0 ? "sidebar-image-icon" : "sidebar-subicon",
                  )}

                  <span>{item.label}</span>
                </NavLink>
              ) : (
                <span
                  className={level === 0 ? "sidebar-link" : "sidebar-sublink"}
                  aria-disabled="true"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    opacity: 0.4,
                    filter: "grayscale(1)",
                    cursor: "not-allowed",
                    userSelect: "none",
                  }}
                >
                  {renderIcon(
                    item.icon,
                    level === 0 ? "sidebar-mui-icon" : "sidebar-mui-subicon",
                    level === 0 ? "sidebar-image-icon" : "sidebar-subicon",
                  )}

                  <span>{item.label}</span>
                </span>
              )}
            </span>
          </Tooltip>
        );
      }

      // ========================================================
      // OPCIONES ORIGINALES POR ROLES
      // ========================================================

      return (
        <NavLink
          key={item.path || itemKey}
          to={item.path}
          className={level === 0 ? "sidebar-link" : "sidebar-sublink"}
          onClick={onNavigate}
        >
          {renderIcon(
            item.icon,
            level === 0 ? "sidebar-mui-icon" : "sidebar-mui-subicon",
            level === 0 ? "sidebar-image-icon" : "sidebar-subicon",
          )}

          <span>{item.label}</span>
        </NavLink>
      );
    });
  };

  return <nav className="sidebar-nav">{renderItems(items)}</nav>;
};

export default SidebarNavigation;

---
name: obey-repository-audit
description: Audita y migra el repositorio OBEY, recupera Testify, inventarios, planes previos y evidencias. Usar al iniciar o retomar fases F00-F01 y F12.
---

# obey-repository-audit

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Leer el plan maestro y STATUS; comprobar HEAD, rama, árbol de trabajo, remotos, instrucciones locales y versiones instaladas. No sobrescribir cambios del usuario.
2. Inventariar módulos y registrar ruta, export, registro efectivo, llamada, permisos, dependencia y prueba. Distinguir código presente de código alcanzable. Recuperar Testify v2, Rostra y activos históricos únicamente desde referencias autorizadas.
3. Ejecutar baseline con scripts reales del repo; registrar comandos, exit codes y causas. Clasificar conservar, corregir, migrar o retirar, justificando cada decisión. No reescribir globalmente.
4. Migrar por cortes reversibles con pruebas de regresión; conservar contratos y datos salvo cambios aprobados. Revisar imports, resolución de paquetes, arranque y rutas.
5. Guardar evidencia, diff, riesgos y siguiente paso en docs/execution. Sin acceso o credenciales: BLOCKED, no resultados ficticios.

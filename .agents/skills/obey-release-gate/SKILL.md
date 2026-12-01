---
name: obey-release-gate
description: Verifica calidad, seguridad, evidencia, continuidad y preparación de releases de OBEY. Usar al cerrar cualquier fase y especialmente F12-F13.
---

# obey-release-gate

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Leer criterios de salida de la fase. Revisar diff, cambios no relacionados, compatibilidad, permisos, secretos, licencias y dependencias.
2. Ejecutar scripts reales relevantes: lint, typecheck, unit, integration, build y e2e. No inventar comandos ni sustituir pruebas por documentación. Registrar exit code, entorno y evidencia.
3. Revisar fallas y regresiones; corregir causas raíz y repetir pruebas. Distinguir PASS, FAIL, BLOCKED, NOT RUN, N/A y PENDING; los mocks no validan servicios reales.
4. Actualizar STATUS, BACKLOG, TEST_REPORT y decisiones según el plan. Gate no cierra con verificaciones críticas pendientes; continuar tareas independientes.
5. Comprobar rollback, changelog y artefactos si corresponde. No publicar, hacer push destructivo, desplegar ni migrar datos sin autorización. No afirmar cero errores.

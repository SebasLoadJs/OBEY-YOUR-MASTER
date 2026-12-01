---
name: obey-distributed-runtime
description: Audita MongoDB, Redis, BullMQ, sharding Discord y despliegue distribuido de OBEY. Usar en F02, F05 y F11.
---

# obey-distributed-runtime

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Inventariar modelos, índices, consultas y claves/TTL; verificar versiones y topología. Usar datos sintéticos y backups verificados para migraciones. No borrar datos reales.
2. Definir responsabilidades bot/API/worker; utilizar contratos e idempotencia, locks con semántica comprobada, deduplicación de trabajos y política de reintentos, timeouts y dead-letter cuando corresponda.
3. Revisar aislamiento por guild, concurrencia, recuperación, reconexión Redis/Mongo y coordinación de shards; no asumir disponibilidad de cluster.
4. Medir memoria, CPU, latencia, backlog y errores; registrar entorno y carga. Incorporar Pino/OpenTelemetry sin secretos ni PII. Validar health/readiness y apagado ordenado.
5. Probar fallas de dependencias, duplicados, reinicio y rollback en entorno autorizado. No desplegar producción sin autorización.

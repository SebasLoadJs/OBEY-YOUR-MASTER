---
name: obey-nyxlink-integration
description: Integra y verifica música de OBEY con NyxLink, NodeLink y Lavalink, capacidades, sesiones y UI de reproducción. Usar en F06 y F09.
---

# obey-nyxlink-integration

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Identificar versión publicada o fuente autorizada de NyxLink y versiones de los nodos. Construir matriz método/evento/capacidad/versiones a partir de contratos reales.
2. Mantener un adaptador único; no duplicar el motor con @discordjs/voice ni asumir paridad LL/NL. Detectar plugins y capacidades antes de ofrecer AutoMix, crossfade, filtros u otras funciones.
3. Implementar cola, voz, seek, pausa, stop, autoplay, volumen, reconexión y failover con transiciones explícitas, idempotencia, timeout y recuperación. Un stop manual no debe activar autoplay salvo decisión explícita.
4. Compartir un estado autorizado por guild entre bot, API y reproductor web. Validar permisos de control y eventos obsoletos. No prometer streaming directo al navegador ni catálogo propio.
5. Probar ambos backends, desconexión, eventos duplicados, cambio de pista, stop y funciones no soportadas. Identificar las pruebas que requieren nodos o Discord reales.

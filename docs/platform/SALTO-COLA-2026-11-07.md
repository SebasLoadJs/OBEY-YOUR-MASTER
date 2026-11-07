# P1 / G2: jump y skipto por posición confirmada

Base `8e1162bf`; imagen operativa inicial `release-priority-20261107-8ce4c08d`.

## Contrato

La posición 1 representa la primera pista pendiente, sin contar la actual. `jump 3` confirma una única transición a la tercera pista pendiente, descarta las dos anteriores y conserva las posteriores. La implementación anterior movía la elegida al frente pero dejaba las anteriores pendientes para reproducirlas después.

El método `jump` reutiliza `skip` por lote, manteniendo Player/Queue y la serialización existentes. Retorna `true` tras confirmación del motor. Si el nodo rechaza la reproducción, conserva la grabación actual, restaura el orden pendiente y recupera el loop de pista previo. Un salto confirmado sale del loop de pista, como el salto manual existente. Stop impide restauraciones tardías.

La solicitud captura grabación actual, identidad de reproducción y pista elegida antes de esperar la operación serializada. Si una operación anterior cambia la selección o la grabación, devuelve `music_queue_changed` y no salta otra pista. Añadir pistas después de la seleccionada no invalida por sí solo el salto.

Prefijo `jump`/`skipto` y slash comparten `comandos/saltar.js`. Se captura la selección antes del ACK de Discord; Stop durante ese ACK cancela la ejecución. Dentro de la operación se comprueban miembro, bot, canales, pertenencia a voz, permisos actuales, módulo MUSIC y políticas de control. Los errores y confirmaciones usan ES/EN y los materiales existentes; las excepciones privadas no se copian a respuestas.

La entrada numérica común acepta enteros positivos seguros, tanto números como cadenas de dígitos completas. Se rechazan sufijos, fracciones, exponentes escritos como texto, booleanos y objetos. La ruta HTTP de acción del reproductor utiliza esa validación y responde con motivos seguros para `jump`, conservando sus middleware y estructura `{ok, state/error}`. El resto de acciones HTTP conserva su recorrido.

## Verificación

Cuatro de los primeros cinco casos del motor fallaron antes del cambio; el caso de Stop ya estaba protegido por el SDK. Los siete casos iniciales de adaptadores/HTTP fallaron antes de su corrección. Se añadieron casos de extremos, pausa/loop y pérdida de permisos. La suite pasa **172/172** en host y en la imagen aislada Node22.23.4/UID1000/sin red externa: siete casos nuevos con Player/Queue reales y ocho de adaptadores/HTTP, algunos parametrizados.

Las pruebas verifican una única solicitud de reproducción, descarte acotado, rechazo/restauración, selección invalidada tras una operación en espera, Stop, acceso fresco, enteros estrictos y redacción de errores. La ruta HTTP se registra desde el código real en un arnés aislado que conserva las referencias de sus dos guardas. No se prueba allí OAuth real ni navegador.

Pasan tipos, fronteras y clasificación con **1052 hashes, 661 comandos y 95 rutas**, sin promover aceptación funcional. Los metadatos de registro de los dos comandos se compararon con la base y permanecen iguales.

## Entrega y pendientes

Código `cca27cb9`, imagen `release-jump-20261107-cca27cb9`, ID `bb660b35cb83`. Se recreó únicamente `obey_bot` con una imagen derivada de la operativa, sin cambiar runtime, dependencias, fuentes ni frontend compilado. [Evidencia de entrega](evidence/jump-release-20261107.json): veinte muestras de arranque, diez saludables consecutivas con HTTP200 y cero reinicios. Salud, portada y API musical 200; la acción de salto sin sesión devuelve 401.

Reversión y configuración anterior bajo `/home/OBEY-YOUR-MASTER/.runtime/jump-release-20261107/`, conservando `release-priority-20261107-8ce4c08d`. Se reutilizó el respaldo Mongo/configuración del mismo día, verificando de nuevo su CRC. No hay migración de datos ni cambios de dependencias; se conserva la auditoría del árbol anterior (37 moderadas, cero altas/críticas). La reversión automática quedó preparada y no fue necesario ejecutarla.

La unidad continúa G2; no cierra todos los adaptadores ni sustituye la aceptación audible y de failover en dos guilds autorizadas de G3.

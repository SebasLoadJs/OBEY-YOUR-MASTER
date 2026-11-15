# OBEY — Plan completo de rediseño web

Fecha: 15 de noviembre de 2026. Revisión 2: referencias Kennyy y Rythm incorporadas. Estado: propuesta de producto y ejecución; no implementada.
Repositorio: https://github.com/SebasLoadJs/OBEY-YOUR-MASTER
Superficie prioritaria: panel privado y espacio musical amplio con navegación propia. Alcance adicional: coherencia de la web pública.

## 1. Objetivo y límites de la evidencia

Objetivo: que una persona pueda elegir su servidor, buscar música, controlar la sesión y configurar OBEY con una interfaz clara, consistente y reconocible.

Evidencia consultada: captura del estudio musical proporcionada por el usuario y archivos de la rama `master` leídos mediante GitHub. Se revisaron `frontend/components/dashboard.tsx`, `player.tsx`, `music.tsx`, `settings.tsx`, `public-shell.tsx`, `frontend/lib/use-music.ts`, `api.ts`, `frontend/app/panel/page.tsx`, `globals.css` y `frontend/package.json`. La consulta no constituye una auditoría completa del repositorio ni garantiza que producción ejecute ese mismo commit.

El acceso en vivo a `/panel/` redirigió a Discord y fue bloqueado por revisión automática. No se probaron autenticación, reproducción, búsqueda, móvil ni accesibilidad con la web en ejecución. Las pantallas distintas de la captura son propuestas de alcance, no fallos visuales confirmados.

Referencias aportadas después de la primera versión: grabación de Kennyy de unos 39 segundos y captura del inicio de Rythm. Se utilizan como evidencia visual de esas superficies, no como verificación de sus APIs o de funciones no demostradas. La referencia Rythm es una imagen estática de escritorio; no permite evaluar comportamiento móvil ni reproducción.

Convenciones: «Propuesta» identifica decisiones de diseño; «Por verificar» identifica capacidades o contratos pendientes. Las estimaciones llevan [Inferencia].

## 2. Diagnóstico de la pantalla proporcionada

| Evidencia visible | Consecuencia de diseño | Prioridad |
| --- | --- | --- |
| Cabecera con avatar, ilustración, título largo y descripción cortada | Propuesta: reducir la cabecera y evitar que la identidad compita con la tarea | P0 |
| Tres accesos “Explorar y añadir”, además de “Añadir pista” | Propuesta: unificar la entrada principal de búsqueda | P0 |
| Letra como pestaña central y como panel lateral | Propuesta: una única ubicación para letras | P0 |
| Cola y letra vacías ocupan casi toda la superficie útil | Propuesta: estados vacíos compactos y contenido condicionado por la sesión | P0 |
| Menú mezcla español, inglés y versiones internas | Propuesta: normalizar nombres y agrupar por tarea | P1 |
| Texto secundario pequeño sobre superficies oscuras | Riesgo visual: medir contraste y aumentar legibilidad | P1 |

No eliminar funcionalidades para simplificar la captura. Redistribuir su acceso y mostrar controles según contexto.

## 3. Alcance y preservación

Propuesta: mantener Next.js, React, TypeScript, Socket.IO, la capa de peticiones y los contratos que ya funcionen. La estructura consultada contiene una sesión `useMusic` compartida desde el dashboard; conservar ese patrón y comprobar que ningún componente cree una segunda conexión para la misma sesión.

Conservar personaje, iconos, insignias, GIF y tarjetas aprobados. Inventariar su uso antes de moverlos. No regenerar, recolorear ni reemplazar originales durante este rediseño. No renombrar módulos del bot, cambiar NyxLink ni reorganizar el backend como consecuencia estética.

La primera entrega no requiere crear nuevos módulos de tickets, economía, niveles o roles en la web. Si una función solo existe en Discord, ofrecer instrucciones reales y acceso a sus comandos. No presentar un editor operativo hasta que existan sus permisos, API y persistencia.

## 4. Arquitectura de información

Propuesta de menú inicial; adaptar visibilidad a permisos y capacidades reales:

| Grupo | Destino | Contenido |
| --- | --- | --- |
| General | Resumen | Estado del servidor, acciones frecuentes y pendientes reales |
| General | Estadísticas | Métricas disponibles con fecha y alcance |
| Música | Inicio | Recientes y colecciones realmente disponibles |
| Música | Explorar | Búsqueda y detalles de canciones, artistas, álbumes y playlists soportadas |
| Música | Biblioteca | Colecciones y favoritos que la API soporte |
| Música | Ajustes de música | Valores predeterminados, roles DJ y canal |
| Servidor | Moderación | AutoMod y configuración relacionada disponible |
| Servidor | Bienvenida y despedida | Mensajes, canales y previsualización |
| Servidor | Tarjetas | Personalización soportada de tarjetas |
| Servidor | Constructor del servidor | Flujo existente, con revisión de cambios |
| Sistema | Conexión de audio | Salud y selección de nodo si el usuario puede gestionarlas |
| Sistema | Ajustes generales | Idioma del servidor, prefijo y registros |

“Comandos” y “Ayuda” quedan accesibles desde una utilidad estable. Cambiar textos visibles como “Bienvenida V6” y “Canvas V6”; las versiones permanecen en documentación técnica. No confundir nombre del servidor con nombre del producto.

Por verificar: si la selección de nodos es una capacidad para administradores de servidor o solo para operadores de OBEY. No conceder permisos nuevos por mostrar un menú nuevo.

## 5. Estructura general del panel

Propuesta: una barra lateral principal con selector de servidor en su parte superior. El selector abre una lista buscable con avatar, nombre y permisos. Evaluar una barra adicional de servidores únicamente si las pruebas con usuarios frecuentes justifican el espacio que ocupa.

Cabecera de contenido: título de página, contexto del servidor y utilidades secundarias. No repetir nombre y avatar del servidor en cada bloque. Perfil y cierre de sesión deben tener nombres accesibles y no depender de iconos ambiguos.

El área central lleva la tarea activa. El reproductor compacto permanece al navegar entre vistas del mismo servidor, sujeto a permisos. Reservar espacio inferior real para que nunca tape formularios, mensajes o paginación.

Navegación: URL que refleje servidor y vista, historial atrás/adelante, enlace directo y restauración tras recarga. Conservar enlaces existentes mediante compatibilidad o redirección; definir el formato final después de revisar el enrutamiento y el proxy de despliegue.

### 5.1 Espacio musical con navegación propia

Decisión de esta revisión: Música abre un espacio amplio dentro de OBEY. Comparte autenticación, permisos y sesión con el panel, pero su barra lateral presenta destinos musicales. Mantener un acceso claro «Volver al panel» para Resumen, Moderación, Bienvenida y Ajustes. No duplicar toda la navegación administrativa junto a la musical.

La cabecera mantiene el buscador principal, historial de navegación y contexto de servidor/canal. La barra lateral puede plegarse sin cambiar servidor, consulta o reproducción. Cuando se pliegue, todos los iconos conservan nombre accesible y ayuda visible al recibir foco.

| Destino musical | Contenido y condición |
| --- | --- |
| Inicio | Recientes y colecciones disponibles; inicio compacto si todavía no hay historial |
| Explorar | Resultados y detalles; filtros Canciones, Artistas, Álbumes y Playlists según soporte |
| Biblioteca | Colecciones guardadas y filtros; sin duplicar catálogos completos |
| Historial | Historial persistido autorizado, separado de la cola pendiente |
| Favoritos | Canciones guardadas por el usuario, si existe persistencia |
| Ajustes de música | Acceso secundario, sujeto a permisos del servidor |

Artistas, álbumes y playlists tendrán vistas de detalle. No requieren todos un destino permanente en la barra lateral: comprobar si existe una colección guardada real antes de crear ese acceso. La cola se abre desde el reproductor y conserva su propia URL o estado navegable cuando corresponda.

No separar este modo en otra aplicación o despliegue sin una necesidad técnica demostrada. El cambio es de organización y presentación.

## 6. Estudio musical: composición propuesta

### 6.1 Cabecera

Título “Música”, estado de sesión y canal de voz. El estado distingue panel conectado, bot conectado al canal y canción activa; no agrupar esas tres cosas bajo “Conectado”. Mostrar selector de canal solo cuando haga falta y según permisos.

Personaje como detalle de marca en un área limitada. El título y las instrucciones no se colocan sobre una ilustración con detalle. No usar el avatar del servidor como portada de una canción.

### 6.2 Búsqueda principal

Campo permanente: “Buscar canciones o pegar un enlace…”. Botón “Buscar” y envío con Enter. Empezar con búsqueda explícita para controlar las solicitudes; añadir sugerencias automáticas solo si aportan valor y los proveedores las admiten.

Filtros por canción, álbum y artista; añadir playlists cuando el contrato de búsqueda las soporte. Proveedor como filtro secundario, con nombres claros. Mostrar únicamente fuentes que el backend pueda atender y reflejar errores por proveedor sin descartar resultados válidos de otros.

Resultados: portada, título, artista, duración cuando corresponda, fuente y acción “Añadir a la cola”. Separar añadir de reproducir inmediatamente: esta última puede interrumpir una sesión y requiere tratamiento explícito.

### 6.3 Álbumes y artistas

Abrir detalle manteniendo búsqueda, filtros y posición. Álbum: lista de pistas y acción para añadir el conjunto si está soportada. Artista: mostrar los datos realmente disponibles; no prometer discografía completa ni canciones populares si el proveedor no las entrega.

Colecciones grandes: paginar o usar carga incremental; indicar cuántas pistas se han cargado y cuáles se añadirán. No convertir una respuesta parcial en una colección completa silenciosamente.

### 6.3.1 Playlists y colecciones

Vista de detalle con portada, título, autor si existe, número de pistas conocido y carga incremental. Diferenciar playlists externas de colecciones guardadas en OBEY. Añadir una playlist externa a la cola no significa importarla ni guardarla. Indicar restricciones y éxitos parciales sin dar por añadidas pistas no confirmadas.

### 6.3.2 Inicio y descubrimiento

Composición tomada como referencia de Rythm: buscador persistente, navegación musical y secciones de contenido basadas en portadas. Propuesta para OBEY: «Escuchado recientemente», «Tus colecciones» y «Del servidor» solo cuando exista información autorizada para cada sección.

Sin historial, mostrar bienvenida breve y acceso a buscar o pegar enlaces. Las tarjetas por género son una ampliación condicionada a un catálogo verificable, no contenido obligatorio de la primera entrega. No prometer recomendaciones adaptativas si no existe un sistema de preferencias y recomendaciones implementado.

No incorporar banners de descarga, planes Premium ni ventajas comerciales de Rythm: no representan capacidades actuales verificadas de OBEY.

### 6.4 Cola

Encabezado “A continuación” con cantidad real. Filas compactas con portada, título, artista y duración. Acciones secundarias en menú contextual; todas accesibles por teclado y tacto.

Retirar y reordenar solo si la API los soporta con identidad estable. Para reordenar, ofrecer además una alternativa a arrastrar. Vaciar cola requiere explicar el alcance y confirmación contextual. No cambiar la pista actual salvo que la acción lo indique.

### 6.5 Reproductor persistente

Portada y metadatos; reproducir/pausar y siguiente; progreso; volumen y controles secundarios según capacidades. Mantener anterior solo si existe historial y semántica real, nunca como botón decorativo.

Parar, desconectar del canal y vaciar cola son acciones distintas. Explicar su efecto. Deshabilitar avance temporal en emisiones en vivo o pistas no desplazables. Volumen mostrado y estado del control deben reconciliarse con la respuesta del servidor.

### 6.6 Letra y sesión

Una única vista de letras, abierta por el usuario. En escritorio puede ser panel lateral; en móvil, hoja o vista completa. Distinguir letra sincronizada, letra estática, no disponible y error. No fabricar versos ni simular sincronización.

No cargar ni sincronizar letras invisibles sin necesidad. Por verificar: proveedor, disponibilidad y condiciones de uso. La sesión muestra canal, participantes si están disponibles y datos de conexión útiles; diagnósticos técnicos quedan en una sección avanzada.

### 6.7 Panel contextual y contenido enriquecido

Composición tomada como referencia de Kennyy: canción actual, letra e información del artista en un panel desplegable. Propuesta inicial: secciones o pestañas «Ahora suena», «Letra» y «Sesión», con una única vista de letra. Mantener búsqueda o cola visibles al abrirlo cuando el ancho lo permita.

La información de artista, imágenes adicionales y fondos audiovisuales se implementarán por capacidad, no por apariencia. Registrar proveedor, identificadores, permiso de uso, caché y fallback. Si no hay biografía o fondo válido, mostrar metadatos disponibles y portada; no sustituirlos con información inventada.

El video de Kennyy muestra un fondo audiovisual, pero no verifica su origen ni su mecanismo de sincronización. En OBEY sería una ampliación opcional, desactivable, sin sonido adicional y respetando reducción de movimiento. No bloquear la entrega básica por este extra.

## 7. Estados obligatorios y comportamiento

Los estados de transporte, sesión de voz y contenido deben modelarse por separado, evitando una combinación de booleanos contradictorios.

| Situación | Presentación | Acción útil |
| --- | --- | --- |
| Carga inicial | Esqueleto limitado al contenido pendiente | Esperar sin activar controles |
| Sin sesión musical | Mensaje breve, buscador y selección de canal si procede | Buscar o iniciar sesión de voz |
| Cola vacía con canción activa | Mantener canción y controles; cola compacta | Añadir otra canción |
| Pausado | Estado visible junto al control | Reanudar |
| Búsqueda sin resultados | Consulta y filtros conservados | Editar consulta o cambiar fuente |
| Fuente caída | Error localizado y resultados restantes | Reintentar esa fuente |
| Solicitud pendiente | Indicador en la acción afectada | Evitar doble envío |
| Resultado ambiguo de una mutación | “No pudimos confirmar el cambio” | Consultar estado antes de repetir |
| Reconexión | Conservar contexto y marcar datos desactualizados | Reconectar y reconciliar |
| Permiso revocado | Bloquear acciones y retirar datos protegidos | Verificar acceso |
| Sesión web expirada | Explicación y retorno seguro | Iniciar sesión y volver |
| Cambio de servidor | Limpiar estado del servidor anterior | Cargar el nuevo contexto |

Nunca representar un fallo de carga como “0 canciones”, “0 miembros” o “sin configuración”. Usar desconocido/no disponible cuando no se conozca el valor.

## 8. Flujos críticos para diseñar y comprobar

1. Entrar al panel → autenticar → elegir servidor → abrir vista permitida.
2. Abrir Música → buscar → ver resultados → elegir canal si hace falta → añadir → recibir confirmación → ver cola actualizada.
3. Buscar álbum → abrir detalle → revisar alcance → añadir → distinguir éxito total de parcial.
4. Buscar artista → abrir detalle disponible → seleccionar pistas → volver sin perder contexto.
5. Reproducir → pausar → reanudar → siguiente → ajustar volumen → verificar estado confirmado.
6. Abrir letra → cambiar pista → cargar la letra correcta → cerrar sin detener reproducción.
7. Editar ajustes → validar → guardar → confirmar persistencia → advertir cambios sin guardar al salir.
8. Perder conexión → recuperar → reconciliar cola y pista sin duplicar comandos.
9. Cambiar servidor durante una búsqueda o mutación → impedir que una respuesta tardía contamine el nuevo servidor.

10. Entrar al Inicio musical → abrir reciente o colección → revisar detalle → añadir a la cola del servidor seleccionado.
11. Guardar favorito → comprobar persistencia → abrir Biblioteca → retirar favorito sin retirar la canción de la cola.
12. Plegar barra lateral → abrir/cerrar panel contextual → mantener consulta, scroll y reproducción.
13. Volver al panel administrativo → regresar a Música → recuperar contexto sin crear otra sesión musical.

Cada flujo requiere diseño de carga, éxito, vacío aplicable, error y acceso denegado. Los flujos de favoritos e historial quedan condicionados a contratos y privacidad definidos.

## 9. Resto de pantallas del panel

**Resumen.** Propuesta: estado real, pendientes de configuración y accesos frecuentes. Tarjetas de métricas únicamente con datos disponibles; indicar momento de actualización. Las acciones rápidas deben respetar el mismo contrato de guardado y permisos que Ajustes.

**Estadísticas.** Propuesta: rangos y explicación de cada métrica. No inferir históricos a partir de contadores actuales. Diferenciar datos no disponibles, ausencia de actividad y error. Por verificar: retención, cobertura y series existentes.

**Biblioteca.** Propuesta: búsqueda, colecciones y acciones coherentes con el reproductor. Separar contenido personal del contenido del servidor según el contrato real. Diseñar vacío, privacidad, acceso y eliminación. No introducir favoritos ficticios.

**Moderación y ajustes.** Propuesta: secciones cortas, etiquetas explicativas y guardado explícito por grupo. Mostrar errores junto al campo; resolver conflictos de revisión sin sobrescribir cambios de otro administrador. Canales o roles borrados deben mostrarse como referencias inválidas y poder corregirse.

**Bienvenida/despedida y tarjetas.** Propuesta: formulario y previsualización con materiales aprobados, variables documentadas y restauración de borrador. Una previsualización no equivale a publicación. Envío de prueba solo mediante acción explícita a un canal autorizado. Preservar advertencia de cambios sin guardar.

**Constructor.** Propuesta: selección de plantilla → revisión de canales/roles → resumen de efectos → ejecución explícita → informe de resultados parciales. Inventariar primero qué operaciones permite la implementación existente. No prometer reversión automática sin soporte transaccional real.

**Conexión de audio.** Propuesta: salud, latencia disponible y nodo activo con lenguaje comprensible. Separar consulta de salud de acciones que mueven una sesión. No mostrar credenciales, endpoints privados o datos de otros servidores.

## 10. Web pública

Esta sección es propuesta, pendiente de revisión visual de sus páginas.

Inicio: propuesta breve de OBEY, imagen real del producto, funciones verificadas y llamadas “Añadir a Discord” y “Abrir panel”. Usar el personaje con protagonismo aquí, donde hay espacio narrativo. No publicar cifras, testimonios o capacidades inventadas.

Comandos: búsqueda por nombre, categoría, permisos y ejemplos basados en el registro real. Idioma coherente con la selección del visitante. Mostrar dónde se ejecuta cada comando.

Estado: datos reales del bot y audio; distinguir servicio degradado de consulta fallida. Historial de incidentes solo si existe una fuente persistida. FAQ y soporte con destinos verificados.

Mantener diseño y vocabulario compartidos con el panel, pero separar marketing de controles operativos. Revisar metadatos, títulos, enlaces, vista móvil y estados de autenticación.

## 11. Sistema visual propuesto

| Elemento | Regla inicial |
| --- | --- |
| Fondos | Tres niveles distinguibles: aplicación, superficie y elemento elevado |
| Acento | Azul existente para acción principal; dorado limitado a identidad y usos semánticos definidos |
| Tipografía | Mantener DM Sans como base; 14–16 px para contenido, 24–32 px para título principal |
| Espaciado | Escala 4, 8, 12, 16, 24 y 32 px |
| Bordes | Delimitación suave; evitar tarjetas dentro de tarjetas sin necesidad |
| Radios | Escala pequeña y consistente, aproximadamente 8–12 px |
| Iconos | Sistema actual de Lucide para controles; materiales OBEY para marca y funciones donde sean legibles |
| Movimiento | Breve y funcional; respetar reducción de movimiento |
| Estados | Texto e icono además del color; estados hover, foco, activo, pendiente y deshabilitado |

Los tamaños son propuestas iniciales a validar en diseños. Medir contraste WCAG AA: 4,5:1 en texto normal y 3:1 donde corresponda para texto grande y componentes. Evitar texto decorativo Unicode en navegación; respetar nombres de servidor introducidos por usuarios sin propagarlos como estilo global.

## 12. Adaptación a dispositivos

Propuesta: comportamiento basado en espacio disponible, comprobado al menos a 360, 390, 768, 1024 y 1440 px.

Escritorio amplio: barra lateral de aproximadamente 224–240 px, contenido flexible y panel opcional de letras. En anchos intermedios, retirar primero el panel opcional, no comprimir el buscador ni los títulos.

Tableta: navegación plegable, cola de una columna y letras bajo demanda. Móvil: cabecera compacta, selector de servidor accesible, buscador de ancho completo y mini reproductor inferior. Al abrirlo, controles completos en una hoja accesible.

En móvil, volumen y acciones menos frecuentes quedan en la vista expandida. Considerar teclado virtual, áreas seguras y títulos largos. Objetivo de áreas táctiles: 44 × 44 px. Evitar desplazamiento horizontal de toda la página.

## 13. Arquitectura frontend propuesta

Migración incremental; conservar exports de compatibilidad mientras haya consumidores. Los nombres siguientes son destinos propuestos, no archivos existentes verificados:

| Área propuesta | Responsabilidad |
| --- | --- |
| `frontend/components/shell/` | PanelShell, Sidebar, Header y GuildSwitcher |
| `frontend/features/music/components/` | MusicWorkspace, SearchBar, SearchResults, TrackRow, QueueList, PlayerDock, LyricsPanel, SessionPanel |
| `frontend/features/music/hooks/` | Coordinación de búsqueda y detalles; reutilizar la sesión existente |
| `frontend/features/music/types.ts` | Tipos específicos de presentación; reutilizar modelos de dominio existentes |
| `frontend/features/library/` | Biblioteca y colecciones |
| `frontend/features/server-settings/` | Formularios y validación de ajustes |
| `frontend/components/ui/` | Primitivas realmente reutilizables |
| `frontend/styles/` | Tokens y estilos compartidos mínimos |

Mantener componentes específicos con sus estilos mediante CSS Modules o mecanismo equivalente ya compatible. `globals.css` contiene unas 83.000 posiciones de texto en el archivo consultado; su tamaño por sí solo no demuestra un fallo, pero obliga a revisar reglas compartidas antes de extraerlas. No continuar añadiendo capas de sobrescrituras sin retirar reglas reemplazadas.

`dashboard.tsx` debe coordinar contexto, navegación y sesión; las pantallas deben contener su presentación. `player.tsx` debe descomponerse por responsabilidad sin replicar estado remoto en cada subcomponente. Mantener `lib/api.ts` como entrada de peticiones con CSRF y tratamiento consistente de errores.

No añadir un gestor global de estado o una librería UI completa sin demostrar una necesidad que la base actual no resuelva. No actualizar dependencias como parte incidental del rediseño.

## 14. Integración, concurrencia y seguridad

Revisar contratos reales antes de cambiar firmas. Inventariar endpoint, método, permisos, cuerpo, respuesta, revisión, errores y paginación de: contexto, reproductor, acciones, búsqueda, detalle de álbum/artista, biblioteca, canales, letras, ajustes y salud.

Servidor autoritativo para reproducción. Identidad de sesión y revisión deben impedir aplicar estados antiguos. Cancelar búsquedas obsoletas; una respuesta tardía nunca sustituye la consulta actual. Cambiar servidor invalida peticiones, cachés y eventos del anterior.

No reintentar automáticamente mutaciones ambiguas como añadir un álbum. Consultar primero el estado; si se propone idempotencia, requiere contrato implementado en el servidor. Confirmar controles con resultado remoto; si hay UI optimista, documentar reconciliación y reversión.

Preservar cookies de sesión, CSRF, autorización por servidor y validación backend. Nunca confiar en que ocultar un botón restringe una operación. No exponer tokens de proveedores al navegador. Las nuevas rutas deben conservar autorización y enlaces de retorno seguros.

## 15. Idiomas, accesibilidad y rendimiento

Usar el sistema i18n existente y extraer textos dispersos. Separar idioma de interfaz e idioma predeterminado del bot por servidor. Cobertura inicial verificable ES/EN; ampliar después con traducciones completas y fallback definido. Evitar mezclas como “Prefix & Idioma”.

Accesibilidad: landmarks, títulos ordenados, foco visible, nombres accesibles, navegación por teclado, diálogos con cierre y restauración de foco. Sliders con teclado y valor anunciado. No anunciar cada segundo del progreso mediante regiones vivas. Probar zoom al 200 %, reducción de movimiento y lector de pantalla en un flujo crítico.

Rendimiento: medir antes y después. Dividir pantallas pesadas cuando compense; dimensionar imágenes; cargar detalles y letras bajo demanda. Una conexión musical compartida por contexto cuando corresponda. Para colas grandes, paginar antes de virtualizar; introducir virtualización solo tras medición y con accesibilidad comprobada.

Objetivos propuestos de producción: LCP ≤ 2,5 s, INP ≤ 200 ms y CLS ≤ 0,1 en percentil 75 cuando haya suficientes datos. En ausencia de tráfico medible, usar laboratorio como aproximación y declarar sus límites.

## 16. Fases y entregables

| Fase | Trabajo | Entregable y salida |
| --- | --- | --- |
| 0. Inventario | Confirmar rama de trabajo, commit desplegado, instrucciones, contratos, assets y scripts | Mapa de archivos, capacidades y línea base reproducible |
| 1. Dirección visual | Tres alternativas sobre la misma estructura Rythm + Kennyy, identidad OBEY y los mismos datos; elegir una | Dirección elegida y tokens iniciales; ninguna modificación de producción |
| 2. Diseño de flujos | Estudio vacío/activo, búsqueda, álbum/artista, error, móvil y shell | Pantallas y especificaciones con todos los estados críticos |
| 3. Base del panel | Tokens, primitivas, navegación y selector de servidor | Shell funcional con vistas actuales preservadas |
| 4. Música | Búsqueda, cola, dock único, letras y sesión | Flujos musicales integrados con datos reales |
| 5. Resto del panel | Resumen, biblioteca, ajustes, moderación y editores | Pantallas consistentes y guardado verificado |
| 6. Web pública | Inicio, comandos y estado según capacidades | Experiencia pública coherente y responsive |
| 7. Verificación | Pruebas, comparación visual, permisos y rendimiento | Evidencias y lista de aceptación resuelta |
| 8. Publicación | Preparar staging, reversión y despliegue autorizado | Versión trazable y comprobación posterior |

Confirmar rama actual antes de editar. No crear otra rama por rutina ni asumir que debe usarse `master`. La rama «implementación» aparece en el historial del proyecto, pero su uso actual debe verificarse. Este documento no modifica ramas, commits ni producción.

## 17. Backlog ejecutable

| ID | Prioridad | Tarea | Depende de |
| --- | --- | --- | --- |
| WEB-01 | P0 | Inventario de frontend, permisos, contratos y assets | — |
| WEB-02 | P0 | Dirección visual elegida y estados principales diseñados | WEB-01 |
| WEB-03 | P0 | Tokens y componentes base accesibles | WEB-02 |
| WEB-04 | P0 | Shell, navegación, selector y URLs compatibles | WEB-03 |
| WEB-05 | P0 | Buscador y resultados con cancelación y errores por fuente | WEB-04 |
| WEB-06 | P0 | Detalle de álbum/artista y adición con confirmación real | WEB-05 |
| WEB-07 | P0 | Cola y dock compartido con concurrencia | WEB-04 |
| WEB-08 | P1 | Letra contextual única y sesión | WEB-07 |
| WEB-09 | P0 | Estados musicales, móvil y acceso por teclado | WEB-05, WEB-06, WEB-07 |
| WEB-10 | P1 | Resumen y estadísticas; Inicio musical, Biblioteca, historial y favoritos según soporte | WEB-04, WEB-05 |
| WEB-11 | P1 | Ajustes, moderación y conflictos de guardado | WEB-04 |
| WEB-12 | P1 | Bienvenida, tarjetas y constructor | WEB-11 |
| WEB-13 | P1 | Sitio público y coherencia de contenido | WEB-03 |
| WEB-14 | P0 | Regresión integral y revisión visual | WEB-08 a WEB-13 |
| WEB-15 | P0 | Staging, reversión y publicación autorizada | WEB-14 |

P0 indica bloqueo de salida para la entrega a la que pertenezca. La primera entrega puede ser shell y música, con el resto de vistas preservadas; no declarar “rediseño completo” hasta cerrar WEB-10 a WEB-13.

## 18. Validación y criterios de aceptación

Comandos existentes consultados: desde raíz, `npm run web:typecheck` y `npm run web:build`; el repositorio también define `npm test`. Antes de ejecutarlos, revisar instrucciones y scripts actuales; añadir comprobaciones específicas de frontend donde falten.

Pruebas de comportamiento necesarias: respuestas de búsqueda fuera de orden; cambio de servidor en vuelo; dos administradores actuando sobre la misma sesión; reconexión; permiso revocado; mutación sin confirmación; paginación de cola; guardado con revisión conflictiva. Pruebas de integración con entornos autorizados y proveedores reales para reproducción, búsqueda, álbumes y artistas. Los mocks no validan compatibilidad externa.

Lista de aceptación:

- [ ] Un buscador principal visible; la letra tiene una sola ubicación funcional.
- [ ] Música tiene Inicio, Explorar y Biblioteca, con retorno claro al panel.
- [ ] Plegar la barra y abrir el panel contextual conserva consulta, scroll y sesión.
- [ ] Historial y favoritos declaran su alcance personal o del servidor y persisten realmente.
- [ ] Playlists distinguen añadir a cola, guardar e importar; errores parciales visibles.
- [ ] No se muestran descargas, suscripciones o recomendaciones sin capacidad real.
- [ ] Estados vacíos compactos sin grandes paneles inactivos duplicados.
- [ ] Ninguna acción confirma un cambio que el servidor no confirmó.
- [ ] Sin datos o eventos cruzados entre servidores.
- [ ] El dock no reinicia la sesión al cambiar de vista del mismo servidor.
- [ ] Permisos y autenticación se verifican también en backend.
- [ ] Búsqueda, álbumes y artistas tienen resultados, vacío, parcial y error diferenciados.
- [ ] Diseño comprobado en los cinco anchos definidos y a zoom 200 %.
- [ ] Controles utilizables con teclado y nombres accesibles; contraste medido.
- [ ] ES/EN sin claves ni etiquetas internas expuestas.
- [ ] Materiales aprobados conservados y rutas de assets válidas.
- [ ] Build, tipos y pruebas relevantes pasan; no hay nuevos errores de consola sin resolver.
- [ ] Capturas de los estados principales comparadas con la dirección elegida.
- [ ] Web pública muestra únicamente funciones y cifras verificadas.
- [ ] Staging permite revisar la entrega antes de producción.

## 19. Despliegue y reversión

Registrar commit actual y configuración de despliegue sin copiar secretos a reportes. Preparar staging con acceso de prueba autorizado. Cambios de frontend deben evitar migraciones de datos cuando no sean necesarias.

Comprobar navegación directa, recarga de rutas, autenticación, assets, proxy, Socket.IO, reconexión y caché de recursos. No cachear respuestas privadas como públicas.

Publicar una versión trazable tras la revisión correspondiente. Conservar artefacto y commit anterior, y verificar que el frontend previo siga siendo compatible con los contratos backend. Si el despliegue cambia contratos, documentar orden de publicación y reversión antes de ejecutar.

Señales de reversión: errores persistentes de autenticación, controles musicales incorrectos, datos de un servidor en otro o pérdida de configuración. No repetir comandos musicales como mecanismo de recuperación.

## 20. Esfuerzo y dependencias

[Inferencia] Para una persona con dominio del código, una primera entrega de shell y música puede requerir aproximadamente 8–15 jornadas; el alcance completo puede requerir 18–30 jornadas, incluyendo diseño, integración y verificación. No es un compromiso de plazo: depende de APIs, acceso a pruebas y cambios elegidos.

[Inferencia] Fallos de proveedores musicales, contratos incompletos o problemas preexistentes del backend pueden ampliar el alcance y deben registrarse como trabajo separado con impacto explícito. No ocultarlos bajo una tarea de CSS.

Dependencias por resolver en fase 0: rama y commit de producción; acceso de prueba al panel; canales y servidores autorizados; capacidades por proveedor; endpoints de letras y biblioteca; permisos de nodos; alcance real del constructor; despliegue y reversión.

## 21. Instrucción para ejecutar el plan

Trabaja en el repositorio OBEY-YOUR-MASTER sobre la rama de trabajo confirmada y respeta sus instrucciones locales. Primero inventaría frontend, contratos y materiales aprobados. Usa las referencias aportadas de Rythm para inicio y descubrimiento, y Kennyy para búsqueda, reproducción y panel contextual, con identidad OBEY. Presenta tres direcciones visuales comparables del mismo espacio musical y espera la elección antes de implementar el rediseño. Después ejecuta el backlog por fases conservando funcionalidades y seguridad.

Reutiliza la sesión musical, la capa API y los modelos existentes. Separa presentación de integración; no cambies el backend o el motor de audio por motivos visuales. Si falta una capacidad requerida, documenta el contrato y su impacto antes de implementarla. No crees datos simulados como sustituto de funciones reales.

Para cada fase entrega: archivos modificados, comportamiento resultante, pruebas ejecutadas y límites pendientes. Mantén una lista de avance por ID. No marques una fase completa por tener componentes dibujados: valida sus flujos. Prepara una versión revisable en staging y un procedimiento de reversión antes de publicar.


## 22. Referencias visuales y contrato de diseño de esta revisión

### 22.1 Evidencia aportada

| Referencia | Estado observado | Uso en OBEY |
| --- | --- | --- |
| Kennyy, grabación, aproximadamente 0 s | Buscador superior, lateral expandido, cola vacía y reproductor inferior | Distribución musical base |
| Kennyy, aproximadamente 5–10 s | Resultados para “home”, pestañas y filas con portada/duración | Búsqueda, carga y acciones por pista |
| Kennyy, aproximadamente 15–30 s | Barra lateral compacta, reproductor activo y panel de canción/letra/artista | Panel contextual y mayor espacio central |
| Kennyy, aproximadamente 35 s | Lateral expandido, resultados conservados y reproductor sin canción | Comprobar continuidad de contexto entre estados |
| Rythm, captura aportada | Buscador superior; menú Home/History/Library/Liked Songs/Artists/Albums/Playlists; tarjetas por género y encabezado de recientes | Inicio musical y jerarquía de colecciones |

Los tiempos son aproximaciones de fotogramas muestreados. No se verificaron el audio, la precisión de la sincronización, los proveedores o las APIs de Kennyy. En Rythm únicamente se observó la captura; el texto de recomendaciones no prueba cómo funciona ese sistema.

### 22.2 Tres propuestas visuales a preparar

Las tres propuestas deben resolver la misma estructura y mostrar los mismos datos de ejemplo claramente identificados como maqueta. No presentar tres productos con funciones diferentes.

| Opción | Dirección propuesta | Diferencia visual |
| --- | --- | --- |
| A | Sobria | Fondos oscuros neutros, acento azul limitado y portadas protagonistas |
| B | Identidad OBEY | Misma claridad con marca, detalles dorados y personaje en áreas acotadas |
| C | Enfocada en la canción | Portada más protagonista y panel contextual ampliable; búsqueda y controles conservan prioridad |

Para cada opción: vista de escritorio con resultados y reproducción activa, más adaptación móvil del mismo estado. Tras elegir una, desarrollar Inicio, vacío, detalles de álbum/artista/playlist, cola, letra y errores. Este documento define esas propuestas; todavía no contiene mockups generados ni una elección visual final.

### 22.3 Reglas comunes de aceptación visual

- La búsqueda domina la entrada musical; ningún banner ilustrado grande la desplaza.
- Portadas y metadatos de música llevan el contenido; personaje e insignias conservan su papel de marca.
- Panel contextual y cola pueden abrirse bajo demanda; en móvil no compiten como columnas simultáneas.
- La barra inferior conserva altura y posición estables al cambiar de vista.
- Navegación administrativa disponible mediante retorno explícito al panel; sin apilar ambos menús completos.
- Las referencias guían distribución e interacciones. No copiar logos, imágenes, textos comerciales o recursos de Kennyy/Rythm como activos propios.

### 22.4 Orden de entrega actualizado

1. Inventario y contratos (WEB-01).
2. Tres propuestas comparables basadas en ambas referencias (WEB-02).
3. Elección visual y diseño de estados.
4. Shell musical, buscador, resultados, cola y reproductor persistente.
5. Detalles de canciones/álbumes/artistas y playlists soportadas; panel contextual.
6. Inicio musical, Biblioteca, historial y favoritos según contratos disponibles.
7. Resto del panel y web pública, manteniendo el alcance completo del plan original.
8. Verificación, staging y publicación autorizada.

No sustituir integración real con un frontend que solo imite la captura. No implementar fondos audiovisuales o recomendaciones antes de cerrar búsqueda, cola, controles y recuperación de errores.

# Verificación de SplitSubs

## Ejecutado en Windows

- `npm run check`: TypeScript sin errores y **80 pruebas automatizadas aprobadas** con `node:test`, tras migrar a Expo SDK 57 (21 de septiembre de 2026).
- `npx expo export --platform ios --platform android --output-dir .expo/validation-sdk57`: paquetes JavaScript/Hermes para ambos sistemas. Los resultados se generan en `.expo`, no se incorporan al repositorio.
- Resolución del módulo local `splitsubs-receipt-text` para `apple` y `android` con `expo-modules-autolinking`.
- `expo install --check`: dependencias compatibles con SDK 57.
- `expo-doctor`: **21 de 21 comprobaciones aprobadas**.
- Arranque real de Metro: manifiesto iOS con `sdkVersion: 57.0.0` y descarga HTTP 200 del bundle de desarrollo. La apertura física en el iPhone queda por confirmar.

## Cobertura automatizada

| Área | Casos |
| --- | --- |
| Reparto | Equitativo exacto, resto de céntimos, platos individuales, jarra entre varias personas, importes inválidos, personas duplicadas, consumos sin asignar |
| Flujo de pantalla | Crear, revisar boleta, bloquear total distinto, elegir participantes/modo, asignar consumos, guardar, marcar/deshacer pago |
| Calendario | Confirmar/cancelar en iOS; seleccionar/cancelar en Android; fechas locales sin desplazamiento UTC |
| Persistencia | Recarga, cola de escrituras, disco lleno, datos ilegibles conservados, borrador entre montajes y descarte sin resurrección |
| Recordatorios | Suscripciones y salidas juntas, cambio de importe/fecha, cancelación por pago, sin duplicación al abrir, límite de capacidad, error parcial y recuperación |
| OCR | Importes peruanos, columnas, cantidades, exclusión de IGV/subtotal/pagos, detección de total y diferencias, fallo/timeout del lector, ausencia de módulo en Expo Go |
| Cámara | Permiso rechazado, selección cancelada, persistencia antes de OCR, error al copiar, recuperación de actividad Android |
| Tema | Claro/oscuro/automático, persistencia, cambios rápidos, restauración y errores de almacenamiento |
| SDK 57 | Expo 57.0.24, React Native 0.86.3, React 19.2.3, dependencias nativas alineadas y márgenes seguros de pantalla |

Las pruebas de pantallas usan `react-test-renderer` con adaptadores de React Native simulados. Verifican la lógica de componentes reales, no la apariencia física, el teclado, Vision, ML Kit ni la entrega del sistema operativo. React 19 muestra una advertencia de deprecación de esa herramienta; las pruebas siguen funcionando. Migrar a pruebas nativas E2E al disponer de emulador o teléfono conectado.

## Recorrido manual pendiente en iPhone y Android

1. Abrir sin borrar datos existentes. Verificar suscripciones y acceso a Salidas.
2. Cambiar Claro/Oscuro/Automático; cerrar y reabrir. Revisar texto, teclado, alertas, selector de fecha, foto y navegación.
3. Crear un almuerzo con Ana y Bruno: lomo S/ 28 para Ana, pasta S/ 22 para Bruno, jarra S/ 15 para ambos. Esperado: Ana **S/ 35.50**, Bruno **S/ 29.50**, total **S/ 65.00**.
4. Repetir por igual con tres personas y S/ 100.00: **33.34 + 33.33 + 33.33**, sin céntimos perdidos.
5. Cargar dos platos iguales en una línea y separar unidades; asignar a personas distintas.
6. Cancelar cámara/galería y denegar permisos; no debe perderse el borrador. Tomar foto vertical/horizontal e importar JPEG/HEIC.
7. En la build instalada, leer una boleta real sin internet, con cantidades/columnas/IGV/propina/descuento. Revisar y corregir. Un descuento se aplica corrigiendo los importes; no admite consumos negativos.
8. Cancelar el calendario sin guardar; confirmar otra fecha; cerrar y reabrir. Comprobar que el día no cambia por zona horaria.
9. Marcar a Ana pagada, cerrar y reabrir, deshacer. Verificar total pendiente y filtros Todas/Por cobrar/Saldadas.
10. Elegir para Bruno una fecha pasada: con permisos, esperar aproximadamente un minuto con la app en segundo plano. Verificar nombre, importe y fecha de comida. Reabrir: no debe repetirse el aviso ya emitido.
11. Antes de que llegue un aviso, marcar pagado o quitar la fecha. Verificar cancelación. Desactivar avisos en Perfil y confirmar que los demás también se cancelan.
12. Compartir el resumen por el menú nativo, cancelar el envío, editar una salida sin pagos, comprobar bloqueo con pagos y eliminar una salida de prueba.
13. Probar fuente grande, pantalla pequeña, teclado abierto, lectura VoiceOver/TalkBack y reinicio del dispositivo.

## No se considera validado todavía

- Compilación nativa Swift/Kotlin y ejecución de OCR en hardware.
- Entrega de notificaciones en iOS/Android, reinicio del dispositivo y restricciones de batería/concentración.
- Publicación en tiendas, TestFlight, credenciales, sincronización, autenticación real o cobros electrónicos.

No se inició EAS Build ni se subió código, datos personales o fotografías a un servicio de reconocimiento.

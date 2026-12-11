# Lectura de boletas en SplitSubs

Este módulo local usa **Apple Vision en iOS** y **ML Kit Text Recognition v2 en Android**. La foto y el reconocimiento permanecen en el dispositivo. Android incluye el modelo latino en la compilación, por lo que no necesita descargarlo al abrir la función.

`expo-modules-autolinking` descubre el módulo dentro de `./modules`. No se necesita una API de pago ni una clave secreta. El proyecto utiliza Expo SDK 57; el módulo iOS tiene como mínimo iOS 16.4.

## Integración

Importar `captureReceipt('camera' | 'library')` desde `src/receipts`.

- Devuelve `null` si se cancela el selector.
- Guarda una copia persistente en `FileSystem.documentDirectory/receipts/` antes del reconocimiento.
- Devuelve `uri`, `text`, `items`, `warnings`, `ocrAvailable` y, cuando se lee, `detectedTotalCents`.
- `quantity` representa las unidades de una fila; `totalCents` es el importe **de la fila completa**, no el precio unitario. No multiplicarlo de nuevo por `quantity`.
- Los platos llegan sin personas asignadas. Confirmar nombres, importes, cantidades y total antes de repartir.
- Nunca incluir automáticamente subtotal, IGV ni pagos realizados como consumos adicionales. El parser los excluye y avisa cuando el total leído no coincide con las filas.
- `recoverPendingReceipt()` permite recuperar la foto si Android recrea la actividad mientras la cámara está abierta. Debe llamarse al reabrir el flujo, no simultáneamente con otra captura.

En **Expo Go** sí funciona tomar/seleccionar la foto y el ingreso manual. El módulo OCR propio no forma parte del binario de Expo Go: la API devuelve `ocrAvailable: false` con una explicación, no resultados simulados.

## Dependencias y permisos

Dependencias compatibles instaladas mediante `npx expo install expo-image-picker expo-file-system`. `requireOptionalNativeModule` se importa desde `expo`; Expo gestiona la dependencia interna ExpoModulesCore.

En `app.json`, configurar el plugin `expo-image-picker` con `cameraPermission` y `photosPermission` en español y `microphonePermission: false`. La app sólo necesita fotografías. El selector moderno de fotos no solicita acceso indiscriminado a la galería.

## Compilación y verificación

El código Swift/Kotlin exige una **nueva compilación nativa** para reconocer imágenes. Un reinicio de Metro no añade módulos nativos a Expo Go.

- Android: con JDK y Android SDK configurados, `npx expo run:android` genera y compila el proyecto nativo; también se puede usar EAS Build.
- iOS: compilar con Xcode en macOS o mediante EAS Build para el dispositivo registrado/TestFlight, según el tipo de distribución.
- Ejecutar `node --test tests/receipts.test.cjs` para verificar cantidades, importes, totales, reconstrucción de columnas, errores y ausencia del módulo.
- Ejecutar `npx tsc --noEmit` para verificar TypeScript.
- Ejecutar `npx expo-modules-autolinking resolve --platform android` y `--platform apple` para verificar el enlace del módulo.

Las pruebas de JavaScript y la resolución del módulo **no equivalen** a haber compilado o probado Vision/ML Kit en un teléfono. Antes de distribuir, verificar con una boleta real en ambos sistemas: foto vertical/horizontal, importación HEIC/JPEG, boleta con columnas, mala iluminación, permisos rechazados, cancelación, funcionamiento sin internet y total que no coincide. La lectura depende de la calidad y formato de la boleta y siempre requiere revisión humana.

## Fuentes oficiales consultadas

- [Expo SDK 57 ImagePicker](https://docs.expo.dev/versions/v57.0.0/sdk/imagepicker/)
- [Expo SDK 57 FileSystem legacy](https://docs.expo.dev/versions/v57.0.0/sdk/filesystem-legacy/)
- [Módulos locales Expo](https://docs.expo.dev/modules/get-started/)
- [Autolinking Expo](https://docs.expo.dev/modules/autolinking/)
- [Apple Vision: reconocimiento de texto](https://developer.apple.com/documentation/vision/recognizing-text-in-images)
- [ML Kit Android: reconocimiento de texto](https://developers.google.com/ml-kit/vision/text-recognition/v2/android)

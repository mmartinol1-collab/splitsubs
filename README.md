# SplitSubs

Aplicación móvil de suscripciones compartidas y cuentas de salidas, en soles peruanos. Proyecto local con Expo SDK 57 y React Native 0.86, compatible con Expo Go para SDK 57.

## Probar lo nuevo

La forma más sencilla en Windows es abrir **INICIAR-SPLITSUBS.cmd** con doble clic. Selecciona automáticamente la carpeta del proyecto y utiliza Expo local, sin descargar otra versión.

También puedes ejecutar en CMD:

```bat
cd /d "C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs"
npm start -- --clear
```

Deja la ventana abierta y escanea el QR. Después de actualizar de SDK 54 a 57, detén el servidor anterior con Ctrl+C y arranca de nuevo para obtener el QR correcto. Para cambios normales, pulsa `r` para recargar. El teléfono y la computadora necesitan poder comunicarse por la red. Si Expo Go informa que el SDK no es compatible, no reinstales ni borres tus datos: comprueba la compatibilidad del cliente o usa una compilación propia.

- **Perfil → Apariencia:** Claro, Oscuro o Automático. La elección se conserva.
- **Salidas → Dividir una nueva cuenta:** pon nombre y fecha, fotografía/importa la boleta o escribe los consumos.
- Revisa cada importe. Es el total de la línea, no el precio unitario. Si dos platos iguales son de personas distintas, usa **Separar unidades para asignarlas**.
- Escribe los nombres. Elige **Por igual** o **Por plato**. Una jarra puede repartirse entre todos o solo entre quienes la tomaron.
- Revisa el resumen y guarda. Marca los pagos recibidos o toca **Me pagará otro día** para elegir la fecha.
- Si tú adelantaste la cuenta e incluiste tu consumo, marca también tu propia parte como pagada. La app registra acuerdos y pagos; no mueve dinero.
- Puedes compartir un resumen de texto mediante el menú del teléfono. Esto no sincroniza las cuentas entre dispositivos.

## Foto y lectura automática

La captura y la galería tienen ingreso manual alternativo. El OCR está implementado como módulo nativo local: Apple Vision en iOS y ML Kit en Android, sin enviar la imagen a una API externa.

**Expo Go no contiene ese módulo.** Dentro de Expo Go puedes guardar la fotografía y escribir los consumos; para reconocer el texto necesitas compilar e instalar SplitSubs.

La versión web/PWA usa Tesseract.js para leer la boleta en el navegador. La primera lectura necesita internet para cargar el motor y los idiomas español/inglés, y puede tardar más que la versión nativa. La fotografía no se envía al servidor de SplitSubs. La app no genera platos de ejemplo ni simula la lectura: siempre hay que revisar los importes antes de guardar.

La compilación nativa del OCR y su calidad con boletas reales todavía requieren validación en teléfono. Detalles técnicos en [modules/receipt-text/README.md](modules/receipt-text/README.md).

## Recordatorios

Son notificaciones locales en el teléfono de quien organiza, no mensajes enviados a los comensales. Para salidas, se programan para las 9:00 de la fecha elegida. Una fecha vencida o de hoy después de las 9:00 genera un aviso de recuperación aproximadamente un minuto después; no se repite cada vez que abres la app. La entrega depende de permisos, ajustes de concentración/batería y del sistema operativo.

Marcar como pagado, quitar la fecha o eliminar una salida cancela su aviso. Los avisos de suscripciones y salidas se gestionan juntos. Se programan los 60 más próximos, con aviso visible si quedan otros por cargar al abrir la app nuevamente.

## Crear una versión independiente de Expo Go

`eas.json` tiene un perfil **preview**: APK Android y distribución interna para iOS. No se ha creado ni publicado ninguna compilación remota ni configurado credenciales de tienda.

Cuando quieras hacer esa compilación y autorices usar tu cuenta Expo:

```sh
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
```

Para iPhone, la distribución interna ad hoc requiere cuenta Apple Developer de pago y registrar el dispositivo; después se utiliza el perfil preview de iOS. El APK Android no se instala en iPhone. Consulta la [guía oficial de distribución interna](https://docs.expo.dev/build/internal-distribution/).

Una build preview incluye el JavaScript y el OCR nativo: no necesita que Metro o la computadora permanezcan encendidos. Las actualizaciones posteriores requieren otra compilación mientras no configuremos un servicio de actualizaciones. SDK 57 requiere iOS 16.4 o posterior; las compilaciones propias anteriores de SDK 54 también deben recompilarse después de la migración.

## Validación y límites actuales

```sh
npm run check
npx expo export --platform ios --platform android --output-dir .expo/validation-export
```

Las pruebas incluyen cálculo exacto en céntimos, pantallas con adaptadores nativos simulados, permisos/cancelación de cámara, lectura de boletas, calendario, pagos, persistencia y planificación de avisos. Un export Hermes correcto no equivale a haber compilado Swift/Kotlin ni probado un dispositivo. Ver [TESTING.md](TESTING.md).

Esta es una versión local de prueba, **no un servicio multiusuario listo para publicar**:

- Datos y borradores viven en el dispositivo; no hay copia de seguridad ni sincronización entre teléfonos. Desinstalar la app puede perderlos.
- El registro/inicio de sesión preexistente es una demostración local; no ofrece autenticación real y guarda la contraseña localmente sin protección adecuada. No uses una contraseña real. Debe reemplazarse antes de distribuir a usuarios.
- No hay pasarela de pagos ni confirmación bancaria. El check representa un pago confirmado manualmente.
- Las copias de fotos están en el almacenamiento privado de la app. Falta una política completa de limpieza/exportación de imágenes y datos antes de publicación.
- Antes de publicar faltan pruebas físicas Android/iOS, accesibilidad visual, revisión de dependencias y privacidad, autenticación/servidor y preparación de las tiendas. La auditoría online durante la migración a SDK 57 reportó 12 avisos moderados de dependencias; no se aplicó una actualización forzada que rompiera la compatibilidad del SDK.

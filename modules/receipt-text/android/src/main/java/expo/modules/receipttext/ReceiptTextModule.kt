package expo.modules.receipttext

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ReceiptTextModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ReceiptText")

    AsyncFunction("recognize") { uriString: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("E_RECEIPT_CONTEXT", "The application context is unavailable.", null)
        return@AsyncFunction
      }
      val uri = Uri.parse(uriString)
      if (uri.scheme != "file" && uri.scheme != "content") {
        promise.reject("E_RECEIPT_URI", "Receipt images must be local files.", null)
        return@AsyncFunction
      }
      try {
        val input = InputImage.fromFilePath(context, uri)
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        recognizer.process(input)
          .addOnSuccessListener { result ->
            val lines = result.textBlocks.flatMap { it.lines }.mapNotNull { line ->
              val box = line.boundingBox ?: return@mapNotNull null
              mapOf(
                "text" to line.text,
                "x" to box.left.toDouble(),
                "y" to box.top.toDouble(),
                "width" to box.width().toDouble(),
                "height" to box.height().toDouble()
              )
            }
            promise.resolve(mapOf("text" to result.text, "lines" to lines))
          }
          .addOnFailureListener { error -> promise.reject("E_RECEIPT_OCR", "Text recognition failed.", error) }
          .addOnCompleteListener { recognizer.close() }
      } catch (error: Exception) {
        promise.reject("E_RECEIPT_IMAGE", "The receipt image could not be opened.", error)
      }
    }
  }
}

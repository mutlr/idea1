package app.textreader

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Reads text from a picture on the phone. Nothing is sent anywhere. */
class TextReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TextReader")

    AsyncFunction("read") { uri: String, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val address = if (uri.startsWith("/")) Uri.fromFile(java.io.File(uri)) else Uri.parse(uri)
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      reader.process(InputImage.fromFilePath(context, address))
        .addOnSuccessListener { text -> promise.resolve(text.textBlocks.flatMap { it.lines }.joinToString("\n") { it.text }) }
        .addOnFailureListener { promise.reject("ERR_READ", it.message, it) }
        .addOnCompleteListener { reader.close() }
    }
  }
}

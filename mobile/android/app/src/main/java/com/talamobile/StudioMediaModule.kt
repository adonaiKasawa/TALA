package com.talamobile

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.app.Activity
import android.content.Intent
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.AtomicFile
import com.facebook.react.bridge.*
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors

/** Reduced, serialized extraction. No decoder per thumbnail and no library permissions. */
class StudioMediaModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val executor = Executors.newSingleThreadExecutor()
  private var picker: Promise? = null
  private val pickerRequest = 7241
  init {
    context.addActivityEventListener(object : BaseActivityEventListener() {
      override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != pickerRequest) return
        val promise = picker ?: return
        picker = null
        if (resultCode != Activity.RESULT_OK) { promise.resolve(Arguments.createArray()); return }
        try {
          val uris = data?.clipData?.let { clip -> (0 until clip.itemCount).map { clip.getItemAt(it).uri } } ?: listOfNotNull(data?.data)
          val items = Arguments.createArray()
          for (uri in uris.take(10)) {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
              if (cursor.moveToFirst()) items.pushMap(Arguments.createMap().apply {
                putString("uri", uri.toString()); putString("name", cursor.getString(0)); putDouble("size", cursor.getLong(1).toDouble())
              })
            }
          }
          promise.resolve(items)
        } catch (error: Exception) { promise.reject("STUDIO_PICK", "Impossible d’ouvrir les médias sélectionnés.", error) }
      }
    })
  }
  override fun getName() = "StudioMedia"
  override fun getConstants(): MutableMap<String, Any> = mutableMapOf("localProfile" to BuildConfig.LOCAL_PROFILE)

  @ReactMethod
  fun pickVideos(promise: Promise) {
    val activity = context.currentActivity
    if (activity == null || Build.VERSION.SDK_INT < 33) { promise.reject("UNAVAILABLE", "Sélecteur système indisponible"); return }
    if (picker != null) { promise.reject("STUDIO_BUSY", "Sélection déjà ouverte"); return }
    try {
      picker = promise
      activity.startActivityForResult(Intent(MediaStore.ACTION_PICK_IMAGES).apply {
        type = "video/*"; putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, 10)
      }, pickerRequest)
    } catch (error: Exception) { picker = null; promise.reject("UNAVAILABLE", "Sélecteur système indisponible", error) }
  }

  @ReactMethod
  fun writeDraft(path: String, json: String, promise: Promise) {
    executor.execute {
      try {
        val file = File(path).canonicalFile
        val directory = File(context.filesDir, "tala-studio").canonicalFile
        require(file.parentFile == directory && file.name.startsWith("draft-") && file.name.endsWith(".json"))
        directory.mkdirs()
        val atomic = AtomicFile(file)
        val output = atomic.startWrite()
        try { output.write(json.toByteArray(Charsets.UTF_8)); atomic.finishWrite(output) }
        catch (error: Exception) { atomic.failWrite(output); throw error }
        promise.resolve(null)
      } catch (error: Exception) { promise.reject("STUDIO_SAVE", "Sauvegarde impossible", error) }
    }
  }

  @ReactMethod
  fun duration(path: String, promise: Promise) {
    executor.execute {
      val retriever = MediaMetadataRetriever()
      try {
        val input = File(path.removePrefix("file://")).canonicalFile
        require(listOf(context.cacheDir, context.filesDir).any { input.path.startsWith(it.canonicalPath + File.separator) })
        retriever.setDataSource(input.path)
        promise.resolve((retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull() ?: 0.0) / 1000)
      } catch (error: Exception) { promise.reject("STUDIO_MEDIA", "Durée indisponible", error) }
      finally { retriever.release() }
    }
  }

  @ReactMethod
  fun inspect(path: String, promise: Promise) {
    executor.execute {
      val began = android.os.SystemClock.elapsedRealtime()
      val retriever = MediaMetadataRetriever()
      try {
        val input = File(path).canonicalFile
        val roots = listOf(context.filesDir.canonicalPath, context.cacheDir.canonicalPath)
        require(roots.any { input.path.startsWith(it + File.separator) }) { "Fichier extérieur au studio" }
        retriever.setDataSource(input.path)
        fun metadata(key: Int) = retriever.extractMetadata(key)?.toDoubleOrNull() ?: 0.0
        val duration = metadata(MediaMetadataRetriever.METADATA_KEY_DURATION) / 1000.0
        require(duration >= 0.25 && duration <= 14400) { "Durée vidéo invalide" }
        val rotation = metadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION).toInt()
        val width = metadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
        val height = metadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
        val hash = MessageDigest.getInstance("SHA-256").digest((input.path + input.length() + input.lastModified()).toByteArray()).take(12).joinToString("") { "%02x".format(it) }
        val folder = File(context.cacheDir, "studio-thumbnails").apply { mkdirs() }
        val thumbnails = Arguments.createArray()
        for (index in 0..4) {
          val output = File(folder, "$hash-$index.jpg")
          if (!output.exists()) {
            val bitmap = retriever.getScaledFrameAtTime(((duration - 0.05) * index / 4 * 1000000).toLong(), MediaMetadataRetriever.OPTION_CLOSEST, 120, 120)
            if (bitmap != null) {
              try { output.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 75, it) } }
              finally { bitmap.recycle() }
            }
          }
          if (output.exists()) thumbnails.pushString("file://" + output.path)
        }
        promise.resolve(Arguments.createMap().apply {
          putDouble("duration", duration)
          putDouble("width", if (rotation % 180 != 0) height else width)
          putDouble("height", if (rotation % 180 != 0) width else height)
          putArray("thumbnails", thumbnails)
        })
        if (context.packageName.endsWith(".creationqa")) android.util.Log.i("TALA_STUDIO", "inspect_ms=${android.os.SystemClock.elapsedRealtime() - began} thumbnails=${thumbnails.size()}")
      } catch (error: Exception) { promise.reject("STUDIO_MEDIA", "Cette vidéo ne peut pas être analysée.", error) }
      finally { retriever.release() }
    }
  }
  override fun invalidate() {
    picker?.reject("STUDIO_CLOSED", "Studio fermé")
    picker = null
    executor.shutdown()
    super.invalidate()
  }
}

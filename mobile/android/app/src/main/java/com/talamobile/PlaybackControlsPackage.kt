package com.talamobile

import android.content.pm.ActivityInfo
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class PlaybackControlsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private var previousOrientation: Int? = null
  override fun getName() = "PlaybackControls"
  @ReactMethod fun landscape(enabled: Boolean) {
    reactApplicationContext.currentActivity?.let { activity -> activity.runOnUiThread {
      if (enabled) {
        if (previousOrientation == null) previousOrientation = activity.requestedOrientation
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
      } else {
        previousOrientation?.let { activity.requestedOrientation = it }
        previousOrientation = null
      }
    } }
  }
}
class PlaybackControlsPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext) = listOf(PlaybackControlsModule(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

package com.example

import android.annotation.SuppressLint
import android.content.res.AssetManager
import android.graphics.Color as AndroidColor
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.ui.theme.MyApplicationTheme
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.TacticalAmber
import java.io.IOException

private const val GAME_ORIGIN = "https://appassets.androidplatform.net"
private const val GAME_ENTRY_URL = "$GAME_ORIGIN/assets/game/index.html"

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    setContent {
      MyApplicationTheme {
        AshfallGameHost()
      }
    }
    window.decorView.post { hideSystemBars() }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      window.decorView.post { hideSystemBars() }
    }
  }

  private fun hideSystemBars() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun AshfallGameHost() {
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current
  var isPageReady by remember { mutableStateOf(false) }

  val webView = remember {
    WebView(context).apply {
      layoutParams = android.view.ViewGroup.LayoutParams(
        android.view.ViewGroup.LayoutParams.MATCH_PARENT,
        android.view.ViewGroup.LayoutParams.MATCH_PARENT,
      )
      setBackgroundColor(AndroidColor.parseColor("#0B0E11"))
      isVerticalScrollBarEnabled = false
      isHorizontalScrollBarEnabled = false
      overScrollMode = View.OVER_SCROLL_NEVER

      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        mediaPlaybackRequiresUserGesture = false
        allowFileAccess = false
        allowContentAccess = false
        databaseEnabled = false
        setSupportZoom(false)
        builtInZoomControls = false
        displayZoomControls = false
        useWideViewPort = true
        loadWithOverviewMode = true
        cacheMode = WebSettings.LOAD_DEFAULT
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      }

      webChromeClient = object : WebChromeClient() {
        override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
          return true
        }
      }

      webViewClient = object : WebViewClient() {
        override fun shouldInterceptRequest(
          view: WebView,
          request: WebResourceRequest,
        ): WebResourceResponse? {
          val url = request.url ?: return null
          if (url.scheme == "https" && url.host == "appassets.androidplatform.net") {
            val rawPath = url.path ?: return null
            if (!rawPath.startsWith("/assets/")) return null
            val relative = rawPath.removePrefix("/assets/").replace('\\', '/')
            if (relative.contains("..")) return null
            return serveAsset(context.assets, relative)
          }
          return super.shouldInterceptRequest(view, request)
        }

        override fun onPageFinished(view: WebView?, url: String?) {
          super.onPageFinished(view, url)
          isPageReady = true
        }
      }

      // Defer loadUrl past initial window sync frame so SurfaceSyncGroup finishes immediately
      post { loadUrl(GAME_ENTRY_URL) }
    }
  }

  DisposableEffect(lifecycleOwner, webView) {
    val observer = LifecycleEventObserver { _, event ->
      when (event) {
        Lifecycle.Event.ON_PAUSE -> {
          webView.evaluateJavascript("window.ashfallAppPause && window.ashfallAppPause();", null)
          webView.onPause()
        }
        Lifecycle.Event.ON_RESUME -> {
          webView.onResume()
          webView.evaluateJavascript("window.ashfallAppResume && window.ashfallAppResume();", null)
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose {
      lifecycleOwner.lifecycle.removeObserver(observer)
      webView.stopLoading()
      webView.destroy()
    }
  }

  BackHandler {
    webView.evaluateJavascript("window.ashfallHandleBack && window.ashfallHandleBack();", null)
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(ObsidianBg)
  ) {
    AndroidView(
      factory = { webView },
      modifier = Modifier.fillMaxSize(),
    )

    AnimatedVisibility(
      visible = !isPageReady,
      exit = fadeOut(),
      modifier = Modifier.fillMaxSize(),
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(ObsidianBg),
        contentAlignment = Alignment.Center,
      ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
          Text(
            text = stringResource(id = R.string.app_name).uppercase(),
            style = MaterialTheme.typography.headlineLarge,
            color = TacticalAmber,
            fontWeight = FontWeight.Black,
            letterSpacing = 6.sp,
          )
          Spacer(modifier = Modifier.height(16.dp))
          CircularProgressIndicator(
            color = TacticalAmber,
            strokeWidth = 2.5.dp,
            modifier = Modifier.size(32.dp),
          )
          Spacer(modifier = Modifier.height(10.dp))
          Text(
            text = stringResource(id = R.string.loading_game),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
    }
  }
}

private fun serveAsset(assets: AssetManager, path: String): WebResourceResponse? {
  return try {
    val mime = when (path.substringAfterLast('.', "").lowercase()) {
      "html" -> "text/html"
      "js", "mjs" -> "application/javascript"
      "css" -> "text/css"
      "json" -> "application/json"
      "png" -> "image/png"
      "jpg", "jpeg" -> "image/jpeg"
      "webp" -> "image/webp"
      "svg" -> "image/svg+xml"
      "woff2" -> "font/woff2"
      else -> "application/octet-stream"
    }
    WebResourceResponse(mime, "utf-8", assets.open(path)).apply {
      responseHeaders = mapOf(
        "Access-Control-Allow-Origin" to GAME_ORIGIN,
        "Cache-Control" to "no-cache",
      )
    }
  } catch (_: IOException) {
    null
  }
}

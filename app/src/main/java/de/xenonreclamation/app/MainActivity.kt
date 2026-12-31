package de.xenonreclamation.app

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.pm.ApplicationInfo
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import de.xenonreclamation.app.web.LocalAssetServer
import java.util.Locale

class MainActivity : ComponentActivity() {

    private lateinit var assetServer: LocalAssetServer
    private var webView: WebView? = null
    private var isDebuggable = false
    private var backPending = false
    private var needsRecreate = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        isDebuggable = (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
        assetServer = LocalAssetServer(assets, TAG)

        enableEdgeToEdge()
        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(R.layout.activity_main)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        configureDisplayCutout()
        applyInsets()
        hideSystemBars()
        showLoading()

        WebView.setWebContentsDebuggingEnabled(isDebuggable)
        findViewById<View>(R.id.retryButton).setOnClickListener { retry() }

        createWebView()
        setupBackHandling()
    }

    override fun onStart() {
        super.onStart()
        webView?.resumeTimers()
        webView?.onResume()
    }

    override fun onResume() {
        super.onResume()
        hideSystemBars()
        notifyForeground()
    }

    override fun onPause() {
        notifyBackground()
        super.onPause()
    }

    override fun onStop() {
        webView?.onPause()
        webView?.pauseTimers()
        super.onStop()
    }

    override fun onDestroy() {
        webView?.let { view ->
            view.removeJavascriptInterface(HOST_BRIDGE_NAME)
            (view.parent as? ViewGroup)?.removeView(view)
            view.stopLoading()
            view.loadUrl("about:blank")
            view.webViewClient = WebViewClient()
            view.destroy()
        }
        webView = null
        super.onDestroy()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            hideSystemBars()
        } else {
            notifyBackground()
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        ViewCompat.requestApplyInsets(findViewById(R.id.root))
        hideSystemBars()
        webView?.requestLayout()
        notifyForeground()
    }

    private fun configureDisplayCutout() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
    }

    private fun applyInsets() {
        val root = findViewById<View>(R.id.root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
            view.setPadding(cutout.left, cutout.top, cutout.right, cutout.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }

    private fun hideSystemBars() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWebView() {
        val host = findViewById<FrameLayout>(R.id.webHost)
        val view = WebView(this)
        view.layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
        )
        view.setBackgroundColor(Color.parseColor("#040713"))
        view.isVerticalScrollBarEnabled = false
        view.isHorizontalScrollBarEnabled = false
        view.overScrollMode = View.OVER_SCROLL_NEVER
        view.isLongClickable = false
        view.setOnLongClickListener { true }
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
            mediaPlaybackRequiresUserGesture = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            useWideViewPort = true
            loadWithOverviewMode = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            setGeolocationEnabled(false)
            setNeedInitialFocus(false)
        }
        view.webViewClient = AssetWebViewClient()
        view.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(consoleMessage: ConsoleMessage): Boolean {
                if (isDebuggable) {
                    Log.d(
                        TAG,
                        "console ${consoleMessage.message()} " +
                            "(${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})",
                    )
                }
                return true
            }
        }
        view.addJavascriptInterface(HostBridge(), HOST_BRIDGE_NAME)
        webView = view
        host.addView(view)
        view.loadUrl(START_URL)
    }

    private fun setupBackHandling() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val view = webView
                if (view == null) {
                    finish()
                    return
                }
                if (backPending) return
                backPending = true
                view.evaluateJavascript(backScript) { raw ->
                    backPending = false
                    val action = raw?.trim()?.trim('"') ?: "exit"
                    if (action != "handled") finish()
                }
            }
        })
    }

    private fun notifyBackground() {
        val view = webView ?: return
        if (isFinishing || isDestroyed) return
        view.evaluateJavascript(backgroundScript, null)
    }

    private fun notifyForeground() {
        val view = webView ?: return
        view.evaluateJavascript(foregroundScript, null)
    }

    private fun retry() {
        if (needsRecreate) {
            recreate()
            return
        }
        hideError()
        showLoading()
        webView?.loadUrl(START_URL)
    }

    private fun showLoading() {
        findViewById<View>(R.id.loadingView).visibility = View.VISIBLE
    }

    private fun hideLoading() {
        findViewById<View>(R.id.loadingView).visibility = View.GONE
    }

    private fun hideLoadingWhenDrawn() {
        val view = webView ?: return
        view.postVisualStateCallback(0, object : WebView.VisualStateCallback() {
            override fun onComplete(requestId: Long) {
                hideLoading()
                if (isDebuggable) Log.d(TAG, "WebView first visual state")
            }
        })
    }

    private fun showError() {
        hideLoading()
        findViewById<View>(R.id.errorView).visibility = View.VISIBLE
    }

    private fun hideError() {
        findViewById<View>(R.id.errorView).visibility = View.GONE
    }

    private inner class HostBridge {
        @JavascriptInterface
        fun isLowRamDevice(): Boolean {
            return getSystemService(ActivityManager::class.java)?.isLowRamDevice == true
        }

        @JavascriptInterface
        fun onGameReady() {
            if (isDebuggable) Log.d(TAG, "bridge onGameReady")
            runOnUiThread {
                hideLoadingWhenDrawn()
                webView?.post {
                    webView?.invalidate()
                    webView?.requestLayout()
                    webView?.postInvalidateOnAnimation()
                    webView?.alpha = 0.99f
                    webView?.postDelayed({ webView?.alpha = 1f }, 80L)
                }
            }
        }
    }

    private inner class AssetWebViewClient : WebViewClient() {

        override fun shouldInterceptRequest(
            view: WebView,
            request: WebResourceRequest,
        ): WebResourceResponse? {
            val url = request.url ?: return null
            if (url.host.equals(LocalAssetServer.ASSET_HOST, ignoreCase = true)) {
                return assetServer.serve(url.path ?: "/")
            }
            val scheme = url.scheme?.lowercase(Locale.ROOT)
            if (scheme == "http" || scheme == "https") {
                if (isDebuggable) Log.w(TAG, "blocked request: $url")
                return assetServer.forbidden()
            }
            return null
        }

        override fun shouldOverrideUrlLoading(
            view: WebView,
            request: WebResourceRequest,
        ): Boolean {
            return !request.url.host.equals(LocalAssetServer.ASSET_HOST, ignoreCase = true)
        }

        override fun onPageFinished(view: WebView, url: String) {
            hideLoadingWhenDrawn()
        }

        override fun onReceivedError(
            view: WebView,
            request: WebResourceRequest,
            error: WebResourceError,
        ) {
            if (request.isForMainFrame) {
                Log.e(TAG, "main frame error: ${error.errorCode} ${error.description}")
                showError()
            } else if (isDebuggable) {
                Log.w(TAG, "resource error: ${request.url} ${error.description}")
            }
        }

        override fun onReceivedHttpError(
            view: WebView,
            request: WebResourceRequest,
            errorResponse: WebResourceResponse,
        ) {
            if (request.isForMainFrame && errorResponse.statusCode >= 400) {
                Log.e(TAG, "main frame HTTP ${errorResponse.statusCode}: ${request.url}")
                showError()
            } else if (isDebuggable) {
                Log.w(TAG, "resource HTTP ${errorResponse.statusCode}: ${request.url}")
            }
        }

        override fun onRenderProcessGone(
            view: WebView,
            detail: RenderProcessGoneDetail,
        ): Boolean {
            Log.e(TAG, "WebView renderer gone, crashed=${detail.didCrash()}")
            (view.parent as? ViewGroup)?.removeView(view)
            view.destroy()
            if (webView === view) webView = null
            needsRecreate = true
            showError()
            return true
        }
    }

    private val backScript = """
        (function () {
          if (window.__xenonHost) return window.__xenonHost.handleBack();
          return 'exit';
        })();
    """.trimIndent()

    private val backgroundScript = """
        (function () {
          if (window.__xenonHost) window.__xenonHost.onBackground();
        })();
    """.trimIndent()

    private val foregroundScript = """
        (function () {
          if (window.__xenonHost) window.__xenonHost.onForeground();
        })();
    """.trimIndent()

    private companion object {
        const val TAG = "XenonReclamation"
        const val HOST_BRIDGE_NAME = "XenonHost"
        const val START_URL = "https://appassets.androidplatform.net/"
    }
}

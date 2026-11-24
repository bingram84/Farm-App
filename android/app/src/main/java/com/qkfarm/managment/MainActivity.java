package com.qkfarm.managment;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Dialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.view.ViewGroup;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int PERMISSION_REQUEST_RECORD_AUDIO = 2001;
    private static final int ASSISTANT_DISPATCH_RETRY_MS = 250;
    private static final int MAX_ASSISTANT_DISPATCH_ATTEMPTS = 40;
    private final Handler assistantHandler = new Handler(Looper.getMainLooper());

    private String pendingAssistantAction = null;
    private String pendingAssistantText = null;
    private int assistantDispatchAttempts = 0;
    private boolean assistantDispatchScheduled = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GooglePlayBillingPlugin.class);
        registerPlugin(BannerLayoutPlugin.class);
        super.onCreate(savedInstanceState);

        // Explicitly request audio recording permission for Hey Google voice recognition
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                this,
                new String[]{
                    Manifest.permission.RECORD_AUDIO,
                    Manifest.permission.MODIFY_AUDIO_SETTINGS
                },
                PERMISSION_REQUEST_RECORD_AUDIO
            );
        }

        // Configure WebView settings for audio capture, popups, and Google Sign-In
        setupWebView();

        // Process any launch intent from Google Assistant
        handleAssistantIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAssistantIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        setupWebView();
        assistantDispatchAttempts = 0;
        dispatchAssistantToWebview();
    }

    private void handleAssistantIntent(Intent intent) {
        if (intent == null) return;

        String action = intent.getAction();
        Uri data = intent.getData();
        String actionType = null;
        String text = null;

        if ("android.intent.action.VOICE_COMMAND".equals(action)) {
            actionType = "briefing";
        } else if ("com.google.android.gms.actions.CREATE_NOTE".equals(action) || Intent.ACTION_SEND.equals(action)) {
            actionType = "note";
            text = getAssistantText(intent, "text");
            if (text == null) text = getAssistantText(intent, "note.text");
            if (text == null) text = getAssistantText(intent, Intent.EXTRA_TEXT);
        } else if (data != null) {
            String host = data.getHost();
            String scheme = data.getScheme();
            String path = data.getPath();

            if ("qkfarm".equalsIgnoreCase(scheme) || "com.qkfarm.managment".equalsIgnoreCase(scheme)) {
                if ("briefing".equalsIgnoreCase(host) || (path != null && path.contains("briefing"))) {
                    actionType = "briefing";
                } else if ("note".equalsIgnoreCase(host) || (path != null && path.contains("note"))) {
                    actionType = "note";
                    try {
                        text = data.getQueryParameter("text");
                        if (text == null) text = data.getQueryParameter("q");
                    } catch (Exception ignored) {}
                    if (text == null) text = getAssistantText(intent, "text");
                    if (text == null) text = getAssistantText(intent, "note.text");
                    if (text == null) text = getAssistantText(intent, Intent.EXTRA_TEXT);
                } else if ("voice".equalsIgnoreCase(host) || (path != null && path.contains("voice"))) {
                    actionType = "voice";
                }
            }
        }

        if (actionType != null) {
            pendingAssistantAction = actionType;
            pendingAssistantText = text != null ? text : "";
            assistantDispatchAttempts = 0;
            dispatchAssistantToWebview();
        }
    }

    private String getAssistantText(Intent intent, String key) {
        try {
            CharSequence value = intent.getCharSequenceExtra(key);
            return value != null ? value.toString() : null;
        } catch (RuntimeException error) {
            android.util.Log.w("QKFarm", "Could not read Assistant text extra: " + key, error);
            return null;
        }
    }

    private void dispatchAssistantToWebview() {
        if (pendingAssistantAction == null || assistantDispatchScheduled) return;
        assistantDispatchScheduled = true;
        attemptAssistantDispatch();
    }

    private void attemptAssistantDispatch() {
        if (pendingAssistantAction == null) {
            assistantDispatchScheduled = false;
            return;
        }

        if (getBridge() == null || getBridge().getWebView() == null) {
            retryAssistantDispatch();
            return;
        }

        final String dispatchAction = pendingAssistantAction;
        final String dispatchText = pendingAssistantText != null ? pendingAssistantText : "";
        final String js = "(function() {" +
            "var handler = window.__qkHandleAssistantIntent;" +
            "if (typeof handler !== 'function') return false;" +
            "handler(" + JSONObject.quote(dispatchAction) + "," + JSONObject.quote(dispatchText) + ");" +
            "return true;" +
            "})();";

        try {
            getBridge().getWebView().evaluateJavascript(js, result -> {
                if ("true".equals(result)) {
                    if (dispatchAction.equals(pendingAssistantAction) && dispatchText.equals(pendingAssistantText)) {
                        pendingAssistantAction = null;
                        pendingAssistantText = null;
                    }
                    assistantDispatchAttempts = 0;
                    assistantDispatchScheduled = false;
                    dispatchAssistantToWebview();
                } else {
                    retryAssistantDispatch();
                }
            });
        } catch (RuntimeException error) {
            android.util.Log.e("QKFarm", "Could not deliver Assistant action to the app", error);
            retryAssistantDispatch();
        }
    }

    private void retryAssistantDispatch() {
        if (assistantDispatchAttempts >= MAX_ASSISTANT_DISPATCH_ATTEMPTS) {
            android.util.Log.e("QKFarm", "Assistant action was not delivered because the app web interface did not become ready");
            assistantDispatchScheduled = false;
            assistantDispatchAttempts = 0;
            return;
        }
        assistantDispatchAttempts++;
        assistantHandler.postDelayed(this::attemptAssistantDispatch, ASSISTANT_DISPATCH_RETRY_MS);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setupWebView() {
        if (getBridge() == null || getBridge().getWebView() == null) {
            return;
        }

        WebView webView = getBridge().getWebView();
        WebSettings settings = webView.getSettings();

        // 1. Google OAuth Webview compatibility:
        // Remove '; wv' and 'Version/4.0' to prevent Google's '403: disallowed_useragent' error
        String userAgent = settings.getUserAgentString();
        if (userAgent != null && (userAgent.contains("; wv") || userAgent.contains("Version/4.0"))) {
            String sanitizedUa = userAgent.replace("; wv", "").replace("Version/4.0 ", "");
            settings.setUserAgentString(sanitizedUa);
        }

        // 2. Enable multiple windows and popup support for Google Sign-In & OAuth
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);

        // 3. Configure WebChromeClient to grant audio capture and handle popup windows
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    String[] resources = request.getResources();
                    for (String r : resources) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                            request.grant(resources);
                            return;
                        }
                    }
                    request.grant(resources);
                });
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                final WebView newWebView = new WebView(MainActivity.this);
                WebSettings newSettings = newWebView.getSettings();
                newSettings.setJavaScriptEnabled(true);
                newSettings.setDomStorageEnabled(true);
                newSettings.setSupportMultipleWindows(true);

                String popupUa = newSettings.getUserAgentString();
                if (popupUa != null && (popupUa.contains("; wv") || popupUa.contains("Version/4.0"))) {
                    newSettings.setUserAgentString(popupUa.replace("; wv", "").replace("Version/4.0 ", ""));
                }

                final Dialog dialog = new Dialog(MainActivity.this, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
                dialog.setContentView(newWebView, new ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));

                newWebView.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onCloseWindow(WebView window) {
                        dialog.dismiss();
                        window.destroy();
                    }
                });

                newWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                        return false;
                    }
                });

                dialog.show();

                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(newWebView);
                resultMsg.sendToTarget();
                return true;
            }
        });

        dispatchAssistantToWebview();
    }
}

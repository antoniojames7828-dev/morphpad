package com.morphpad.gaminghub;

import android.content.pm.ActivityInfo;
import android.graphics.Rect;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;

/**
 * Prepares the phone for a game: turns the screen, hides the system bars,
 * keeps the screen on, and stops thumbs near the edge from triggering
 * Android's swipe-back gesture.
 */
@CapacitorPlugin(name = "GameScreen")
public class GameScreenPlugin extends Plugin {

    private boolean playing = false;

    private final View.OnLayoutChangeListener keepEdgesFree = (view, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) ->
        protectEdges(view);

    @PluginMethod
    public void enter(PluginCall call) {
        boolean portrait = "portrait".equals(call.getString("orientation", "landscape"));
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(
                portrait ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            );
            getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            View webView = getBridge().getWebView();
            if (!playing) webView.addOnLayoutChangeListener(keepEdgesFree);
            playing = true;
            hideBars();
            protectEdges(webView);
            call.resolve();
        });
    }

    @PluginMethod
    public void leave(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            playing = false;
            View webView = getBridge().getWebView();
            webView.removeOnLayoutChangeListener(keepEdgesFree);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                webView.setSystemGestureExclusionRects(Collections.emptyList());
            }
            getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            bars().show(WindowInsetsCompat.Type.systemBars());
            getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
            call.resolve();
        });
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (playing) hideBars();
    }

    private void hideBars() {
        WindowInsetsControllerCompat bars = bars();
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    private WindowInsetsControllerCompat bars() {
        Window window = getActivity().getWindow();
        return WindowCompat.getInsetsController(window, window.getDecorView());
    }

    private void protectEdges(View view) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            view.setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, 0, view.getWidth(), view.getHeight())));
        }
    }
}
